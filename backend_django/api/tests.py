"""Tests automatisés de validation ISO, RBAC multi-tenant, paie et en-tête COOP."""
from django.test import TestCase
from rest_framework.test import APIClient

from api.validators import (
    calculer_bulletin_paie,
    valider_code_devise_iso,
    valider_code_pays_iso,
    valider_fuseau_iana,
    valider_telephone_pays,
)
from comptes.models import AffiliationEtablissement, Utilisateur
from etablissements.models import Etablissement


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


class TestsSecuriteEtIsolationApi(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.super_admin = Utilisateur.objects.create_superuser(
            courriel="super@exemple.org",
            password="MotDePasseTresRobuste2026!",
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
        )
        self.apprenant = Utilisateur.objects.create_user(
            courriel="eleve@testmonde.org",
            password="MotDePasseTresRobuste2026!",
            nom_complet="Élève Test",
        )
        AffiliationEtablissement.objects.create(
            utilisateur=self.apprenant,
            etablissement=self.etab,
            id_role="APPRENANT",
            fonction_locale="Stagiaire",
        )

    def test_entete_coop_popups_google_et_sante(self):
        resp = self.client.get("/api/sante/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("Cross-Origin-Opener-Policy"), "same-origin-allow-popups")

    def test_apprenant_refuse_sur_plateforme_et_finances(self):
        self.client.force_authenticate(user=self.apprenant)
        self.assertEqual(self.client.get("/api/plateforme/etablissements/").status_code, 403)
        self.assertEqual(
            self.client.get(f"/api/etablissements/{self.etab.id}/paiements/").status_code,
            403,
        )

    def test_super_admin_ne_voit_que_ses_affiliations_dans_mes_etablissements(self):
        self.client.force_authenticate(user=self.super_admin)
        resp_affilies = self.client.get("/api/etablissements/")
        self.assertEqual(resp_affilies.status_code, 200)
        self.assertEqual(len(resp_affilies.data["results"]), 0)

        resp_plateforme = self.client.get("/api/plateforme/etablissements/")
        self.assertEqual(resp_plateforme.status_code, 200)
        self.assertEqual(len(resp_plateforme.data["results"]), 1)
