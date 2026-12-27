"""Tests automatisés de validation ISO, RBAC multi-tenant, isolation BOLA/FK, verrouillages et sécurité SaaS."""
import base64
from datetime import date, timedelta
import io
import json
import os
from pathlib import Path
import struct
import tempfile
import urllib.error
from unittest.mock import patch
import zlib

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured
from django.contrib.staticfiles import finders
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.test import APIClient

from api.validators import (
    calculer_bulletin_paie,
    valider_code_devise_iso,
    valider_code_pays_iso,
    valider_fuseau_iana,
    valider_telephone_pays,
)
from campus_numerique.models import DevoirLms, RemiseDevoirLms
from communication.models import FilDiscussionDirecte, NotificationSysteme
from comptes.models import (
    AffiliationEtablissement,
    InvitationUtilisateur,
    SessionActiveUtilisateur,
    Utilisateur,
)
from comptes.totp import code_totp_pour_instant
from backends.config.settings import _construire_configuration_base_de_donnees
from documents.models import DocumentOfficielEmis, JournalVerificationDocument
from etablissements.models import (
    AnnonceGlobalePlateforme,
    CodePromoSaas,
    ConfigurationPlateforme,
    DonPlateforme,
    Etablissement,
    FactureSaas,
    JournalAuditPlateforme,
    PaiementSaas,
    SessionSupportExceptionnel,
    TicketSupportPlateforme,
)
from etablissements.views import _obtenir_duree_essai_jours
from finances.models import PaiementEnregistre
from pedagogie.models import ElementPedagogique, NoteEvaluation
from scolarite.models import Apprenant, InscriptionApprenant, UniteAcademique
from scolarite.views import _verifier_abonnement_et_quota_apprenants


class TestsDureeEssaiGratuit(TestCase):
    def test_configuration_essai_utilisee_et_limitee(self):
        config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        config.parametres_systeme = {
            **(config.parametres_systeme or {}),
            "duree_essai_jours": 30,
        }
        config.save(update_fields=["parametres_systeme"])
        self.assertEqual(_obtenir_duree_essai_jours(config), 30)

        config.parametres_systeme["duree_essai_jours"] = 120
        config.save(update_fields=["parametres_systeme"])
        self.assertEqual(_obtenir_duree_essai_jours(config), 90)


class TestsConfigurationBaseDeDonnees(SimpleTestCase):
    def test_mysql_url_decode_le_nom_de_base_et_utilise_les_parametres_adaptes(self):
        configuration = _construire_configuration_base_de_donnees(
            {
                "DATABASE_URL": (
                    "mysql://erp_user:mot%40de%3Dpasse@db.example/"
                    "baoulynelson%24klasik_erp"
                )
            }
        )["default"]

        self.assertEqual(configuration["ENGINE"], "django.db.backends.mysql")
        self.assertEqual(configuration["NAME"], "baoulynelson$klasik_erp")
        self.assertEqual(configuration["PASSWORD"], "mot@de=passe")
        self.assertEqual(configuration["PORT"], "3306")
        self.assertEqual(
            configuration["OPTIONS"],
            {
                "charset": "utf8mb4",
                "sql_mode": "STRICT_TRANS_TABLES",
            },
        )
        self.assertEqual(configuration["CONN_MAX_AGE"], 240)
        self.assertTrue(configuration["CONN_HEALTH_CHECKS"])

    def test_mysql_variables_acceptent_le_nom_pythonanywhere_avec_dollar(self):
        configuration = _construire_configuration_base_de_donnees(
            {
                "DB_ENGINE": "mysql",
                "DB_NAME": "baoulynelson$klasik_erp",
                "DB_USER": "baoulynelson",
                "DB_PASSWORD": "mot-de-passe",
                "DB_HOST": "baoulynelson.mysql.pythonanywhere-services.com",
            }
        )["default"]

        self.assertEqual(configuration["NAME"], "baoulynelson$klasik_erp")
        self.assertEqual(
            configuration["HOST"],
            "baoulynelson.mysql.pythonanywhere-services.com",
        )
        self.assertEqual(configuration["PORT"], "3306")

    def test_mysql_local_accepte_un_mot_de_passe_vide(self):
        configuration = _construire_configuration_base_de_donnees(
            {
                "DB_ENGINE": "mysql",
                "DB_NAME": "klasik_erp",
                "DB_USER": "root",
                "DB_PASSWORD": "",
                "DB_HOST": "127.0.0.1",
            }
        )["default"]

        self.assertEqual(configuration["PASSWORD"], "")

    def test_mysql_refuse_un_mot_de_passe_vide_sur_un_hote_distant(self):
        with self.assertRaisesMessage(
            ImproperlyConfigured,
            "DB_PASSWORD ne peut être vide que pour un serveur MySQL local.",
        ):
            _construire_configuration_base_de_donnees(
                {
                    "DB_ENGINE": "mysql",
                    "DB_NAME": "klasik_erp",
                    "DB_USER": "erp",
                    "DB_PASSWORD": "",
                    "DB_HOST": "db.example",
                }
            )

    def test_mysql_refuse_une_configuration_incomplete(self):
        with self.assertRaisesMessage(
            ImproperlyConfigured,
            "Variables de base de données manquantes : DB_NAME, DB_USER, DB_PASSWORD, DB_HOST.",
        ):
            _construire_configuration_base_de_donnees({"DB_ENGINE": "mysql"})

    def test_url_de_base_non_mysql_est_refusee(self):
        with self.assertRaisesMessage(ImproperlyConfigured, "Seule une base MySQL"):
            _construire_configuration_base_de_donnees(
                {"DATABASE_URL": "unsupported://user:password@localhost/klasik"}
            )

    def test_moteur_mysql_est_obligatoire(self):
        with self.assertRaisesMessage(
            ImproperlyConfigured,
            "DB_ENGINE=mysql est obligatoire",
        ):
            _construire_configuration_base_de_donnees({})


class TestsFichiersStatiquesPaiement(SimpleTestCase):
    def test_logos_des_moyens_de_paiement_sont_collectables(self):
        for nom_fichier in (
            "moncash.png",
            "natcash.png",
            "sogebank-gds.png",
            "sogebank-usd.png",
            "unibank-usd.png",
            "unibank-gds.png",
            "zelle-usd.png",
        ):
            with self.subTest(nom_fichier=nom_fichier):
                self.assertIsNotNone(finders.find(f"images/{nom_fichier}"))


class TestsPageConfidentialite(SimpleTestCase):
    def test_page_publique_disponible_avec_ou_sans_slash(self):
        for chemin in ("/confidentialite", "/confidentialite/"):
            with self.subTest(chemin=chemin):
                reponse = self.client.get(chemin)
                self.assertEqual(reponse.status_code, 200)
                self.assertContains(reponse, "Politique de confidentialité")
                self.assertContains(reponse, "support@klasik-erp.org")
                self.assertContains(reponse, "Gemini")


class TestsValidateursInternationaux(TestCase):
    def test_validation_pays_devises_et_telephones_mondiaux(self):
        self.assertEqual(valider_code_pays_iso("jp"), "JP")
        self.assertEqual(valider_code_devise_iso("jpy"), "JPY")
        self.assertEqual(valider_fuseau_iana("Asia/Tokyo"), "Asia/Tokyo")
        self.assertEqual(valider_telephone_pays("+81 90-1234-5678", "JP"), "+819012345678")
        self.assertEqual(valider_telephone_pays("+234 803 123 4567", "NG"), "+2348031234567")
        self.assertEqual(valider_telephone_pays("+509 37 12 34 56", "HT"), "+50937123456")
        with self.assertRaises(ValueError):
            valider_telephone_pays("+33 6 12 34 56 78", "HT")

    def test_calcul_bulletin_paie_serveur(self):
        res = calculer_bulletin_paie(salaire_base_htg=25000, primes_htg=5000, retenues_htg=2500)
        self.assertEqual(res["montant_brut_htg"], 30000.0)
        self.assertEqual(res["montant_net_htg"], 27500.0)


class TestsManifestePwa(TestCase):
    def test_manifestes_et_icone_utilisent_le_logo_png_de_la_plateforme(self):
        def bloc_png(type_bloc, donnees):
            contenu_bloc = type_bloc + donnees
            return (
                struct.pack(">I", len(donnees))
                + contenu_bloc
                + struct.pack(">I", zlib.crc32(contenu_bloc) & 0xFFFFFFFF)
            )

        image_png = (
            b"\x89PNG\r\n\x1a\n"
            + bloc_png(b"IHDR", struct.pack(">IIBBBBB", 256, 171, 8, 6, 0, 0, 0))
            + bloc_png(b"IDAT", zlib.compress(b"\x00" + b"\x00\x00\x00\xff" * 256 * 171))
            + bloc_png(b"IEND", b"")
        )
        logo_base64 = base64.b64encode(image_png).decode("ascii")
        ConfigurationPlateforme.objects.create(
            pk=1,
            nom_plateforme="Collège Test",
            accroche_courte="Portail scolaire",
            couleur_marque="indigo",
            url_logo=f"data:image/png;base64,{logo_base64}",
        )

        with tempfile.TemporaryDirectory() as dossier:
            repertoire_dist = Path(dossier) / "dist"
            repertoire_dist.mkdir()
            (repertoire_dist / "index.html").write_text(
                (
                    "<html><head><title>Klasik ERP</title>"
                    '<meta name="theme-color" content="#0f172a" />'
                    '<meta name="apple-mobile-web-app-title" content="Klasik ERP" />'
                    '<link rel="icon" href="/favicon.ico" />'
                    '<link rel="manifest" href="/manifest.webmanifest" />'
                    "</head><body>App</body></html>"
                ),
                encoding="utf-8",
            )
            (repertoire_dist / "manifest.webmanifest").write_text(
                json.dumps(
                    {
                        "name": "Klasik ERP",
                        "icons": [
                            {
                                "src": "/pwa-192x192.png",
                                "sizes": "192x192",
                                "type": "image/png",
                                "purpose": "any",
                            },
                            {
                                "src": "/pwa-maskable-512x512.png",
                                "sizes": "512x512",
                                "type": "image/png",
                                "purpose": "maskable",
                            },
                        ],
                    }
                ),
                encoding="utf-8",
            )
            with override_settings(SERVE_FRONTEND=True, BASE_DIR=Path(dossier)):
                response_manifest = self.client.get("/manifest.webmanifest")
                self.assertEqual(response_manifest.status_code, 200)
                icones = json.loads(response_manifest.content)["icons"]
                self.assertEqual(icones[0]["src"], "/pwa-icon.svg")
                self.assertEqual(icones[0]["sizes"], "any")
                self.assertEqual(icones[1]["purpose"], "maskable")
                self.assertEqual(json.loads(response_manifest.content)["name"], "Collège Test")
                self.assertEqual(json.loads(response_manifest.content)["theme_color"], "#4f46e5")

                response_icone = self.client.get("/pwa-icon.svg")
                self.assertEqual(response_icone.status_code, 200)
                self.assertEqual(response_icone["Content-Type"], "image/svg+xml; charset=utf-8")
                self.assertIn(b'width="512" height="512"', response_icone.content)
                self.assertIn(logo_base64.encode("ascii"), response_icone.content)

                response_logo = self.client.get("/site-logo")
                self.assertEqual(response_logo.status_code, 200)
                self.assertEqual(response_logo["Content-Type"], "image/png")
                self.assertEqual(response_logo.content, image_png)

                response_frontend = self.client.get("/")
                self.assertEqual(response_frontend.status_code, 200)
                self.assertContains(response_frontend, "<title>Collège Test — Portail scolaire</title>")
                self.assertContains(response_frontend, 'name="theme-color" content="#4f46e5"')
                self.assertContains(response_frontend, 'rel="icon" href="/site-logo?v=')


class TestsDiagnosticAssistantApi(SimpleTestCase):
    def test_erreurs_fournisseur_sont_journalisees_sans_exposer_le_detail_au_client(self):
        erreur_fournisseur = urllib.error.HTTPError(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent",
            403,
            "Forbidden",
            {},
            io.BytesIO(b'{"error":{"message":"API key not valid"}}'),
        )
        client = APIClient()

        with (
            patch.dict(os.environ, {"GEMINI_API_KEY": "cle-de-test"}),
            patch("api.views.urllib.request.urlopen", side_effect=erreur_fournisseur),
            self.assertLogs("api.views", level="ERROR") as journal,
        ):
            response = client.post(
                "/api/assistant/discuter/",
                {
                    "mode": "global",
                    "langue": "fr",
                    "messages": [{"role": "user", "texte": "Test"}],
                    "contexte": {},
                },
                format="json",
            )

        self.assertEqual(response.status_code, 502)
        self.assertIn("API key not valid", journal.output[0])
        self.assertNotIn("API key not valid", response.data["detail"])


class TestsConfigurationGoogleAuth(SimpleTestCase):
    @override_settings(
        DJANGO_GOOGLE_CLIENT_ID="client-public-id",
        DJANGO_GOOGLE_CLIENT_SECRET="",
    )
    def test_configuration_google_expose_le_client_id_public(self):
        response = APIClient().get("/api/auth/google/config/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {
            "client_id": "client-public-id",
            "google_client_id": "client-public-id",
            "oauth_configured": False,
            "gis_available": True,
        })

    @override_settings(DJANGO_GOOGLE_CLIENT_ID="")
    def test_configuration_google_signale_un_client_id_manquant(self):
        response = APIClient().get("/api/auth/google/config/")

        self.assertEqual(response.status_code, 503)

    @override_settings(
        DJANGO_GOOGLE_CLIENT_ID="client-public-id",
        DJANGO_GOOGLE_CLIENT_SECRET="client-secret-test",
        DJANGO_GOOGLE_REDIRECT_URI="https://app.example.test/api/auth/google/callback/",
        FRONTEND_URL="https://app.example.test",
    )
    def test_oauth_google_utilise_state_pkce_et_retourne_le_jeton_au_popup(self):
        import hashlib
        from urllib.parse import parse_qs, urlparse

        client = APIClient()
        demarrage = client.get(
            "/api/auth/google/start/",
            {"origin": "https://app.example.test"},
        )

        self.assertEqual(demarrage.status_code, 302)
        url_google = urlparse(demarrage["Location"])
        parametres = parse_qs(url_google.query)
        self.assertEqual(url_google.netloc, "accounts.google.com")
        self.assertEqual(parametres["redirect_uri"], ["https://app.example.test/api/auth/google/callback/"])
        self.assertEqual(parametres["code_challenge_method"], ["S256"])
        self.assertEqual(parametres["prompt"], ["select_account"])

        etat = parametres["state"][0]
        cle_cache = "google-oauth-state:" + hashlib.sha256(etat.encode("utf-8")).hexdigest()
        donnees_oauth = cache.get(cle_cache)
        self.assertIsNotNone(donnees_oauth)
        jeton_google = "header.payload.signature"
        with patch(
            "comptes.views.google_id_token.verify_oauth2_token",
            return_value={"nonce": donnees_oauth["nonce"]},
        ) as verifier, patch(
            "comptes.views.urllib.request.urlopen",
            return_value=io.BytesIO(json.dumps({"id_token": jeton_google}).encode("utf-8")),
        ):
            retour = client.get(
                "/api/auth/google/callback/",
                {"code": "authorization-code", "state": etat},
            )

        self.assertEqual(retour.status_code, 302)
        self.assertTrue(retour["Location"].startswith("https://app.example.test/"))
        self.assertIsNone(cache.get(cle_cache))
        verifier.assert_called_once()

    @override_settings(
        DJANGO_GOOGLE_CLIENT_ID="client-public-id",
        DJANGO_GOOGLE_CLIENT_SECRET="client-secret-test",
        FRONTEND_URL="https://app.example.test",
    )
    def test_callback_google_indique_la_destination_apres_connexion(self):
        import hashlib

        from django.core import signing
        from rest_framework.response import Response

        etat = signing.dumps(
            {"flow": "login", "invitation_code": "", "nonce": "nonce-test"},
            salt="klasik.google.oauth.state",
            compress=True,
        )
        empreinte_etat = hashlib.sha256(etat.encode("utf-8")).hexdigest()
        cache.set(
            "google-oauth-state:" + empreinte_etat,
            {"verifier": "verifier-test", "nonce": "nonce-test"},
            timeout=600,
        )
        resultat_auth = Response(
            {
                "utilisateur": {"courriel": "utilisateur@example.test"},
                "nextRoute": "tableau_de_bord",
            }
        )
        with patch(
            "comptes.views.urllib.request.urlopen",
            return_value=io.BytesIO(json.dumps({"id_token": "id-token-test"}).encode("utf-8")),
        ), patch(
            "comptes.views._authentifier_google",
            return_value=resultat_auth,
        ), patch("comptes.views.Utilisateur.objects.filter") as rechercher_utilisateur:
            rechercher_utilisateur.return_value.first.return_value = None
            response = APIClient().get(
                "/api/auth/google/callback/",
                {"code": "authorization-code", "state": etat},
            )

        self.assertEqual(
            response["Location"],
            "https://app.example.test/?google_login=success&next_route=tableau_de_bord",
        )


class TestsSecuriteEtIsolationApi(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.mot_de_passe = "MotDePasseTresRobuste2026!"

        self.super_admin = Utilisateur.objects.create_superuser(
            id="usr-super-1",
            courriel="super@exemple.org",
            password=self.mot_de_passe,
        )
        self.etab = Etablissement.objects.create(
            id="etab-test-1",
            code="TST1",
            nom="Institut Test Monde",
            nom_court="Test Monde",
            type="PRO",
            code_pays="FR",
            nom_pays="France",
            fuseau_horaire="Europe/Paris",
            ville="Lyon",
            adresse="Lyon, France",
            telephone="+33142685500",
            courriel="dir@testmonde.org",
            annee_academique="2026-2027",
            libelle_periode_courante="Session 1",
            devise_defaut="EUR",
            nom_direction="Claire Martin",
            code_sceau="SCEAU-TST1",
            offre_saas="Gratuit",
            statut_abonnement_saas="GRATUIT",
            bloquer_documents_si_impaye=True,
        )
        self.etab_b = Etablissement.objects.create(
            id="etab-test-2",
            code="TST2",
            nom="Campus Horizon B",
            nom_court="Horizon B",
            type="UNIVERSITE",
            code_pays="FR",
            nom_pays="France",
            fuseau_horaire="Europe/Paris",
            ville="Paris",
            adresse="Paris, France",
            telephone="+33142685599",
            courriel="dir@horizonb.org",
            annee_academique="2026-2027",
            libelle_periode_courante="Semestre 1",
            devise_defaut="EUR",
            nom_direction="Luc Bernard",
            code_sceau="SCEAU-TST2",
            offre_saas="Essentiel",
            statut_abonnement_saas="PAYE",
        )

        self.unite_a = UniteAcademique.objects.create(
            id="unit-a-1",
            id_etablissement=self.etab,
            code="INFO-1",
            nom="Informatique L1",
            categorie="Sciences",
            niveau_ou_duree="Licence 1",
            capacite=40,
            frais_scolarite_htg=1000.0,
            frais_inscription_htg=200.0,
        )
        self.unite_b = UniteAcademique.objects.create(
            id="unit-b-1",
            id_etablissement=self.etab_b,
            code="GEST-1",
            nom="Gestion L1",
            categorie="Gestion",
            niveau_ou_duree="Licence 1",
            capacite=40,
            frais_scolarite_htg=1500.0,
            frais_inscription_htg=250.0,
        )

        self.element_a = ElementPedagogique.objects.create(
            id="elem-a-1",
            id_etablissement=self.etab,
            id_unite=self.unite_a,
            code="ALG1",
            nom="Algorithmique",
            nature="MATIERE",
            coefficient_ou_credits=2.0,
            libelle_periode="Session 1",
        )
        self.element_b = ElementPedagogique.objects.create(
            id="elem-b-1",
            id_etablissement=self.etab_b,
            id_unite=self.unite_b,
            code="CPT1",
            nom="Comptabilité",
            nature="UE",
            coefficient_ou_credits=2.0,
            libelle_periode="Semestre 1",
        )

        self.apprenant_a_dossier = Apprenant.objects.create(
            id="apr-a-1",
            id_etablissement=self.etab,
            matricule="TST1-2026-001",
            prenom="Awa",
            nom="Ba",
            sexe="F",
            date_naissance=date(2005, 5, 12),
            lieu_naissance="Lyon",
            telephone="+33612345678",
            courriel="eleve@testmonde.org",
            adresse="10 Rue République, Lyon",
            id_unite=self.unite_a,
            libelle_niveau="L1",
            date_inscription=date(2026, 9, 1),
            total_du_htg=1200.0,
            total_paye_htg=0.0,
            statut_paiement="EN_RETARD",
        )
        self.apprenant_b_dossier = Apprenant.objects.create(
            id="apr-b-1",
            id_etablissement=self.etab_b,
            matricule="TST2-2026-001",
            prenom="Marc",
            nom="Dupont",
            sexe="M",
            date_naissance=date(2004, 3, 20),
            lieu_naissance="Paris",
            telephone="+33698765432",
            courriel="marc@horizonb.org",
            adresse="20 Avenue Victor Hugo, Paris",
            id_unite=self.unite_b,
            libelle_niveau="L1",
            date_inscription=date(2026, 9, 1),
            total_du_htg=1750.0,
            total_paye_htg=1750.0,
            statut_paiement="A_JOUR",
        )

        self.directeur_a = Utilisateur.objects.create_user(
            id="usr-dir-a",
            courriel="directeur@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Claire Martin",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.directeur_a,
            etablissement=self.etab,
            id_role="DIRECTEUR",
            fonction_locale="Directrice",
        )

        self.apprenant = Utilisateur.objects.create_user(
            id="usr-apr-a",
            courriel="eleve@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Awa Ba",
            ids_apprenants_lies=[self.apprenant_a_dossier.id],
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.apprenant,
            etablissement=self.etab,
            id_role="APPRENANT",
            fonction_locale="Étudiante",
        )

        self.parent_a = Utilisateur.objects.create_user(
            id="usr-par-a",
            courriel="parent@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Parent Ba",
            ids_apprenants_lies=[self.apprenant_a_dossier.id],
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.parent_a,
            etablissement=self.etab,
            id_role="PARENT",
            fonction_locale="Tuteur légal",
        )

    def test_racine_django_redirige_vers_le_frontend_configure(self):
        with override_settings(SERVE_FRONTEND=False):
            response = self.client.get("/")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(
            response["Location"],
            f"{settings.FRONTEND_URL}/?source=admin",
        )

    def test_frontend_spa_sert_les_routes_react_et_fichiers_pwa_sur_le_domaine_django(self):
        resp_csrf = self.client.get("/api/csrf/")
        self.assertEqual(resp_csrf.status_code, 200)
        self.assertIn("csrftoken", resp_csrf.cookies)

        with tempfile.TemporaryDirectory() as dossier:
            repertoire_dist = Path(dossier) / "dist"
            repertoire_dist.mkdir()
            (repertoire_dist / "index.html").write_text(
                "<main>Klasik ERP</main>", encoding="utf-8"
            )
            (repertoire_dist / "sw.js").write_text("self.skipWaiting();", encoding="utf-8")
            (repertoire_dist / "manifest.webmanifest").write_text(
                '{"name": "Klasik ERP"}', encoding="utf-8"
            )
            (repertoire_dist / "offline.html").write_text("<h1>Hors ligne</h1>", encoding="utf-8")
            with override_settings(SERVE_FRONTEND=True, BASE_DIR=Path(dossier)):
                response = self.client.get("/profil/")
                self.assertEqual(response.status_code, 200)
                self.assertContains(response, "Klasik ERP")
                self.assertEqual(
                    self.client.get("/api/route-inconnue/").status_code,
                    404,
                )

                resp_sw = self.client.get("/sw.js")
                self.assertEqual(resp_sw.status_code, 200)
                self.assertIn("application/javascript", resp_sw["Content-Type"])
                self.assertIn("no-cache", resp_sw["Cache-Control"])

                resp_manifest = self.client.get("/manifest.webmanifest")
                self.assertEqual(resp_manifest.status_code, 200)
                self.assertIn("application/manifest+json", resp_manifest["Content-Type"])
                self.assertIn("no-cache", resp_manifest["Cache-Control"])

                resp_offline = self.client.get("/offline.html")
                self.assertEqual(resp_offline.status_code, 200)
                self.assertIn("text/html", resp_offline["Content-Type"])

    def test_entete_coop_popups_google_et_sante(self):
        resp = self.client.get("/api/sante/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("Cross-Origin-Opener-Policy"), "same-origin-allow-popups")
        self.assertEqual(resp.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin")

    def test_apprenant_refuse_sur_plateforme_et_finances(self):
        self.client.force_authenticate(user=self.apprenant)
        self.assertEqual(self.client.get("/api/plateforme/etablissements/").status_code, 403)
        self.assertEqual(
            self.client.get(f"/api/etablissements/{self.etab.id}/paiements/").status_code,
            403,
        )

    def test_super_admin_ne_voit_que_ses_affiliations_dans_mes_etablissements(self):
        self.etab.proprietaire = self.directeur_a
        self.etab.save(update_fields=["proprietaire"])
        self.client.force_authenticate(user=self.super_admin)
        resp_affilies = self.client.get("/api/etablissements/")
        self.assertEqual(resp_affilies.status_code, 200)
        self.assertEqual(len(resp_affilies.data["results"]), 0)

        resp_plateforme = self.client.get("/api/plateforme/etablissements/")
        self.assertEqual(resp_plateforme.status_code, 200)
        self.assertEqual(len(resp_plateforme.data["results"]), 2)
        etab_proprietaire = next(
            item for item in resp_plateforme.data["results"] if item["id"] == self.etab.id
        )
        self.assertEqual(etab_proprietaire["id_proprietaire"], self.directeur_a.id)

    def test_utilisateurs_globaux_reserves_au_super_admin_et_reduits_aux_champs_utiles(self):
        self.client.force_authenticate(user=self.super_admin)
        response = self.client.get("/api/plateforme/utilisateurs/")
        self.assertEqual(response.status_code, 200)
        utilisateur = next(
            item for item in response.data["results"] if item["id"] == self.directeur_a.id
        )
        self.assertEqual(utilisateur["courriel"], self.directeur_a.courriel)
        self.assertIn("url_avatar", utilisateur)
        self.assertNotIn("biographie", utilisateur)
        self.assertNotIn("ids_apprenants_lies", utilisateur)

        self.client.force_authenticate(user=self.apprenant)
        self.assertEqual(self.client.get("/api/plateforme/utilisateurs/").status_code, 403)

    def test_session_admin_django_sans_reconnexion_reservee_au_super_admin(self):
        self.client.force_authenticate(user=self.apprenant)
        refus = self.client.post("/api/auth/admin-session/", {}, format="json")
        self.assertEqual(refus.status_code, 403)

        administrateur_sans_superuser = Utilisateur.objects.create_user(
            id="usr-staff-non-superuser",
            courriel="staff@testmonde.org",
            is_staff=True,
            est_super_admin_plateforme=True,
        )
        self.client.force_authenticate(user=administrateur_sans_superuser)
        refus_staff = self.client.post("/api/auth/admin-session/", {}, format="json")
        self.assertEqual(refus_staff.status_code, 403)

        self.client.force_authenticate(user=None)
        connexion = self.client.post(
            "/api/auth/token/",
            {"courriel": self.super_admin.courriel, "mot_de_passe": self.mot_de_passe},
            format="json",
        )
        self.assertEqual(connexion.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {connexion.data['access']}")
        reponse = self.client.post("/api/auth/admin-session/", {}, format="json")
        self.assertEqual(reponse.status_code, 204)
        self.assertEqual(self.client.session["_auth_user_id"], str(self.super_admin.pk))
        self.assertEqual(
            self.client.session["_auth_user_backend"],
            "django.contrib.auth.backends.ModelBackend",
        )

    def test_deconnexion_synchronisee_django_admin_et_jwt(self):
        connexion = self.client.post(
            "/api/auth/token/",
            {"courriel": self.super_admin.courriel, "mot_de_passe": self.mot_de_passe},
            format="json",
        )
        self.assertEqual(connexion.status_code, 200)
        self.assertIn(settings.JWT_COOKIE_ACCESS, connexion.cookies)
        self.assertIn(settings.JWT_COOKIE_REFRESH, connexion.cookies)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {connexion.data['access']}")
        admin_session = self.client.post("/api/auth/admin-session/", {"langue": "ht"}, format="json")
        self.assertEqual(admin_session.status_code, 204)
        self.assertEqual(self.client.session["_auth_user_id"], str(self.super_admin.pk))

        # Même si le jeton Bearer en mémoire est absent ou expiré, la déconnexion aboutit
        self.client.credentials()
        self.client.cookies[settings.JWT_COOKIE_ACCESS] = "jeton.invalide.expire"
        deconnexion = self.client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(deconnexion.status_code, 200)
        self.assertEqual(deconnexion.cookies[settings.JWT_COOKIE_ACCESS].value, "")
        self.assertEqual(deconnexion.cookies[settings.JWT_COOKIE_REFRESH].value, "")
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_configuration_forfaits_persistante_et_validee(self):
        self.client.force_authenticate(user=self.super_admin)
        tarifs = {
            "Gratuit": {"prix_mensuel_usd": 0, "quota_apprenants": 30},
            "Essentiel": {"prix_mensuel_usd": 89, "quota_apprenants": 350},
            "Croissance": {"prix_mensuel_usd": 219, "quota_apprenants": 2200},
            "Institutionnel": {"prix_mensuel_usd": 499, "quota_apprenants": None},
        }
        response = self.client.patch(
            "/api/plateforme/config/",
            {"tarifs_forfaits_usd": tarifs},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["tarifs_forfaits_usd"], tarifs)

        tarifs["Gratuit"]["prix_mensuel_usd"] = 1
        response_invalide = self.client.patch(
            "/api/plateforme/config/",
            {"tarifs_forfaits_usd": tarifs},
            format="json",
        )
        self.assertEqual(response_invalide.status_code, 400)

    def test_admin_affiche_le_logo_plateforme_televerse(self):
        logo = "data:image/png;base64,dGVzdA=="
        configuration, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        configuration.url_logo = logo
        configuration.save(update_fields=["url_logo"])

        self.client.force_login(self.super_admin)
        response = self.client.get("/admin/")

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, f'src="{logo}"', html=False)
        self.assertContains(response, f'href="{logo}"', html=False)

    def test_quota_etablissement_utilise_configuration_plateforme(self):
        configuration, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        tarifs = configuration.tarifs_forfaits_usd
        tarifs["Gratuit"]["quota_apprenants"] = 1
        configuration.tarifs_forfaits_usd = tarifs
        configuration.save(update_fields=["tarifs_forfaits_usd"])

        self.client.force_authenticate(user=self.directeur_a)
        response = self.client.post(
            f"/api/etablissements/{self.etab.id}/apprenants/",
            {
                "id": "apr-quota-configure",
                "matricule": "TST1-Q-CFG",
                "prenom": "Nouveau",
                "nom": "Quota",
                "sexe": "M",
                "date_naissance": "2005-01-01",
                "lieu_naissance": "Lyon",
                "telephone": "+33612345678",
                "courriel": "quota-configure@testmonde.org",
                "adresse": "Lyon",
                "id_unite": self.unite_a.id,
                "libelle_niveau": "L1",
                "date_inscription": "2026-09-01",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("quota", response.data)

    def test_rejet_injection_fk_cross_tenant(self):
        dir_etudes = Utilisateur.objects.create_user(
            id="usr-det-cross-a",
            courriel="etudes-cross@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Direction des études",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=dir_etudes,
            etablissement=self.etab,
            id_role="DIR_ETUDES",
            fonction_locale="Directeur des études",
        )
        self.client.force_authenticate(user=dir_etudes)

        resp_note = self.client.post(
            f"/api/etablissements/{self.etab.id}/notes/",
            {
                "id": "note-cross-1",
                "id_apprenant": self.apprenant_b_dossier.id,
                "id_element": self.element_a.id,
                "libelle_periode": "Session 1",
                "type_evaluation": "Devoir",
                "note": 16,
                "note_maximale": 20,
            },
            format="json",
        )
        self.assertEqual(resp_note.status_code, 400)

        resp_note_elem = self.client.post(
            f"/api/etablissements/{self.etab.id}/notes/",
            {
                "id": "note-cross-2",
                "id_apprenant": self.apprenant_a_dossier.id,
                "id_element": self.element_b.id,
                "libelle_periode": "Session 1",
                "type_evaluation": "Devoir",
                "note": 15,
                "note_maximale": 20,
            },
            format="json",
        )
        self.assertEqual(resp_note_elem.status_code, 400)

        econome = Utilisateur.objects.create_user(
            id="usr-eco-cross-a",
            courriel="econome-cross@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Économat",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=econome,
            etablissement=self.etab,
            id_role="ECONOME",
            fonction_locale="Économe",
        )
        self.client.force_authenticate(user=econome)
        resp_paiement = self.client.post(
            f"/api/etablissements/{self.etab.id}/paiements/",
            {
                "id": "pay-cross-1",
                "id_apprenant": self.apprenant_b_dossier.id,
                "montant_htg": 200,
                "mode_paiement": "Espèces",
                "libelle": "Tentative cross-tenant",
            },
            format="json",
        )
        self.assertEqual(resp_paiement.status_code, 400)

        self.client.force_authenticate(user=self.directeur_a)
        resp_doc = self.client.post(
            f"/api/etablissements/{self.etab.id}/documents/",
            {
                "id": "doc-cross-1",
                "id_apprenant": self.apprenant_b_dossier.id,
                "type_document": "Attestation",
                "emis_le": "2026-10-01",
            },
            format="json",
        )
        self.assertEqual(resp_doc.status_code, 400)

    def test_lms_devoirs_brouillons_et_auto_notation_apprenant_et_parent_bloques(self):
        devoir_ouvert = DevoirLms.objects.create(
            id="dev-ouvert-1",
            id_etablissement=self.etab,
            id_unite=self.unite_a,
            id_element=self.element_a,
            titre="TP Algorithmique 1",
            date_limite=timezone.localdate() + timedelta(days=5),
            points_max=20.0,
            statut="OUVERT",
        )
        DevoirLms.objects.create(
            id="dev-brouillon-1",
            id_etablissement=self.etab,
            id_unite=self.unite_a,
            id_element=self.element_a,
            titre="Examen secret (brouillon)",
            date_limite=timezone.localdate() + timedelta(days=10),
            points_max=20.0,
            statut="BROUILLON",
        )

        self.client.force_authenticate(user=self.apprenant)
        resp_devoirs = self.client.get(f"/api/etablissements/{self.etab.id}/lms-devoirs/")
        self.assertEqual(resp_devoirs.status_code, 200)
        ids_visibles = {d["id"] for d in resp_devoirs.data["results"]}
        self.assertIn(devoir_ouvert.id, ids_visibles)
        self.assertNotIn("dev-brouillon-1", ids_visibles)

        # Tentative d'auto-attribution de note ou statut EVALUE refusée (403)
        resp_triche = self.client.post(
            f"/api/etablissements/{self.etab.id}/lms-remises/",
            {
                "id": "rem-triche-1",
                "id_devoir": devoir_ouvert.id,
                "id_apprenant": self.apprenant_a_dossier.id,
                "lien_ou_fichier": "https://exemple.org/devoir.pdf",
                "note_attribuee": 20.0,
                "statut": "EVALUE",
            },
            format="json",
        )
        self.assertEqual(resp_triche.status_code, 403)

        # Parent interdit en écriture sur les remises
        self.client.force_authenticate(user=self.parent_a)
        resp_parent = self.client.post(
            f"/api/etablissements/{self.etab.id}/lms-remises/",
            {
                "id": "rem-parent-1",
                "id_devoir": devoir_ouvert.id,
                "id_apprenant": self.apprenant_a_dossier.id,
                "lien_ou_fichier": "https://exemple.org/devoir.pdf",
            },
            format="json",
        )
        self.assertEqual(resp_parent.status_code, 403)

    def test_invitations_masquent_jeton_et_exigent_mot_de_passe_actuel_si_compte_existant(self):
        utilisateur_existant = Utilisateur.objects.create_user(
            id="usr-multi-1",
            courriel="enseignant@horizonb.org",
            password=self.mot_de_passe,
            nom_complet="Prof Multi",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur_existant,
            etablissement=self.etab_b,
            id_role="ENSEIGNANT",
            fonction_locale="Maître de conférences",
        )

        self.client.force_authenticate(user=self.directeur_a)
        resp_invite = self.client.post(
            f"/api/etablissements/{self.etab.id}/invitations/",
            {
                "nom_complet": "Prof Multi",
                "courriel": "enseignant@horizonb.org",
                "id_role": "ENSEIGNANT",
                "fonction_locale": "Intervenant",
            },
            format="json",
        )
        self.assertEqual(resp_invite.status_code, 201)
        self.assertNotIn("jeton", resp_invite.data)

        resp_liste = self.client.get(f"/api/etablissements/{self.etab.id}/invitations/")
        self.assertEqual(resp_liste.status_code, 200)
        for item in resp_liste.data["results"]:
            self.assertNotIn("jeton", item)

        invitation = InvitationUtilisateur.objects.get(id=resp_invite.data["id"])

        # Activation anonyme sur compte existant sans mot_de_passe_actuel -> 403
        self.client.force_authenticate(user=None)
        resp_sans_mdp = self.client.post(
            f"/api/auth/invitations/{invitation.jeton}/activer/",
            {"mot_de_passe": "TentativePiratage2026!"},
            format="json",
        )
        self.assertEqual(resp_sans_mdp.status_code, 403)

        # Activation avec mot_de_passe_actuel valide -> 200 + rattachement multi-tenant
        resp_valide = self.client.post(
            f"/api/auth/invitations/{invitation.jeton}/activer/",
            {"mot_de_passe_actuel": self.mot_de_passe},
            format="json",
        )
        self.assertEqual(resp_valide.status_code, 200)
        self.assertTrue(
            AffiliationEtablissement.objects.filter(
                utilisateur=utilisateur_existant, etablissement=self.etab, id_role="ENSEIGNANT"
            ).exists()
        )
        self.assertTrue(
            AffiliationEtablissement.objects.filter(
                utilisateur=utilisateur_existant, etablissement=self.etab_b
            ).exists()
        )

    def test_revocation_utilisateur_multi_tenant_preserve_autre_etablissement(self):
        utilisateur_partage = Utilisateur.objects.create_user(
            id="usr-partage-1",
            courriel="partage@exemple.org",
            password=self.mot_de_passe,
            nom_complet="Parent Partagé",
            ids_apprenants_lies=[self.apprenant_a_dossier.id, self.apprenant_b_dossier.id],
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur_partage,
            etablissement=self.etab,
            id_role="PARENT",
            fonction_locale="Tuteur",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur_partage,
            etablissement=self.etab_b,
            id_role="PARENT",
            fonction_locale="Tuteur",
        )

        self.client.force_authenticate(user=self.directeur_a)
        # Blocage de la désactivation globale d'un compte multi-tenant
        resp_patch = self.client.patch(
            f"/api/etablissements/{self.etab.id}/utilisateurs/{utilisateur_partage.id}/",
            {"est_actif": False},
            format="json",
        )
        self.assertEqual(resp_patch.status_code, 400)

        # Suppression locale ne retire que l'affiliation de etab A et le lien d'apprenant de etab A
        resp_del = self.client.delete(
            f"/api/etablissements/{self.etab.id}/utilisateurs/{utilisateur_partage.id}/"
        )
        self.assertEqual(resp_del.status_code, 204)

        utilisateur_partage.refresh_from_db()
        self.assertTrue(utilisateur_partage.est_actif)
        self.assertFalse(
            AffiliationEtablissement.objects.filter(
                utilisateur=utilisateur_partage, etablissement=self.etab
            ).exists()
        )
        self.assertTrue(
            AffiliationEtablissement.objects.filter(
                utilisateur=utilisateur_partage, etablissement=self.etab_b
            ).exists()
        )
        self.assertEqual(utilisateur_partage.ids_apprenants_lies, [self.apprenant_b_dossier.id])

    def test_protections_saas_statut_paiement_suspension_et_quota(self):
        self.client.force_authenticate(user=self.directeur_a)

        # Un directeur ne peut ni s'auto-valider PAYE ni modifier statut
        resp_patch = self.client.patch(
            f"/api/etablissements/{self.etab.id}/",
            {
                "offre_saas": "Institutionnel",
                "statut_abonnement_saas": "PAYE",
                "reference_paiement_saas": "VIR-FAKE-999",
                "statut": "SUSPENDU",
            },
            format="json",
        )
        self.assertEqual(resp_patch.status_code, 200)
        self.etab.refresh_from_db()
        self.assertNotEqual(self.etab.statut_abonnement_saas, "PAYE")
        self.assertEqual(self.etab.statut, "ACTIF")

        # Si l'établissement est suspendu par la plateforme, le directeur est bloqué
        self.etab.statut = "SUSPENDU"
        self.etab.save(update_fields=["statut"])
        resp_suspendu = self.client.patch(
            f"/api/etablissements/{self.etab.id}/",
            {"statut": "ACTIF", "ville": "Marseille"},
            format="json",
        )
        self.assertEqual(resp_suspendu.status_code, 403)
        self.etab.refresh_from_db()
        self.assertEqual(self.etab.statut, "SUSPENDU")

        # Réactivation pour tester le quota Gratuit (30 apprenants)
        self.etab.statut = "ACTIF"
        self.etab.offre_saas = "Gratuit"
        self.etab.statut_abonnement_saas = "GRATUIT"
        self.etab.save(update_fields=["statut", "offre_saas", "statut_abonnement_saas"])

        # Il y a déjà 1 apprenant (apr-a-1) -> ajout de 29 pour atteindre 30
        for idx in range(2, 31):
            Apprenant.objects.create(
                id=f"apr-quota-{idx}",
                id_etablissement=self.etab,
                matricule=f"TST1-Q-{idx:03d}",
                prenom="Eleve",
                nom=f"Quota{idx}",
                sexe="F",
                date_naissance=date(2005, 1, 1),
                lieu_naissance="Lyon",
                telephone="+33612345678",
                courriel=f"q{idx}@testmonde.org",
                adresse="Lyon",
                id_unite=self.unite_a,
                libelle_niveau="L1",
                date_inscription=date(2026, 9, 1),
            )

        resp_31 = self.client.post(
            f"/api/etablissements/{self.etab.id}/apprenants/",
            {
                "id": "apr-quota-31",
                "matricule": "TST1-Q-031",
                "prenom": "Depassement",
                "nom": "Quota",
                "sexe": "M",
                "date_naissance": "2005-01-01",
                "lieu_naissance": "Lyon",
                "telephone": "+33612345678",
                "courriel": "q31@testmonde.org",
                "adresse": "Lyon",
                "id_unite": self.unite_a.id,
                "libelle_niveau": "L1",
                "date_inscription": "2026-09-01",
            },
            format="json",
        )
        self.assertEqual(resp_31.status_code, 400)

    def test_note_verrouillee_blocage_document_impaye_et_verrouillage_connexion(self):
        self.client.force_authenticate(user=self.directeur_a)

        note = NoteEvaluation.objects.create(
            id="note-verr-1",
            id_etablissement=self.etab,
            id_apprenant=self.apprenant_a_dossier,
            id_element=self.element_a,
            libelle_periode="Session 1",
            type_evaluation="Examen",
            note=14.0,
            note_maximale=20.0,
            verrouillee=False,
        )
        resp_verr = self.client.post(f"/api/etablissements/{self.etab.id}/notes/{note.id}/verrouiller/")
        self.assertEqual(resp_verr.status_code, 200)
        self.assertEqual(self.client.delete(f"/api/etablissements/{self.etab.id}/notes/{note.id}/").status_code, 403)

        # Blocage document si impayé (total_du=1200, total_paye=0)
        resp_doc_bloque = self.client.post(
            f"/api/etablissements/{self.etab.id}/documents/",
            {
                "id": "doc-impaye-1",
                "id_apprenant": self.apprenant_a_dossier.id,
                "type_document": "Relevé de notes",
                "emis_le": "2026-10-05",
            },
            format="json",
        )
        self.assertEqual(resp_doc_bloque.status_code, 400)

        # Verrouillage compte après 5 échecs de connexion
        self.client.force_authenticate(user=None)
        for _ in range(5):
            r = self.client.post(
                "/api/auth/token/",
                {"courriel": self.directeur_a.courriel, "mot_de_passe": "MauvaisMotDePasse!"},
                format="json",
            )
            self.assertEqual(r.status_code, 401)

        r_bloque = self.client.post(
            "/api/auth/token/",
            {"courriel": self.directeur_a.courriel, "mot_de_passe": self.mot_de_passe},
            format="json",
        )
        self.assertEqual(r_bloque.status_code, 429)
        self.directeur_a.refresh_from_db()
        self.assertIsNotNone(self.directeur_a.verrouille_jusqua)

    def test_permissions_objet_invitations_notifications_et_messagerie(self):
        enseignant_a = Utilisateur.objects.create_user(
            id="usr-ens-a",
            courriel="enseignant@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Prof Alpha",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=enseignant_a,
            etablissement=self.etab,
            id_role="ENSEIGNANT",
            fonction_locale="Professeur",
        )

        # 1. Actions objet sur InvitationsTenantViewSet (etablissement_id) + isolation cross-tenant
        inv_a = InvitationUtilisateur.objects.create(
            id="inv-obj-a",
            jeton="jeton-obj-a-123",
            etablissement=self.etab,
            nom_complet="Invité A",
            courriel="invite-a@testmonde.org",
            id_role="ENSEIGNANT",
            fonction_locale="Enseignant",
            statut="EN_ATTENTE",
            expire_le=timezone.now() + timedelta(hours=48),
        )
        inv_b = InvitationUtilisateur.objects.create(
            id="inv-obj-b",
            jeton="jeton-obj-b-456",
            etablissement=self.etab_b,
            nom_complet="Invité B",
            courriel="invite-b@horizonb.org",
            id_role="ENSEIGNANT",
            fonction_locale="Enseignant",
            statut="EN_ATTENTE",
            expire_le=timezone.now() + timedelta(hours=48),
        )

        self.client.force_authenticate(user=self.directeur_a)
        resp_renvoi = self.client.post(f"/api/etablissements/{self.etab.id}/invitations/{inv_a.id}/renvoyer/")
        self.assertEqual(resp_renvoi.status_code, 200)
        resp_revoq = self.client.post(f"/api/etablissements/{self.etab.id}/invitations/{inv_a.id}/revoquer/")
        self.assertEqual(resp_revoq.status_code, 200)
        inv_a.refresh_from_db()
        self.assertEqual(inv_a.statut, "REVOQUEE")

        self.assertEqual(
            self.client.post(f"/api/etablissements/{self.etab.id}/invitations/{inv_b.id}/revoquer/").status_code,
            404,
        )
        self.assertEqual(
            self.client.post(f"/api/etablissements/{self.etab_b.id}/invitations/{inv_b.id}/revoquer/").status_code,
            403,
        )

        # 2. Notifications : lecture/marquer-lue autorisées pour ENSEIGNANT, forge/PATCH/DELETE refusés
        notif_a = NotificationSysteme.objects.create(
            id="notif-a-1",
            id_etablissement=self.etab,
            titre="Info scolarité",
            description="Rappel conseil de classe.",
        )
        NotificationSysteme.objects.create(
            id="notif-b-1",
            id_etablissement=self.etab_b,
            titre="Secret B",
            description="Ne doit jamais fuiter.",
        )

        self.client.force_authenticate(user=enseignant_a)
        resp_notif_liste = self.client.get(f"/api/etablissements/{self.etab.id}/notifications/")
        self.assertEqual(resp_notif_liste.status_code, 200)
        self.assertEqual({n["id"] for n in resp_notif_liste.data["results"]}, {notif_a.id})

        resp_forge = self.client.post(
            f"/api/etablissements/{self.etab.id}/notifications/",
            {"id": "notif-fake", "titre": "Fausse alerte", "description": "Usurpation"},
            format="json",
        )
        self.assertEqual(resp_forge.status_code, 403)
        self.assertEqual(
            self.client.delete(f"/api/etablissements/{self.etab.id}/notifications/{notif_a.id}/").status_code,
            405,
        )
        resp_lue = self.client.post(
            f"/api/etablissements/{self.etab.id}/notifications/{notif_a.id}/marquer-lue/"
        )
        self.assertEqual(resp_lue.status_code, 200)
        notif_a.refresh_from_db()
        self.assertTrue(notif_a.lue)

        # 3. Messagerie directe : le serveur ignore role_expediteur / nom_expediteur spoofés
        fil_a = FilDiscussionDirecte.objects.create(
            id="fil-a-1",
            id_etablissement=self.etab,
            sujet="Suivi pédagogique",
            nom_interlocuteur="Parent Ba",
            role_interlocuteur="Parent",
            categorie="Parent / Tuteur",
            messages_non_lus=1,
        )
        resp_rep = self.client.post(
            f"/api/etablissements/{self.etab.id}/messagerie/{fil_a.id}/repondre/",
            {
                "contenu": "Voici le compte-rendu.",
                "nom_expediteur": "Usurpateur",
                "role_expediteur": "SUPER_ADMIN",
            },
            format="json",
        )
        self.assertEqual(resp_rep.status_code, 201)
        self.assertEqual(resp_rep.data["nom_expediteur"], "Prof Alpha")
        self.assertEqual(resp_rep.data["role_expediteur"], "ENSEIGNANT")
        fil_a.refresh_from_db()
        self.assertEqual(fil_a.messages_non_lus, 0)

    def test_changement_mot_de_passe_deblocage_calendrier_et_declaration_portail(self):
        # 1. Changement de mot de passe utilisateur
        self.client.force_authenticate(user=self.apprenant)
        resp_mdp = self.client.post(
            "/api/auth/password/change/",
            {
                "ancien_mot_de_passe": self.mot_de_passe,
                "nouveau_mot_de_passe": "NouveauMotDePasse2026!",
            },
            format="json",
        )
        self.assertEqual(resp_mdp.status_code, 200)
        self.apprenant.refresh_from_db()
        self.assertFalse(self.apprenant.doit_changer_mot_de_passe)

        # 2. Déclaration de paiement portail scopée à l'apprenant lié
        resp_portail = self.client.post(
            f"/api/etablissements/{self.etab.id}/paiements/declarer-portail/",
            {
                "id_apprenant": self.apprenant_a_dossier.id,
                "montant_htg": 250,
                "mode_paiement": "Virement",
                "code_reference": "VIR-TEST-2026",
            },
            format="json",
        )
        self.assertEqual(resp_portail.status_code, 201)

        # 3. Réinitialisation et déblocage par le directeur
        self.directeur_a.tentatives_connexion_echouees = 0
        self.directeur_a.verrouille_jusqua = None
        self.directeur_a.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])
        self.apprenant.tentatives_connexion_echouees = 5
        self.apprenant.verrouille_jusqua = timezone.now() + timedelta(minutes=15)
        self.apprenant.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])

        self.client.force_authenticate(user=self.directeur_a)
        resp_debloq = self.client.post(
            f"/api/etablissements/{self.etab.id}/utilisateurs/{self.apprenant.id}/debloquer/"
        )
        self.assertEqual(resp_debloq.status_code, 200)
        self.apprenant.refresh_from_db()
        self.assertEqual(self.apprenant.tentatives_connexion_echouees, 0)
        self.assertIsNone(self.apprenant.verrouille_jusqua)

        # 4. DIR_ETUDES peut créer un événement calendrier (emplois_du_temps:gerer)
        dir_etudes = Utilisateur.objects.create_user(
            id="usr-det-a",
            courriel="etudes@testmonde.org",
            password=self.mot_de_passe,
            nom_complet="Directeur Études",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=dir_etudes,
            etablissement=self.etab,
            id_role="DIR_ETUDES",
            fonction_locale="Directeur des Études",
        )
        self.client.force_authenticate(user=dir_etudes)
        resp_cal = self.client.post(
            f"/api/etablissements/{self.etab.id}/calendrier/",
            {
                "id": "cal-det-1",
                "type": "EXAMEN",
                "titre": "Partiels S1",
                "date_debut": "2026-12-10",
                "concerne_unites": "L1",
            },
            format="json",
        )
        self.assertEqual(resp_cal.status_code, 201)

        # 5. Création complète autonome retourne JWT access et utilisateur
        self.client.force_authenticate(user=None)
        resp_onboard = self.client.post(
            "/api/etablissements/creer-complet/",
            {
                "etablissement": {
                    "code": "NEWU",
                    "nom": "Université Nouvelle Test",
                    "nom_court": "Univ New",
                    "type": "UNIVERSITE",
                    "code_pays": "FR",
                    "nom_pays": "France",
                    "fuseau_horaire": "Europe/Paris",
                    "ville": "Nantes",
                    "adresse": "1 Rue de l'Université",
                    "telephone": "+33240000000",
                    "courriel": "rectorat@univnew.org",
                    "annee_academique": "2026-2027",
                    "libelle_periode_courante": "Semestre 1",
                    "devise_defaut": "EUR",
                    "nom_direction": "Jean Moreau",
                    "code_sceau": "SCEAU-NEWU",
                    "offre_saas": "Gratuit",
                },
                "fondateur": {
                    "nom_complet": "Jean Moreau",
                    "courriel": "jean.moreau@univnew.org",
                    "mot_de_passe": "FondateurRobuste2026!",
                },
            },
            format="json",
        )
        self.assertEqual(resp_onboard.status_code, 201)
        self.assertIn("access", resp_onboard.data)
        self.assertIn("utilisateur", resp_onboard.data)
        donnees_etablissement = resp_onboard.data["etablissement"]
        self.assertEqual(donnees_etablissement["statut_abonnement_saas"], "GRATUIT")
        self.assertEqual(
            date.fromisoformat(donnees_etablissement["date_fin_essai_saas"]),
            timezone.localdate() + timedelta(days=_obtenir_duree_essai_jours()),
        )

    def test_creation_forfait_payant_sans_moyen_de_paiement_est_refusee(self):
        self.client.force_authenticate(user=None)
        nombre_etablissements = Etablissement.objects.count()
        reponse = self.client.post(
            "/api/etablissements/creer-complet/",
            {"etablissement": {"offre_saas": "Essentiel"}},
            format="json",
        )
        self.assertEqual(reponse.status_code, 400)
        self.assertEqual(Etablissement.objects.count(), nombre_etablissements)

    def test_creation_etablissement_envoie_courriel_bienvenue_apres_commit(self):
        from django.core import mail

        self.client.force_authenticate(user=None)
        donnees = {
            "etablissement": {
                "code": "MAIL1",
                "nom": "École du Courriel",
                "nom_court": "École Courriel",
                "type": "SCOLAIRE",
                "code_pays": "FR",
                "nom_pays": "France",
                "fuseau_horaire": "Europe/Paris",
                "ville": "Lyon",
                "adresse": "1 rue du Test",
                "telephone": "+33142685500",
                "courriel": "ecole@courriel.test",
                "annee_academique": "2026-2027",
                "libelle_periode_courante": "Trimestre 1",
                "devise_defaut": "EUR",
                "nom_direction": "Nadia Test",
                "code_sceau": "SCEAU-MAIL1",
                "offre_saas": "Gratuit",
            },
            "fondateur": {
                "nom_complet": "Nadia Test",
                "courriel": "nadia@courriel.test",
                "mot_de_passe": "BienvenueCourriel2026!",
            },
        }
        with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
            with self.captureOnCommitCallbacks(execute=True):
                reponse = self.client.post(
                    "/api/etablissements/creer-complet/",
                    donnees,
                    format="json",
                    HTTP_IDEMPOTENCY_KEY="welcome-email-test",
                )

        self.assertEqual(reponse.status_code, 201, reponse.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("École du Courriel", mail.outbox[0].body)
        self.assertIn("Gratuit limité", mail.outbox[0].body)
        self.assertIn("période d'essai", mail.outbox[0].body)
        self.assertEqual(mail.outbox[0].to, ["nadia@courriel.test"])

    def test_confirmation_paiement_saas_idempotente(self):
        self.client.force_authenticate(user=self.directeur_a)
        url = f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/"
        donnees = {
            "offre_saas": "Essentiel",
            "moyen_paiement_saas": "MONCASH",
            "reference_paiement_saas": "PAY-IDEMPOTENT-001",
        }
        reponse_sans_cle = self.client.post(url, donnees, format="json")
        self.assertEqual(reponse_sans_cle.status_code, 400)
        self.assertFalse(PaiementSaas.objects.filter(id_etablissement=self.etab).exists())

        premiere_reponse = self.client.post(
            url,
            donnees,
            format="json",
            HTTP_IDEMPOTENCY_KEY="manual-payment-idempotency",
        )
        seconde_reponse = self.client.post(
            url,
            donnees,
            format="json",
            HTTP_IDEMPOTENCY_KEY="manual-payment-idempotency",
        )

        self.assertEqual(premiere_reponse.status_code, 200, premiere_reponse.data)
        self.assertEqual(seconde_reponse.status_code, 200, seconde_reponse.data)
        self.assertEqual(
            PaiementSaas.objects.filter(id_etablissement=self.etab).count(),
            1,
        )
        reponse_mauvaise_reutilisation = self.client.post(
            url,
            {**donnees, "reference_paiement_saas": "PAY-IDEMPOTENT-DIFFERENT"},
            format="json",
            HTTP_IDEMPOTENCY_KEY="manual-payment-idempotency",
        )
        self.assertEqual(reponse_mauvaise_reutilisation.status_code, 400)
        self.assertEqual(PaiementSaas.objects.filter(id_etablissement=self.etab).count(), 1)

    def test_session_stripe_reutilise_le_checkout_et_le_paiement(self):
        class ReponseStripe:
            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return None

            def read(self):
                return json.dumps(
                    {"id": "cs_test_idempotent", "url": "https://checkout.stripe.test/session"}
                ).encode("utf-8")

        self.client.force_authenticate(user=self.directeur_a)
        url = f"/api/etablissements/{self.etab.id}/creer-session-paiement-en-ligne/"
        donnees = {"offre_saas": "Essentiel", "moyen_paiement_saas": "CARTE_BANCAIRE"}
        with patch.dict(os.environ, {"STRIPE_SECRET_KEY": "sk_test_idempotence"}):
            with patch("etablissements.views.urllib.request.urlopen", return_value=ReponseStripe()) as stripe:
                premiere_reponse = self.client.post(
                    url,
                    donnees,
                    format="json",
                    HTTP_IDEMPOTENCY_KEY="stripe-session-idempotency",
                )
                seconde_reponse = self.client.post(
                    url,
                    donnees,
                    format="json",
                    HTTP_IDEMPOTENCY_KEY="stripe-session-idempotency",
                )

        self.assertEqual(premiere_reponse.status_code, 200, premiere_reponse.data)
        self.assertEqual(seconde_reponse.status_code, 200, seconde_reponse.data)
        self.assertEqual(premiere_reponse.data["checkout_url"], seconde_reponse.data["checkout_url"])
        self.assertEqual(stripe.call_count, 1)
        self.assertEqual(PaiementSaas.objects.filter(id_etablissement=self.etab).count(), 1)

    def test_console_refuse_un_essai_sur_un_forfait_payant(self):
        self.client.force_authenticate(user=self.super_admin)
        reponse = self.client.patch(
            f"/api/plateforme/etablissements/{self.etab.id}/",
            {
                "offre_saas": "Essentiel",
                "statut_abonnement_saas": "ESSAI_14J",
                "motif": "Le forfait payant exige un paiement",
            },
            format="json",
        )
        self.assertEqual(reponse.status_code, 400)
        self.etab.refresh_from_db()
        self.assertEqual(self.etab.offre_saas, "Gratuit")
        self.assertEqual(self.etab.statut_abonnement_saas, "GRATUIT")

    def test_creation_annonce_globale_genere_id_et_mappe_message_niveau(self):
        self.client.force_authenticate(user=self.super_admin)
        for niveau in ("INFO", "AVERTISSEMENT"):
            reponse = self.client.post(
                "/api/plateforme/annonces/",
                {
                    "titre": f"Annonce {niveau}",
                    "message": "Message publié depuis la console.",
                    "niveau": niveau,
                    "est_active": True,
                },
                format="json",
            )
            self.assertEqual(reponse.status_code, 201, reponse.data)
            self.assertTrue(reponse.data["id"].startswith("ann-"))
            self.assertEqual(reponse.data["message"], "Message publié depuis la console.")
            self.assertEqual(reponse.data["niveau"], niveau)
            annonce = AnnonceGlobalePlateforme.objects.get(pk=reponse.data["id"])
            self.assertEqual(annonce.contenu, "Message publié depuis la console.")

    def test_upgrade_payant_sans_paiement_reste_en_attente_sans_essai(self):
        self.client.force_authenticate(user=self.directeur_a)
        reponse = self.client.patch(
            f"/api/etablissements/{self.etab.id}/",
            {"offre_saas": "Essentiel"},
            format="json",
        )
        self.assertEqual(reponse.status_code, 200, reponse.data)
        self.etab.refresh_from_db()
        self.assertEqual(self.etab.offre_saas, "Essentiel")
        self.assertEqual(self.etab.statut_abonnement_saas, "EN_ATTENTE_PAIEMENT")
        self.assertIsNone(self.etab.date_fin_essai_saas)

    def test_forfait_gratuit_expire_a_la_duree_configuree(self):
        self.etab.date_fin_essai_saas = timezone.localdate() - timedelta(days=1)
        self.etab.save(update_fields=["date_fin_essai_saas"])
        with self.assertRaises(PermissionDenied):
            _verifier_abonnement_et_quota_apprenants(self.etab, verifier_quota=False)

    def test_creation_forfait_payant_avec_reference_reste_hors_essai(self):
        self.client.force_authenticate(user=None)
        reponse = self.client.post(
            "/api/etablissements/creer-complet/",
            {
                "etablissement": {
                    "offre_saas": "Essentiel",
                    "moyen_paiement_saas": "MONCASH",
                    "reference_paiement_saas": "PAY-TEST-1234",
                    "code": "PAYT",
                    "nom": "Établissement Payant Test",
                    "nom_court": "Payant Test",
                    "type": "SCOLAIRE",
                    "code_pays": "HT",
                    "nom_pays": "Haïti",
                    "fuseau_horaire": "America/Port-au-Prince",
                    "ville": "Port-au-Prince",
                    "adresse": "Port-au-Prince",
                    "telephone": "+50937000000",
                    "courriel": "direction@payant-test.org",
                    "annee_academique": "2026-2027",
                    "libelle_periode_courante": "1er trimestre",
                    "devise_defaut": "HTG",
                    "nom_direction": "Direction Test",
                    "code_sceau": "SCEAU-PAYT",
                },
                "fondateur": {
                    "nom_complet": "Direction Test",
                    "courriel": "fondateur@payant-test.org",
                    "mot_de_passe": "FondateurRobuste2026!",
                },
            },
            format="json",
        )
        self.assertEqual(reponse.status_code, 201, reponse.data)
        donnees_etablissement = reponse.data["etablissement"]
        self.assertEqual(donnees_etablissement["statut_abonnement_saas"], "EN_ATTENTE_PAIEMENT")
        self.assertIsNone(donnees_etablissement["date_fin_essai_saas"])

    def test_reinitialisation_otp_et_connexion_telephone(self):
        from django.test import override_settings

        # Ajout d'un numéro de téléphone unique sur apprenant
        self.apprenant.telephone = "+33611223344"
        self.apprenant.save(update_fields=["telephone"])

        with override_settings(
            DEBUG=True,
            EMAIL_BACKEND="django.core.mail.backends.console.EmailBackend",
        ):
            resp_demande = self.client.post(
                "/api/auth/password/reset/",
                {"identifiant": "+33 6 11 22 33 44"},
                format="json",
            )
        self.assertEqual(resp_demande.status_code, 200)
        self.assertIn("otp_demo", resp_demande.data)
        code_otp = resp_demande.data["otp_demo"]

        # Mauvais OTP refusé
        resp_faux = self.client.post(
            "/api/auth/password/reset/confirm/",
            {
                "identifiant": self.apprenant.courriel,
                "code_otp": "000000",
                "nouveau_mot_de_passe": "ResetValide2026!",
            },
            format="json",
        )
        self.assertEqual(resp_faux.status_code, 400)

        # OTP valide réinitialise le mot de passe et débloque la connexion par téléphone
        resp_ok = self.client.post(
            "/api/auth/password/reset/confirm/",
            {
                "identifiant": "+33611223344",
                "code_otp": code_otp,
                "nouveau_mot_de_passe": "ResetValide2026!",
            },
            format="json",
        )
        self.assertEqual(resp_ok.status_code, 200)

        resp_login = self.client.post(
            "/api/auth/token/",
            {"courriel": "+33 6 11 22 33 44", "mot_de_passe": "ResetValide2026!"},
            format="json",
        )
        self.assertEqual(resp_login.status_code, 200)
        self.assertIn("access", resp_login.data)

    def test_televersement_et_isolation_fichiers_multi_tenant(self):
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings

        directeur_b = Utilisateur.objects.create_user(
            id="usr-dir-b",
            courriel="dir@horizonb.org",
            password=self.mot_de_passe,
            nom_complet="Luc Bernard",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=directeur_b,
            etablissement=self.etab_b,
            id_role="DIRECTEUR",
            fonction_locale="Directeur",
        )

        with tempfile.TemporaryDirectory() as media_tmp, override_settings(MEDIA_ROOT=media_tmp):
            self.client.force_authenticate(user=self.directeur_a)

            # Extension HTML dangereuse bloquée (400)
            mauvais_fichier = SimpleUploadedFile(
                "piege.html",
                b"<script>alert(1)</script>",
                content_type="text/html",
            )
            resp_refus = self.client.post(
                f"/api/etablissements/{self.etab.id}/fichiers/",
                {"fichier": mauvais_fichier},
                format="multipart",
            )
            self.assertEqual(resp_refus.status_code, 400)

            # PDF légitime accepté pour l'établissement A
            bon_fichier = SimpleUploadedFile(
                "cours_algorithme.pdf",
                b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF",
                content_type="application/pdf",
            )
            resp_upload = self.client.post(
                f"/api/etablissements/{self.etab.id}/fichiers/",
                {"fichier": bon_fichier},
                format="multipart",
            )
            self.assertEqual(resp_upload.status_code, 201)
            fichier_id = resp_upload.data["id"]

            # Membre autorisé de l'établissement A peut télécharger avec en-tête nosniff
            self.client.force_authenticate(user=self.apprenant)
            resp_dl_a = self.client.get(f"/api/fichiers/{fichier_id}/")
            self.assertEqual(resp_dl_a.status_code, 200)
            self.assertEqual(resp_dl_a.headers.get("X-Content-Type-Options"), "nosniff")

            # Directeur de l'établissement B reçoit 404 (isolation stricte cross-tenant)
            try:
                self.client.force_authenticate(user=directeur_b)
                resp_dl_b = self.client.get(f"/api/fichiers/{fichier_id}/")
                self.assertEqual(resp_dl_b.status_code, 404)
            finally:
                # Close the file only; HttpResponse.close() closes DB connections inside TestCase's transaction.
                resp_dl_a._resource_closers[0]()

    def test_paiement_saas_multi_methodes_taux_et_simulation_protegee(self):
        from django.test import override_settings

        self.client.force_authenticate(user=self.directeur_a)
        self.assertEqual(self.client.post("/api/etablissements/", {}, format="json").status_code, 405)

        # 1. Rejet si forfait Gratuit
        resp_gratuit = self.client.post(
            f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
            {
                "offre_saas": "Gratuit",
                "moyen_paiement_saas": "MONCASH",
                "reference_paiement_saas": "PAY-20261209-100001",
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="invalid-free-plan",
        )
        self.assertEqual(resp_gratuit.status_code, 400)

        # 2. Rejet si référence trop courte
        resp_ref_courte = self.client.post(
            f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
            {
                "offre_saas": "Essentiel",
                "moyen_paiement_saas": "MONCASH",
                "reference_paiement_saas": "AB",
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="invalid-short-reference",
        )
        self.assertEqual(resp_ref_courte.status_code, 400)

        # 3. Simulation dev/test refusée en production (DEBUG=False) pour un directeur standard
        with override_settings(DEBUG=False):
            resp_sim_interdite = self.client.post(
                f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
                {
                    "offre_saas": "Essentiel",
                    "moyen_paiement_saas": "MONCASH",
                    "reference_paiement_saas": "PAY-20261209-100002",
                    "simuler_confirmation": True,
                },
                format="json",
                HTTP_IDEMPOTENCY_KEY="invalid-simulation",
            )
            self.assertEqual(resp_sim_interdite.status_code, 403)

        # 4. Soumission réelle Moncash (79 USD * 133.50 HTG = 10546.50 HTG) -> EN_ATTENTE_PAIEMENT
        resp_moncash = self.client.post(
            f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
            {
                "offre_saas": "Essentiel",
                "moyen_paiement_saas": "MONCASH",
                "reference_paiement_saas": "PAY-20261209-100003",
                "simuler_confirmation": False,
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="moncash-first",
        )
        self.assertEqual(resp_moncash.status_code, 200)
        self.etab.refresh_from_db()
        self.assertEqual(self.etab.statut_abonnement_saas, "EN_ATTENTE_PAIEMENT")
        self.assertEqual(self.etab.moyen_paiement_saas, "MONCASH")
        self.assertEqual(self.etab.devise_paiement_saas, "HTG")
        self.assertEqual(float(self.etab.taux_change_paiement_saas), 133.5)
        self.assertEqual(float(self.etab.montant_paiement_saas), 10546.5)
        self.assertIn("509 44521822", self.etab.coordonnees_paiement_saas)

        # 5. Simulation autorisée en DEBUG=True (Agent Natcash : 1 USD = 135.00 HTG) -> PAYE
        with override_settings(DEBUG=True):
            resp_natcash = self.client.post(
                f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
                {
                    "offre_saas": "Croissance",
                    "moyen_paiement_saas": "NATCASH_AGENT",
                    "reference_paiement_saas": "PAY-20261209-100004",
                    "simuler_confirmation": True,
                },
                format="json",
                HTTP_IDEMPOTENCY_KEY="natcash-first",
            )
            self.assertEqual(resp_natcash.status_code, 200)
            self.etab.refresh_from_db()
            self.assertEqual(self.etab.statut_abonnement_saas, "PAYE")
            self.assertEqual(self.etab.moyen_paiement_saas, "NATCASH_AGENT")
            self.assertEqual(float(self.etab.taux_change_paiement_saas), 135.0)
            self.assertEqual(float(self.etab.montant_paiement_saas), 199.0 * 135.0)

        # 6. Création complète autonome Étape 5 avec Sogebank US en DEBUG=True
        self.client.force_authenticate(user=None)
        with override_settings(DEBUG=True):
            resp_onboard_pay = self.client.post(
                "/api/etablissements/creer-complet/",
                {
                    "etablissement": {
                        "code": "SOGE",
                        "nom": "Institut Sogebank Test",
                        "nom_court": "SogeTest",
                        "type": "SCOLAIRE",
                        "code_pays": "HT",
                        "nom_pays": "Haïti",
                        "fuseau_horaire": "America/Port-au-Prince",
                        "ville": "Port-au-Prince",
                        "adresse": "Delmas 33",
                        "telephone": "+50944521822",
                        "courriel": "dir@sogetest.ht",
                        "annee_academique": "2026-2027",
                        "libelle_periode_courante": "Trimestre 1",
                        "devise_defaut": "HTG",
                        "nom_direction": "Marc Jean",
                        "code_sceau": "SCEAU-SOGE",
                        "offre_saas": "Essentiel",
                        "statut_abonnement_saas": "PAYE",
                        "moyen_paiement_saas": "SOGEBANK_US",
                        "reference_paiement_saas": "PAY-20261209-998877",
                    },
                    "fondateur": {
                        "nom_complet": "Marc Jean",
                        "courriel": "marc.jean@sogetest.ht",
                        "mot_de_passe": "FondateurSoge2026!",
                    },
                    "simuler_confirmation": True,
                },
                format="json",
            )
            self.assertEqual(resp_onboard_pay.status_code, 201)
            etab_data = resp_onboard_pay.data["etablissement"]
            self.assertEqual(etab_data["moyen_paiement_saas"], "SOGEBANK_US")
            self.assertEqual(etab_data["devise_paiement_saas"], "USD")
            self.assertEqual(float(etab_data["montant_paiement_saas"]), 79.0)
            self.assertEqual(etab_data["statut_abonnement_saas"], "PAYE")

    def test_assistant_discuter_validation_et_isolation_multi_tenant(self):
        import os
        from unittest.mock import patch

        # 1. Mode invalide -> 400
        resp_mode = self.client.post(
            "/api/assistant/discuter/",
            {"mode": "inconnu", "messages": [{"role": "user", "texte": "Bonjour"}]},
            format="json",
        )
        self.assertEqual(resp_mode.status_code, 400)

        # 2. Messages vides -> 400
        resp_vide = self.client.post(
            "/api/assistant/discuter/",
            {"mode": "global", "messages": []},
            format="json",
        )
        self.assertEqual(resp_vide.status_code, 400)

        # 3. Mode etablissement sans authentification -> 401
        self.client.force_authenticate(user=None)
        resp_anon = self.client.post(
            "/api/assistant/discuter/",
            {
                "mode": "etablissement",
                "messages": [{"role": "user", "texte": "Combien d'élèves ?"}],
                "contexte": {"etablissement": {"id": self.etab.id}},
            },
            format="json",
        )
        self.assertEqual(resp_anon.status_code, 401)

        # 4. Utilisateur de l'établissement A demandant l'assistant de l'établissement B -> 403
        self.client.force_authenticate(user=self.directeur_a)
        resp_cross = self.client.post(
            "/api/assistant/discuter/",
            {
                "mode": "etablissement",
                "messages": [{"role": "user", "texte": "Données internes"}],
                "contexte": {"etablissement": {"id": self.etab_b.id}},
            },
            format="json",
        )
        self.assertEqual(resp_cross.status_code, 403)

        # 5. Sans GEMINI_API_KEY, l'endpoint renvoie 503 explicite (pas de fausse réponse simulée)
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}, clear=False):
            resp_sans_cle = self.client.post(
                "/api/assistant/discuter/",
                {
                    "mode": "etablissement",
                    "messages": [{"role": "user", "texte": "Résumé de mon école"}],
                    "contexte": {"etablissement": {"id": self.etab.id}},
                },
                format="json",
            )
            self.assertEqual(resp_sans_cle.status_code, 503)

    @override_settings(DJANGO_GOOGLE_CLIENT_ID="client-public-id")
    @patch("comptes.views.google_id_token.verify_oauth2_token")
    def test_connexion_google_verifie_le_jeton_id_et_cree_la_session(
        self, verifier_jeton
    ):
        self.super_admin.nom_complet = self.super_admin.courriel.split("@")[0]
        self.super_admin.save(update_fields=["nom_complet"])
        verifier_jeton.return_value = {
            "email": self.super_admin.courriel,
            "email_verified": True,
            "name": "Super Admin",
            "picture": "https://example.com/avatar-super.jpg",
        }

        response = self.client.post(
            "/api/auth/google/",
            {"id_token": "credential-gis"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["utilisateur"]["id"], self.super_admin.id)
        self.assertEqual(response.data["utilisateur"]["nom_complet"], "Super Admin")
        self.assertEqual(
            response.data["utilisateur"]["url_avatar"],
            "https://example.com/avatar-super.jpg",
        )
        self.assertIn("access", response.data)
        verifier_jeton.assert_called_once()

    @override_settings(DJANGO_GOOGLE_CLIENT_ID="test-client-id.apps.googleusercontent.com")
    @patch("comptes.views.google_id_token.verify_oauth2_token")
    def test_creation_etablissement_conserve_le_profil_google(self, verifier_jeton):
        self.client.force_authenticate(user=None)
        self.client.credentials()
        verifier_jeton.return_value = {
            "email": "jean.baptiste@ecole-test.ht",
            "email_verified": True,
            "given_name": "Jean",
            "family_name": "Baptiste",
            "picture": "https://example.com/avatar-jean.jpg",
        }

        response_google = self.client.post(
            "/api/auth/google/",
            {"id_token": "credential-gis"},
            format="json",
        )
        self.assertEqual(response_google.status_code, 200)
        self.assertTrue(response_google.data["besoin_etablissement"])
        self.assertEqual(response_google.data["utilisateur"]["nom_complet"], "Jean Baptiste")
        self.assertEqual(
            response_google.data["utilisateur"]["url_avatar"],
            "https://example.com/avatar-jean.jpg",
        )

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response_google.data['access']}")
        response_creation = self.client.post(
            "/api/etablissements/creer-complet/",
            {
                "etablissement": {
                    "code": "CJB",
                    "nom": "Collège Jean Baptiste",
                    "nom_court": "Collège JB",
                    "type": "SCOLAIRE",
                    "code_pays": "HT",
                    "nom_pays": "Haïti",
                    "fuseau_horaire": "America/Port-au-Prince",
                    "autorite_tutelle": "MENFP",
                    "ville": "Port-au-Prince",
                    "adresse": "Port-au-Prince, Haïti",
                    "telephone": "+509 3712 4567",
                    "courriel": "jean.baptiste@ecole-test.ht",
                    "annee_academique": "2026-2027",
                    "libelle_periode_courante": "1er Trimestre",
                    "devise_defaut": "HTG",
                    "taux_change_usd": 132,
                    "format_matricule": "CJB-26-{SEQ}",
                    "echelle_notation": 10,
                    "note_passage": 5,
                    "couleur_accent": "blue",
                    "titre_direction": "Directeur d’établissement",
                    "nom_direction": "Jean Baptiste",
                    "code_sceau": "SCEAU-CJB-HT",
                    "offre_saas": "Gratuit",
                },
                "unites": [],
                "elements": [],
                "fondateur": {
                    "nom_complet": "Jean Baptiste",
                    "courriel": "jean.baptiste@ecole-test.ht",
                    "telephone": "+509 3899 1122",
                    "mot_de_passe": "",
                },
                "rattacher_compte_courant": True,
            },
            format="json",
        )

        self.assertEqual(response_creation.status_code, 201, response_creation.data)
        utilisateur = Utilisateur.objects.get(courriel="jean.baptiste@ecole-test.ht")
        self.assertEqual(utilisateur.telephone, "+509 3899 1122")
        self.assertEqual(utilisateur.ville, "Port-au-Prince")
        self.assertEqual(utilisateur.pays, "Haïti")
        self.assertEqual(utilisateur.url_avatar, "https://example.com/avatar-jean.jpg")
        self.assertTrue(
            AffiliationEtablissement.objects.filter(
                utilisateur=utilisateur,
                etablissement_id=response_creation.data["etablissement"]["id"],
                id_role="DIRECTEUR",
            ).exists()
        )


class TestsGouvernanceIsolationEt2FA(TestCase):
    def setUp(self):
        cache.clear()
        ConfigurationPlateforme.objects.get_or_create(pk=1)
        self.etab = Etablissement.objects.create(
            id="etb-iso-1",
            code="ISO1",
            nom="Institut Modèle Isolation",
            nom_court="Institut ISO1",
            type="SCOLAIRE",
            code_pays="HT",
            nom_pays="Haïti",
            fuseau_horaire="America/Port-au-Prince",
            autorite_tutelle="MENFP",
            ville="Port-au-Prince",
            adresse="10 Rue Capois",
            telephone="+509 3700 0001",
            courriel="direction@iso1.edu.ht",
            annee_academique="2026-2027",
            libelle_periode_courante="1er Trimestre",
            devise_defaut="HTG",
            taux_change_usd=132.0,
            nom_direction="Directeur Isolation",
            code_sceau="SCEAU-ISO1",
            offre_saas="Essentiel",
            statut_abonnement_saas="ESSAI_14J",
            date_fin_essai_saas=date.today() + timedelta(days=5),
        )
        self.unite = UniteAcademique.objects.create(
            id="uni-iso-1",
            id_etablissement=self.etab,
            code="TERM-A",
            nom="Terminale A",
            categorie="Secondaire",
            niveau_ou_duree="12e année",
        )
        self.apprenant = Apprenant.objects.create(
            id="app-iso-1",
            id_etablissement=self.etab,
            matricule="ISO1-2026-001",
            prenom="Nadège",
            nom="Pierre",
            sexe="F",
            date_naissance=date(2007, 5, 14),
            lieu_naissance="Port-au-Prince",
            telephone="+509 3811 2233",
            adresse="Delmas 33",
            id_unite=self.unite,
            libelle_niveau="Terminale A",
            date_inscription=date(2026, 9, 1),
        )
        self.super_admin = Utilisateur.objects.create_superuser(
            courriel="superadmin.gov@klasik.edu",
            password="SuperPassword!2026",
            nom_complet="Opérateur Plateforme",
            telephone="+509 3700 9900",
            est_super_admin_plateforme=True,
            role_plateforme="SUPER_ADMIN",
        )
        self.directeur = Utilisateur.objects.create_user(
            courriel="directeur.iso1@iso1.edu.ht",
            password="DirPassword!2026",
            nom_complet="Directeur Isolation",
            telephone="+509 3700 0002",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.directeur,
            etablissement=self.etab,
            id_role="DIRECTEUR",
        )
        self.client_api = APIClient()

    def test_super_admin_non_affilie_isole_des_donnees_metier_api_et_django_admin(self):
        from django.contrib import admin as django_admin
        from django.test import RequestFactory

        self.client_api.force_authenticate(user=self.super_admin)

        # Bloqué sur toutes les données métier tenant sans session support exceptionnelle
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/apprenants/").status_code,
            403,
        )
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/paiements/").status_code,
            403,
        )
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/documents/").status_code,
            403,
        )

        # Autorisé sur la console plateforme qui retourne uniquement des agrégats sans PII apprenant
        rep_plt = self.client_api.get("/api/plateforme/etablissements/")
        self.assertEqual(rep_plt.status_code, 200)
        ligne = next(item for item in rep_plt.data if item["id"] == self.etab.id)
        self.assertEqual(ligne["nombre_apprenants_total"], 1)
        self.assertEqual(ligne["nombre_unites_total"], 1)
        self.assertNotIn("apprenants", ligne)

        # Isolation Django Admin : les tables métier doivent refuser accès même au superuser
        req = RequestFactory().get("/admin/")
        req.user = self.super_admin
        modele_admin = django_admin.site._registry[Apprenant]
        self.assertFalse(modele_admin.has_module_permission(req))
        self.assertFalse(modele_admin.has_view_permission(req, self.apprenant))

    def test_session_support_exceptionnel_lecture_seule_et_revocation(self):
        # 1. Super-Admin demande une session support
        self.client_api.force_authenticate(user=self.super_admin)
        rep_demande = self.client_api.post(
            "/api/plateforme/sessions-support/",
            {
                "id_etablissement": self.etab.id,
                "motif": "Diagnostic erreur de configuration unités",
                "duree_minutes": 30,
            },
            format="json",
        )
        self.assertEqual(rep_demande.status_code, 201, rep_demande.data)
        session_id = rep_demande.data["id"]

        # Encore EN_ATTENTE : accès toujours interdit
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/apprenants/").status_code,
            403,
        )

        # 2. Le directeur approuve la session support
        self.client_api.force_authenticate(user=self.directeur)
        rep_appro = self.client_api.post(
            f"/api/etablissements/{self.etab.id}/support-exceptionnel/approuver/",
            {"session_id": session_id, "duree_minutes": 45},
            format="json",
        )
        self.assertEqual(rep_appro.status_code, 200, rep_appro.data)
        self.assertEqual(rep_appro.data["statut"], "ACTIVE")

        # 3. Super-Admin peut lire en GET, mais toute écriture reste interdite (403)
        self.client_api.force_authenticate(user=self.super_admin)
        rep_get = self.client_api.get(f"/api/etablissements/{self.etab.id}/apprenants/")
        self.assertEqual(rep_get.status_code, 200)
        rep_post = self.client_api.post(
            f"/api/etablissements/{self.etab.id}/apprenants/",
            {"matricule": "HACK-1", "prenom": "X", "nom": "Y"},
            format="json",
        )
        self.assertEqual(rep_post.status_code, 403)

        # 4. Révocation immédiate coupe immédiatement le GET
        rep_rev = self.client_api.post(
            f"/api/plateforme/sessions-support/{session_id}/revoquer/",
            {},
            format="json",
        )
        self.assertEqual(rep_rev.status_code, 200)
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/apprenants/").status_code,
            403,
        )

    def test_gouvernance_motif_obligatoire_corbeille_et_restauration(self):
        self.client_api.force_authenticate(user=self.super_admin)

        # basculer_statut sans motif -> 400
        rep_sans_motif = self.client_api.post(
            f"/api/plateforme/etablissements/{self.etab.id}/basculer_statut/",
            {"motif": ""},
            format="json",
        )
        self.assertEqual(rep_sans_motif.status_code, 400)

        # basculer_statut avec motif -> 200 + audit
        rep_suspend = self.client_api.post(
            f"/api/plateforme/etablissements/{self.etab.id}/basculer_statut/",
            {"motif": "Maintenance demandée par l'institution"},
            format="json",
        )
        self.assertEqual(rep_suspend.status_code, 200)
        self.assertEqual(rep_suspend.data["statut"], "SUSPENDU")
        self.assertTrue(
            JournalAuditPlateforme.objects.filter(cible_id=self.etab.id).exists()
        )

        # Suppression sans confirmation_nom exacte -> 400
        rep_mauvais_nom = self.client_api.delete(
            f"/api/plateforme/etablissements/{self.etab.id}/",
            {"motif": "Fermeture fin contrat", "confirmation_nom": "MAUVAIS NOM"},
            format="json",
        )
        self.assertEqual(rep_mauvais_nom.status_code, 400)

        # Suppression avec confirmation exacte -> 200 soft delete
        rep_supp = self.client_api.delete(
            f"/api/plateforme/etablissements/{self.etab.id}/",
            {"motif": "Fermeture fin contrat", "confirmation_nom": self.etab.nom},
            format="json",
        )
        self.assertEqual(rep_supp.status_code, 200)
        self.etab.refresh_from_db()
        self.assertTrue(self.etab.est_supprime)

        # Restauration -> 200
        rep_rest = self.client_api.post(
            f"/api/plateforme/etablissements/{self.etab.id}/restaurer/",
            {"motif": "Réouverture établissement"},
            format="json",
        )
        self.assertEqual(rep_rest.status_code, 200)
        self.etab.refresh_from_db()
        self.assertFalse(self.etab.est_supprime)
        self.assertEqual(self.etab.statut, "ACTIF")

    def test_2fa_totp_enrollement_defi_connexion_et_codes_secours_usage_unique(self):
        # 1. Configuration et activation 2FA
        self.client_api.force_authenticate(user=self.directeur)
        rep_conf = self.client_api.post("/api/auth/2fa/configurer/", {}, format="json")
        self.assertEqual(rep_conf.status_code, 200)
        secret = rep_conf.data["secret"]
        self.assertIn("otpauth://totp/", rep_conf.data["otpauth_uri"])

        code_valide = code_totp_pour_instant(secret)
        rep_act = self.client_api.post("/api/auth/2fa/activer/", {"code": code_valide}, format="json")
        self.assertEqual(rep_act.status_code, 200, rep_act.data)
        codes_secours = rep_act.data["codes_secours"]
        self.assertEqual(len(codes_secours), 8)

        # 2. Connexion : doit demander la 2FA
        client_anon = APIClient()
        rep_login = client_anon.post(
            "/api/auth/token/",
            {"courriel": self.directeur.courriel, "mot_de_passe": "DirPassword!2026"},
            format="json",
        )
        self.assertEqual(rep_login.status_code, 200)
        self.assertTrue(rep_login.data["necessite_2fa"])
        jeton_tmp = rep_login.data["jeton_2fa_temporaire"]

        # 3. Validation avec code TOTP
        rep_verif = client_anon.post(
            "/api/auth/2fa/verifier-connexion/",
            {"jeton_2fa_temporaire": jeton_tmp, "code": code_totp_pour_instant(secret)},
            format="json",
        )
        self.assertEqual(rep_verif.status_code, 200, rep_verif.data)
        self.assertIn("access", rep_verif.data)

        # 4. Validation avec un code de secours puis rejet si réutilisé
        rep_login_2 = client_anon.post(
            "/api/auth/token/",
            {"courriel": self.directeur.courriel, "mot_de_passe": "DirPassword!2026"},
            format="json",
        )
        jeton_tmp_2 = rep_login_2.data["jeton_2fa_temporaire"]
        code_secours_1 = codes_secours[0]
        rep_sec_ok = client_anon.post(
            "/api/auth/2fa/verifier-connexion/",
            {"jeton_2fa_temporaire": jeton_tmp_2, "code": code_secours_1},
            format="json",
        )
        self.assertEqual(rep_sec_ok.status_code, 200)

        rep_login_3 = client_anon.post(
            "/api/auth/token/",
            {"courriel": self.directeur.courriel, "mot_de_passe": "DirPassword!2026"},
            format="json",
        )
        rep_sec_reutilise = client_anon.post(
            "/api/auth/2fa/verifier-connexion/",
            {"jeton_2fa_temporaire": rep_login_3.data["jeton_2fa_temporaire"], "code": code_secours_1},
            format="json",
        )
        self.assertEqual(rep_sec_reutilise.status_code, 401)
        self.assertGreaterEqual(SessionActiveUtilisateur.objects.filter(utilisateur=self.directeur).count(), 2)

    def test_paiement_saas_code_promo_et_facture_generee(self):
        CodePromoSaas.objects.create(
            id="prm-rentree",
            code="RENTREE25",
            description="Remise rentrée 25%",
            type_reduction="POURCENTAGE",
            valeur=25.0,
            est_actif=True,
        )
        self.client_api.force_authenticate(user=self.directeur)
        rep_paiement = self.client_api.post(
            f"/api/etablissements/{self.etab.id}/confirmer-paiement-saas/",
            {
                "offre_saas": "Croissance",
                "moyen_paiement_saas": "MONCASH",
                "reference_paiement_saas": "MC-99887766",
                "code_promo": "RENTREE25",
                "simuler_confirmation": False,
            },
            format="json",
            HTTP_IDEMPOTENCY_KEY="promo-payment",
        )
        self.assertEqual(rep_paiement.status_code, 200, rep_paiement.data)
        paiement = PaiementSaas.objects.get(id_etablissement=self.etab, reference_paiement="MC-99887766")
        self.assertEqual(paiement.statut, "EN_ATTENTE")
        self.assertAlmostEqual(paiement.reduction_usd, round(199.0 * 0.25, 2), places=2)

        # Validation par le Super-Admin Finance -> génère une FactureSaas et active l'abonnement
        self.client_api.force_authenticate(user=self.super_admin)
        rep_val = self.client_api.post(
            f"/api/plateforme/paiements-saas/{paiement.id}/valider/",
            {"motif": "Rapprochement relevé MonCash OK"},
            format="json",
        )
        self.assertEqual(rep_val.status_code, 200, rep_val.data)
        self.etab.refresh_from_db()
        self.assertEqual(self.etab.statut_abonnement_saas, "PAYE")
        self.assertTrue(FactureSaas.objects.filter(id_paiement=paiement, statut="PAYEE").exists())

    def test_verificateur_qr_public_anonyme_sans_fuite_pii(self):
        doc = DocumentOfficielEmis.objects.create(
            id="doc-pub-1",
            id_etablissement=self.etab,
            numero_document="DOC-ISO1-000042",
            id_apprenant=self.apprenant,
            type_document="Diplôme",
            emis_le=date(2026, 7, 1),
            emis_par="Directeur Isolation",
            empreinte_verification="HT-ISO1-AB12CD34",
        )
        client_anon = APIClient()
        rep_ok = client_anon.get(f"/api/documents/verifier/?empreinte={doc.empreinte_verification}")
        self.assertEqual(rep_ok.status_code, 200, rep_ok.data)
        self.assertTrue(rep_ok.data["valide"])
        self.assertEqual(rep_ok.data["numero_document"], "DOC-ISO1-000042")
        self.assertNotIn("Nadège", str(rep_ok.data))
        self.assertTrue(JournalVerificationDocument.objects.filter(document=doc, valide=True).exists())

        rep_ko = client_anon.get("/api/documents/verifier/?empreinte=INCONNU-9999")
        self.assertEqual(rep_ko.status_code, 404)

        # Si l'établissement est mis en corbeille, le document ne répond plus valide
        self.etab.est_supprime = True
        self.etab.save(update_fields=["est_supprime"])
        rep_suppr = client_anon.get(f"/api/documents/verifier/?empreinte={doc.empreinte_verification}")
        self.assertEqual(rep_suppr.status_code, 404)


class TestsPersistanceMySqlSourceDeVerite(TestCase):
    def setUp(self):
        cache.clear()
        ConfigurationPlateforme.objects.get_or_create(pk=1)
        self.etab = Etablissement.objects.create(
            id="etb-sql-1",
            code="SQL1",
            nom="Institut Source Vérité",
            nom_court="Institut SQL1",
            type="SCOLAIRE",
            code_pays="HT",
            nom_pays="Haïti",
            fuseau_horaire="America/Port-au-Prince",
            ville="Port-au-Prince",
            adresse="1 Rue Principale",
            telephone="+509 3700 1001",
            courriel="dir@sql1.edu.ht",
            annee_academique="2026-2027",
            libelle_periode_courante="1er Trimestre",
            devise_defaut="HTG",
            taux_change_usd=132.0,
            nom_direction="Directeur SQL",
            code_sceau="SCEAU-SQL1",
            offre_saas="Essentiel",
            statut_abonnement_saas="PAYE",
        )
        self.unite_a = UniteAcademique.objects.create(
            id="uni-sql-a",
            id_etablissement=self.etab,
            code="6E-A",
            nom="6ème A",
            categorie="Secondaire",
            niveau_ou_duree="6ème",
            frais_inscription_htg=1000.0,
            frais_scolarite_htg=9000.0,
            capacite=30,
        )
        self.unite_b = UniteAcademique.objects.create(
            id="uni-sql-b",
            id_etablissement=self.etab,
            code="5E-A",
            nom="5ème A",
            categorie="Secondaire",
            niveau_ou_duree="5ème",
            frais_inscription_htg=2000.0,
            frais_scolarite_htg=12000.0,
            capacite=30,
        )
        self.element = ElementPedagogique.objects.create(
            id="el-sql-1",
            id_etablissement=self.etab,
            id_unite=self.unite_a,
            code="MATH-6",
            titre="Mathématiques",
            coefficient_ou_credits=4.0,
            heures_ou_seances=30,
        )
        self.apprenant = Apprenant.objects.create(
            id="app-sql-1",
            id_etablissement=self.etab,
            matricule="SQL1-2026-001",
            prenom="Marc",
            nom="Jean",
            sexe="M",
            date_naissance=date(2012, 4, 12),
            lieu_naissance="Port-au-Prince",
            telephone="+509 3800 1122",
            adresse="Delmas 19",
            id_unite=self.unite_a,
            libelle_niveau="6ème A",
            date_inscription=date(2026, 9, 1),
            total_du_htg=10000.0,
            total_paye_htg=0.0,
            statut_paiement="EN_RETARD",
        )
        self.directeur = Utilisateur.objects.create_user(
            id="usr-sql-dir",
            courriel="dir@sql1.edu.ht",
            password="DirPassword!2026",
            nom_complet="Directeur SQL",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.directeur,
            etablissement=self.etab,
            id_role="DIRECTEUR",
        )
        self.scolarite = Utilisateur.objects.create_user(
            id="usr-sql-scol",
            courriel="scol@sql1.edu.ht",
            password="ScolPassword!2026",
            nom_complet="Agent Scolarité",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.scolarite,
            etablissement=self.etab,
            id_role="SCOLARITE",
        )
        self.compte_apprenant = Utilisateur.objects.create_user(
            id="usr-sql-app",
            courriel="marc.jean@sql1.edu.ht",
            password="AppPassword!2026",
            nom_complet="Marc Jean",
            ids_apprenants_lies=[self.apprenant.id],
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.compte_apprenant,
            etablissement=self.etab,
            id_role="APPRENANT",
        )
        self.client_api = APIClient()

    def test_surcharges_permissions_rbac_persistees_et_appliquees_en_mysql(self):
        # 1. Agent SCOLARITE sans finances:voir ne peut ni lire les paiements ni modifier le RBAC
        self.client_api.force_authenticate(user=self.scolarite)
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/paiements/").status_code,
            403,
        )
        self.assertEqual(
            self.client_api.patch(
                f"/api/etablissements/{self.etab.id}/",
                {"surcharges_permissions": {"SCOLARITE": ["finances:voir"]}},
                format="json",
            ).status_code,
            403,
        )

        # 2. Le directeur rejette toute injection SUPER_ADMIN ou plateforme:gerer
        self.client_api.force_authenticate(user=self.directeur)
        rep_super = self.client_api.patch(
            f"/api/etablissements/{self.etab.id}/",
            {"surcharges_permissions": {"SUPER_ADMIN": ["finances:voir"]}},
            format="json",
        )
        self.assertEqual(rep_super.status_code, 400)
        rep_plt = self.client_api.patch(
            f"/api/etablissements/{self.etab.id}/",
            {"surcharges_permissions": {"SCOLARITE": ["plateforme:gerer"]}},
            format="json",
        )
        self.assertEqual(rep_plt.status_code, 400)

        # 3. Le directeur accorde finances:voir à SCOLARITE -> persisté en MySQL et appliqué sur l'API
        rep_ok = self.client_api.patch(
            f"/api/etablissements/{self.etab.id}/",
            {"surcharges_permissions": {"SCOLARITE": ["tableau_de_bord:voir", "finances:voir"]}},
            format="json",
        )
        self.assertEqual(rep_ok.status_code, 200, rep_ok.data)
        self.etab.refresh_from_db()
        self.assertEqual(
            self.etab.surcharges_permissions,
            {"SCOLARITE": ["tableau_de_bord:voir", "finances:voir"]},
        )

        self.client_api.force_authenticate(user=self.scolarite)
        self.assertEqual(
            self.client_api.get(f"/api/etablissements/{self.etab.id}/paiements/").status_code,
            200,
        )

    def test_remise_lms_persiste_metadonnees_fichiers_et_pieces_remises(self):
        devoir = DevoirLms.objects.create(
            id="dev-sql-1",
            id_etablissement=self.etab,
            id_unite=self.unite_a,
            id_element=self.element,
            titre="Devoir Algèbre",
            date_limite=date.today() + timedelta(days=7),
            points_max=20.0,
            statut="OUVERT",
        )
        self.client_api.force_authenticate(user=self.compte_apprenant)
        rep = self.client_api.post(
            f"/api/etablissements/{self.etab.id}/lms-remises/",
            {
                "id": "rem-sql-1",
                "id_devoir": devoir.id,
                "id_apprenant": self.apprenant.id,
                "statut": "REMIS",
                "lien_ou_fichier": "/api/fichiers/fic-123/",
                "nom_fichier": "devoir_marc.pdf",
                "id_fichier_local": "fic-123",
                "taille_octets": 48120,
                "type_mime": "application/pdf",
                "pieces_remises": [
                    {
                        "id": "fic-123",
                        "nom": "devoir_marc.pdf",
                        "taille_octets": 48120,
                        "type_mime": "application/pdf",
                    }
                ],
                "commentaire_apprenant": "Travail déposé",
            },
            format="json",
        )
        self.assertEqual(rep.status_code, 201, rep.data)
        remise = RemiseDevoirLms.objects.get(id="rem-sql-1")
        self.assertEqual(remise.nom_fichier, "devoir_marc.pdf")
        self.assertEqual(remise.id_fichier_local, "fic-123")
        self.assertEqual(remise.taille_octets, 48120)
        self.assertEqual(remise.type_mime, "application/pdf")
        self.assertEqual(len(remise.pieces_remises), 1)

    def test_modification_inscription_recalcule_frais_et_annulation_paiement_persiste_motif(self):
        inscription = InscriptionApprenant.objects.create(
            id="ins-sql-1",
            id_etablissement=self.etab,
            id_apprenant=self.apprenant,
            numero_inscription="INS-SQL-001",
            annee_academique="2026-2027",
            libelle_periode="1er Trimestre",
            id_unite=self.unite_a,
            libelle_niveau="6ème A",
            type_inscription="NOUVELLE",
            date_inscription=date(2026, 9, 1),
            statut_inscription="VALIDEE",
            montant_brut_htg=10000.0,
            pourcentage_bourse=0.0,
            montant_net_htg=10000.0,
        )
        self.client_api.force_authenticate(user=self.directeur)

        # 1. Modification d'inscription vers unite_b (14000 brut) avec 50% de bourse -> 7000 net synchronisé sur Apprenant
        rep_patch = self.client_api.patch(
            f"/api/etablissements/{self.etab.id}/inscriptions/{inscription.id}/",
            {
                "id_unite": self.unite_b.id,
                "libelle_niveau": "5ème A",
                "pourcentage_bourse": 50,
            },
            format="json",
        )
        self.assertEqual(rep_patch.status_code, 200, rep_patch.data)
        inscription.refresh_from_db()
        self.apprenant.refresh_from_db()
        self.assertEqual(inscription.montant_brut_htg, 14000.0)
        self.assertEqual(inscription.montant_net_htg, 7000.0)
        self.assertEqual(self.apprenant.id_unite_id, self.unite_b.id)
        self.assertEqual(self.apprenant.total_du_htg, 7000.0)

        # 2. Encaissement puis annulation avec motif persisté sur libelle et recalcul apprenant
        paiement = PaiementEnregistre.objects.create(
            id="pay-sql-1",
            id_etablissement=self.etab,
            id_apprenant=self.apprenant,
            numero_recu="REC-SQL-001",
            montant_htg=3000.0,
            devise_origine="HTG",
            montant_devise_origine=3000.0,
            mode_paiement="Espèces",
            date_paiement=date(2026, 9, 5),
            libelle="Tranche 1",
            encaisse_par="Économe",
            statut="VALIDE",
        )
        self.apprenant.total_paye_htg = 3000.0
        self.apprenant.statut_paiement = "PARTIEL"
        self.apprenant.save(update_fields=["total_paye_htg", "statut_paiement"])

        rep_ann = self.client_api.post(
            f"/api/etablissements/{self.etab.id}/paiements/{paiement.id}/annuler/",
            {"motif": "Erreur de saisie caisse"},
            format="json",
        )
        self.assertEqual(rep_ann.status_code, 200, rep_ann.data)
        paiement.refresh_from_db()
        self.apprenant.refresh_from_db()
        self.assertEqual(paiement.statut, "ANNULE")
        self.assertIn("[ANNULÉ : Erreur de saisie caisse]", paiement.libelle)
        self.assertEqual(self.apprenant.total_paye_htg, 0.0)
        self.assertEqual(self.apprenant.statut_paiement, "EN_RETARD")


class TestsHistoriqueDonsPlateforme(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.donateur_a = Utilisateur.objects.create_user(
            courriel="donateur.a@exemple.org",
            password="DonateurRobuste2026!",
            nom_complet="Donateur A",
        )
        self.donateur_b = Utilisateur.objects.create_user(
            courriel="donateur.b@exemple.org",
            password="DonateurRobuste2026!",
            nom_complet="Donateur B",
        )
        self.super_admin = Utilisateur.objects.create_superuser(
            courriel="dons.admin@exemple.org",
            password="AdminRobuste2026!",
            nom_complet="Admin des dons",
            est_super_admin_plateforme=True,
            role_plateforme="SUPER_ADMIN",
        )

    @staticmethod
    def payload(reference="PAY-DON-1234", **supplement):
        return {
            "nom_donateur": "Donateur",
            "courriel_donateur": "donateur@exemple.org",
            "libelle_objet": "Soutien à la plateforme",
            "moyen_paiement": "MONCASH",
            "reference_transaction": reference,
            "montant_usd": "25.00",
            "montant_converti": "3325.00",
            "devise": "HTG",
            "taux_change_usd": "133.000000",
            **supplement,
        }

    def test_don_associe_au_compte_et_historique_isole(self):
        self.client.force_authenticate(user=self.donateur_a)
        reponse_a = self.client.post(
            "/api/dons/",
            self.payload(
                donateur=self.donateur_b.pk,
                statut="VALIDE",
                mode_test=True,
            ),
            format="json",
        )
        self.assertEqual(reponse_a.status_code, 201, reponse_a.data)
        self.assertNotIn("donateur", reponse_a.data)
        self.assertFalse(reponse_a.data["mode_test"])
        self.assertEqual(reponse_a.data["statut"], "EN_ATTENTE")
        self.assertEqual(
            DonPlateforme.objects.get(pk=reponse_a.data["id"]).donateur,
            self.donateur_a,
        )
        historique_a = self.client.get("/api/dons/mes-dons/")
        self.assertEqual(
            [don["reference_transaction"] for don in historique_a.data],
            ["PAY-DON-1234"],
        )

        self.client.force_authenticate(user=self.donateur_b)
        self.client.post(
            "/api/dons/",
            self.payload(reference="PAY-DON-5678"),
            format="json",
        )
        reponse_historique = self.client.get("/api/dons/mes-dons/")
        self.assertEqual(reponse_historique.status_code, 200)
        self.assertEqual(
            [don["reference_transaction"] for don in reponse_historique.data],
            ["PAY-DON-5678"],
        )

    def test_don_anonyme_est_enregistre_sans_compte_associe(self):
        reponse = self.client.post(
            "/api/dons/",
            self.payload(simuler_confirmation=True),
            format="json",
        )
        self.assertEqual(reponse.status_code, 201, reponse.data)
        don = DonPlateforme.objects.get(pk=reponse.data["id"])
        self.assertIsNone(don.donateur)
        self.assertTrue(don.mode_test)
        self.assertEqual(don.statut, "EN_ATTENTE")

    def test_historique_plateforme_est_protege_et_trie_du_plus_recent(self):
        ancien = DonPlateforme.objects.create(
            donateur=self.donateur_a,
            **self.payload(reference="PAY-DON-ANCIEN"),
        )
        recent = DonPlateforme.objects.create(
            donateur=self.donateur_b,
            **self.payload(reference="PAY-DON-RECENT"),
        )
        ancien.cree_le = timezone.now() - timedelta(days=1)
        ancien.save(update_fields=["cree_le"])

        self.client.force_authenticate(user=self.donateur_a)
        reponse_refusee = self.client.get("/api/plateforme/dons/historique/")
        self.assertEqual(reponse_refusee.status_code, 403)

        self.client.force_authenticate(user=self.super_admin)
        reponse = self.client.get("/api/plateforme/dons/historique/")
        self.assertEqual(reponse.status_code, 200)
        self.assertEqual(
            [don["id"] for don in reponse.data],
            [str(recent.id), str(ancien.id)],
        )


class TestsTicketsSupportTenant(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.etab = Etablissement.objects.create(
            id="etab-ticket-test",
            code="TKT1",
            nom="Établissement Ticket",
            nom_court="Ticket",
            type="PRO",
            code_pays="FR",
            nom_pays="France",
            fuseau_horaire="Europe/Paris",
            ville="Lyon",
            adresse="Lyon, France",
            telephone="+33142685500",
            courriel="admin@ticket.org",
            annee_academique="2026-2027",
            libelle_periode_courante="Session 1",
            devise_defaut="EUR",
            nom_direction="Direction",
            code_sceau="SCEAU-TICKET",
            offre_saas="Gratuit",
            statut_abonnement_saas="GRATUIT",
        )
        self.utilisateur_a = self._creer_utilisateur_affilie(
            "ticket.a@exemple.org", "ENSEIGNANT"
        )
        self.utilisateur_b = self._creer_utilisateur_affilie(
            "ticket.b@exemple.org", "ENSEIGNANT"
        )
        self.directeur = self._creer_utilisateur_affilie(
            "ticket.directeur@exemple.org", "DIRECTEUR"
        )
        self.super_admin = Utilisateur.objects.create_superuser(
            courriel="ticket.super@exemple.org",
            password="AdminTicketRobuste2026!",
            nom_complet="Support Plateforme",
        )

    def _creer_utilisateur_affilie(self, courriel, role):
        utilisateur = Utilisateur.objects.create_user(
            courriel=courriel,
            password="TicketRobuste2026!",
            nom_complet=courriel,
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur,
            etablissement=self.etab,
            id_role=role,
        )
        return utilisateur

    @staticmethod
    def _payload(**supplement):
        return {
            "sujet": "Aide de connexion",
            "categorie": "ACCES",
            "priorite": "NORMALE",
            "message_initial": "Je ne peux pas accéder à mon compte.",
            **supplement,
        }

    def test_tout_utilisateur_affilie_peut_envoyer_et_suivre_ses_tickets(self):
        url = f"/api/etablissements/{self.etab.pk}/tickets-support/"
        self.client.force_authenticate(user=self.utilisateur_a)
        creation_a = self.client.post(url, self._payload(), format="json")
        self.assertEqual(creation_a.status_code, 201, creation_a.data)
        self.assertEqual(creation_a.data["cree_par"], self.utilisateur_a.pk)

        self.client.force_authenticate(user=self.utilisateur_b)
        historique_b = self.client.get(url)
        self.assertEqual(historique_b.status_code, 200)
        self.assertEqual(historique_b.data, [])

        creation_b = self.client.post(
            url,
            self._payload(sujet="Erreur technique"),
            format="json",
        )
        self.assertEqual(creation_b.status_code, 201, creation_b.data)

        self.client.force_authenticate(user=self.utilisateur_a)
        historique_a = self.client.get(url)
        self.assertEqual(historique_a.status_code, 200)
        self.assertEqual([ticket["id"] for ticket in historique_a.data], [creation_a.data["id"]])

        self.client.force_authenticate(user=self.directeur)
        tickets_etablissement = self.client.get(url)
        self.assertEqual(tickets_etablissement.status_code, 200)
        self.assertEqual(len(tickets_etablissement.data), 2)

        self.client.force_authenticate(user=self.super_admin)
        tickets_plateforme = self.client.get("/api/plateforme/tickets/")
        self.assertEqual(tickets_plateforme.status_code, 200)
        ids_tickets_plateforme = {
            ticket["id"] for ticket in tickets_plateforme.data["results"]
        }
        self.assertIn(creation_a.data["id"], ids_tickets_plateforme)
        self.assertIn(creation_b.data["id"], ids_tickets_plateforme)
        self.assertEqual(
            TicketSupportPlateforme.objects.filter(id_etablissement=self.etab).count(),
            2,
        )

    def test_ticket_refuse_les_categorie_et_priorite_non_reconnues(self):
        url = f"/api/etablissements/{self.etab.pk}/tickets-support/"
        self.client.force_authenticate(user=self.utilisateur_a)

        reponse = self.client.post(
            url,
            self._payload(categorie="ACCOMPAGNEMENT"),
            format="json",
        )

        self.assertEqual(reponse.status_code, 400)
        self.assertIn("categorie", reponse.data)

    def test_utilisateur_non_affilie_ne_peut_pas_acceder_aux_tickets(self):
        utilisateur_externe = Utilisateur.objects.create_user(
            courriel="externe@exemple.org",
            password="TicketRobuste2026!",
            nom_complet="Utilisateur externe",
        )
        self.client.force_authenticate(user=utilisateur_externe)

        reponse = self.client.post(
            f"/api/etablissements/{self.etab.pk}/tickets-support/",
            self._payload(),
            format="json",
        )

        self.assertEqual(reponse.status_code, 404)

