"""Vues API multi-tenant établissements, facturation SaaS, gouvernance, support exceptionnel et observabilité."""
import base64
import csv
import hashlib
import hmac
import io
import json
import logging
import os
import secrets
import shutil
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import connection, transaction
from django.http import HttpResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import MethodNotAllowed, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken

from api.permissions import (
    EstSuperAdminPlateforme,
    a_permission_plateforme,
    utilisateur_a_permission_etablissement,
)
from api.validators import valider_courriel
from comptes.models import AffiliationEtablissement, TentativeConnexion, Utilisateur
from comptes.serializers import (
    ModificationUtilisateurPlateformeSerializer,
    UtilisateurPlateformeSerializer,
    UtilisateurSerializer,
)
from comptes.views import _attacher_cookies_jwt
from etablissements.models import (
    AnnonceGlobalePlateforme,
    AutoriteTutelleConfig,
    CodePromoSaas,
    CompteBancaire,
    ConfigurationPlateforme,
    DonPlateforme,
    Etablissement,
    EvenementFunnelCreation,
    FactureSaas,
    JournalAuditPlateforme,
    ModeleConfigurationType,
    OrganisationReseau,
    PaiementSaas,
    SauvegardeTenantLog,
    SessionSupportExceptionnel,
    TicketSupportPlateforme,
    TypeEtablissementConfig,
    tarifs_forfaits_saas_defaut,
)
from etablissements.paiements_saas import (
    calculer_montant_paiement_saas,
    resoudre_moyen_paiement_saas,
)
from etablissements.serializers import (
    AnnonceGlobalePlateformeSerializer,
    AutoriteTutelleConfigSerializer,
    CodePromoSaasSerializer,
    CompteBancaireSerializer,
    ConfigurationPlateformeSerializer,
    DonPlateformeSerializer,
    EtablissementParametresTenantSerializer,
    EtablissementPlateformeSerializer,
    EtablissementSerializer,
    EvenementFunnelCreationSerializer,
    FactureSaasSerializer,
    JournalAuditPlateformeSerializer,
    ModeleConfigurationTypeSerializer,
    OrganisationReseauSerializer,
    PaiementSaasSerializer,
    SauvegardeTenantLogSerializer,
    SessionSupportExceptionnelSerializer,
    TicketSupportPlateformeSerializer,
    TypeEtablissementConfigSerializer,
)
from pedagogie.models import ElementPedagogique, EvenementCalendrierAcademique
from scolarite.models import UniteAcademique
from securite.services import enregistrer_audit

logger = logging.getLogger(__name__)


def _obtenir_duree_essai_jours(config: ConfigurationPlateforme | None = None) -> int:
    if config is None:
        config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    try:
        duree = int((config.parametres_systeme or {}).get("duree_essai_jours", 14))
    except (TypeError, ValueError):
        duree = 14
    return max(1, min(90, duree))


def _obtenir_cle_idempotence(request, obligatoire: bool = False) -> str | None:
    cle = request.headers.get("Idempotency-Key", "")
    if not cle and not obligatoire:
        return None
    if not 1 <= len(cle) <= 128 or any(ord(caractere) < 33 or ord(caractere) > 126 for caractere in cle):
        raise ValidationError(
            {"detail": "Un en-tête Idempotency-Key valide est requis pour cette opération."}
        )
    return cle


class ThrottleCreationEtab(AnonRateThrottle):
    scope = "tenant_create"


def _valider_url_retour(url_candidate: str | None, repli: str) -> str:
    url = str(url_candidate or "").strip()
    if not url:
        return repli
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme in {"https", "http"} and parsed.netloc:
        if parsed.scheme == "http" and parsed.hostname not in {"localhost", "127.0.0.1"}:
            return repli
        return url
    return repli


def _verifier_signature_stripe(payload_brut: bytes, en_tete_signature: str, secret: str) -> bool:
    if not payload_brut or not en_tete_signature or not secret:
        return False
    elements: dict[str, list[str]] = {}
    for partie in en_tete_signature.split(","):
        if "=" not in partie:
            continue
        cle, val = partie.split("=", 1)
        elements.setdefault(cle.strip(), []).append(val.strip())
    timestamps = elements.get("t") or []
    signatures = elements.get("v1") or []
    if not timestamps or not signatures:
        return False
    try:
        ts_int = int(timestamps[0])
    except ValueError:
        return False
    if abs(int(time.time()) - ts_int) > 300:
        return False
    message = f"{timestamps[0]}.".encode("utf-8") + payload_brut
    attendu = hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(attendu, sig) for sig in signatures)


def _obtenir_jeton_paypal(client_id: str, client_secret: str, base_url: str) -> str:
    auth = base64.b64encode(f"{client_id}:{client_secret}".encode("utf-8")).decode("ascii")
    req = urllib.request.Request(
        f"{base_url}/v1/oauth2/token",
        data=urllib.parse.urlencode({"grant_type": "client_credentials"}).encode("utf-8"),
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        token = str(data.get("access_token") or "")
        if not token:
            raise ValueError("Jeton OAuth PayPal manquant.")
        return token


@transaction.atomic
def _activer_abonnement_apres_paiement_valide(paiement: PaiementSaas, reference_externe: str = "") -> Etablissement:
    etab = paiement.id_etablissement
    maintenant = timezone.now()
    if paiement.statut != "VALIDE":
        paiement.statut = "VALIDE"
        paiement.traite_le = maintenant
        if reference_externe:
            paiement.reference_paiement = reference_externe[:120]
        paiement.save(update_fields=["statut", "traite_le", "reference_paiement"])

    date_debut = timezone.localdate()
    base_expiration = (
        max(date_debut, etab.date_expiration_abonnement)
        if etab.date_expiration_abonnement
        else date_debut
    )
    nouvelle_expiration = base_expiration + timedelta(days=30)

    etab.offre_saas = paiement.offre_saas
    etab.statut_abonnement_saas = "PAYE"
    etab.date_fin_essai_saas = None
    etab.date_expiration_abonnement = nouvelle_expiration
    etab.reference_paiement_saas = paiement.reference_paiement[:120]
    etab.moyen_paiement_saas = paiement.moyen_paiement_saas
    etab.devise_paiement_saas = paiement.devise
    etab.taux_change_paiement_saas = paiement.taux_change_usd
    etab.montant_paiement_saas = paiement.montant_devise_paiement
    etab.date_paiement_saas = maintenant
    etab.save()

    if not FactureSaas.objects.filter(id_paiement=paiement).exists():
        FactureSaas.objects.create(
            id=f"fac-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
            numero_facture=f"FAC-{date_debut.strftime('%Y%m%d')}-{secrets.token_hex(3).upper()}",
            id_etablissement=etab,
            id_paiement=paiement,
            offre_saas=paiement.offre_saas,
            periode_debut=date_debut,
            periode_fin=nouvelle_expiration,
            montant_usd=paiement.montant_usd_net,
            devise=paiement.devise,
            montant_devise=paiement.montant_devise_paiement,
            statut="PAYEE",
        )
    return etab


def _ip_client(request) -> str | None:
    transmis = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if transmis:
        return transmis.split(",")[0].strip()[:45] or None
    ip = str(request.META.get("REMOTE_ADDR") or "").strip()
    return ip[:45] if ip else None


def _journaliser_plateforme(
    request,
    action_libelle: str,
    cible_type: str,
    cible_id: str,
    motif: str = "",
    details: dict | None = None,
) -> JournalAuditPlateforme:
    utilisateur = request.user if request and request.user and request.user.is_authenticated else None
    return JournalAuditPlateforme.objects.create(
        id=f"audp-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
        acteur=utilisateur,
        acteur_courriel=getattr(utilisateur, "courriel", "systeme@klasik-erp.org"),
        role_plateforme=getattr(utilisateur, "role_plateforme", "") or "SUPER_ADMIN",
        action=action_libelle[:200],
        cible_type=cible_type[:64],
        cible_id=str(cible_id)[:80],
        motif=motif,
        details=details or {},
        adresse_ip=_ip_client(request) if request else None,
    )


def _exiger_motif(data, cle: str = "motif") -> str:
    motif = str(data.get(cle) or data.get("motif_statut") or "").strip()
    if len(motif) < 3:
        raise ValidationError({cle: "Un motif administratif explicite (min. 3 caractères) est obligatoire."})
    return motif


def _assurer_types_et_tutelles_defaut() -> None:
    if not TypeEtablissementConfig.objects.exists():
        defaults = [
            {
                "id": "type-pro",
                "code": "PRO",
                "libelle": "École Professionnelle / Centre de Formation",
                "categorie_systeme": "PRO",
                "description": "Filières techniques, métiers, stages et certifications.",
                "icone": "Wrench",
                "couleur": "amber",
                "ordre": 1,
                "est_systeme": True,
            },
            {
                "id": "type-scolaire",
                "code": "SCOLAIRE",
                "libelle": "Établissement Scolaire",
                "categorie_systeme": "SCOLAIRE",
                "description": "Préscolaire, primaire, collège, lycée, bulletins et absences.",
                "icone": "GraduationCap",
                "couleur": "blue",
                "ordre": 2,
                "est_systeme": True,
            },
            {
                "id": "type-universite",
                "code": "UNIVERSITE",
                "libelle": "Université / Institut Supérieur",
                "categorie_systeme": "UNIVERSITE",
                "description": "Système LMD, crédits ECTS, UE, jurys et mémoires.",
                "icone": "Landmark",
                "couleur": "violet",
                "ordre": 3,
                "est_systeme": True,
            },
        ]
        for item in defaults:
            TypeEtablissementConfig.objects.get_or_create(code=item["code"], defaults=item)


def _appliquer_code_promo_et_calculer(
    prix_usd_brut: float,
    code_promo_brut: str | None,
    offre: str,
    incrementer: bool = False,
) -> tuple[float, float, float, str]:
    code = str(code_promo_brut or "").strip().upper()
    if not code:
        return prix_usd_brut, 0.0, prix_usd_brut, ""
    promo = CodePromoSaas.objects.filter(code__iexact=code, est_actif=True).first()
    if not promo:
        raise ValidationError({"code_promo": f"Code promotionnel '{code}' introuvable ou inactif."})
    if promo.expire_le and promo.expire_le < timezone.localdate():
        raise ValidationError({"code_promo": f"Le code promotionnel '{code}' est expiré."})
    if promo.utilisations_max is not None and promo.utilisations_actuelles >= promo.utilisations_max:
        raise ValidationError({"code_promo": f"Le code promotionnel '{code}' a atteint son quota d'utilisation."})
    if promo.offres_applicables and offre not in promo.offres_applicables:
        raise ValidationError({"code_promo": f"Le code '{code}' ne s'applique pas à l'offre {offre}."})

    if promo.type_reduction == "POURCENTAGE":
        reduction = round(prix_usd_brut * (min(100.0, max(0.0, promo.valeur)) / 100.0), 2)
    else:
        reduction = round(min(prix_usd_brut, max(0.0, promo.valeur)), 2)
    net = round(max(0.0, prix_usd_brut - reduction), 2)
    if incrementer:
        promo.utilisations_actuelles += 1
        promo.save(update_fields=["utilisations_actuelles"])
    return prix_usd_brut, reduction, net, promo.code


def _enregistrer_paiement_saas_et_facture(
    *,
    etab: Etablissement,
    offre: str,
    code_moyen: str,
    reference: str,
    utilisateur,
    simuler_confirmation: bool,
    code_promo: str | None = None,
    idempotency_key: str | None = None,
) -> tuple[PaiementSaas, FactureSaas | None, dict]:
    ref_propre = reference[:120]
    paiement_existant = None
    if idempotency_key:
        paiement_existant = PaiementSaas.objects.select_for_update().filter(
            idempotency_key=idempotency_key
        ).first()
        if paiement_existant and (
            paiement_existant.id_etablissement_id != etab.id
            or paiement_existant.offre_saas != offre
            or paiement_existant.moyen_paiement_saas != code_moyen
            or paiement_existant.reference_paiement.casefold() != ref_propre.casefold()
        ):
            raise ValidationError(
                {"detail": "Cette clé d’idempotence a déjà été utilisée pour un autre paiement."}
            )

    if paiement_existant is None:
        paiement_existant = PaiementSaas.objects.select_for_update().filter(
            reference_paiement__iexact=ref_propre
        ).first()
        if paiement_existant and (
            paiement_existant.id_etablissement_id != etab.id
            or paiement_existant.offre_saas != offre
            or paiement_existant.moyen_paiement_saas != code_moyen
        ):
            raise ValidationError(
                {"reference_paiement_saas": "Cette référence a déjà été utilisée pour un autre paiement."}
            )

    if paiement_existant:
        calcul_existant = calculer_montant_paiement_saas(
            paiement_existant.montant_usd_net,
            paiement_existant.moyen_paiement_saas,
        )
        return (
            paiement_existant,
            FactureSaas.objects.filter(id_paiement=paiement_existant).first(),
            calcul_existant,
        )

    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
    prix_brut = float(
        (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
    )
    prix_brut, reduction, prix_net, code_valide = _appliquer_code_promo_et_calculer(
        prix_brut, code_promo, offre, incrementer=True
    )
    calcul = calculer_montant_paiement_saas(prix_net, code_moyen)

    statut_paiement = "VALIDE" if simuler_confirmation else "EN_ATTENTE"
    maintenant = timezone.now()

    paiement = PaiementSaas.objects.create(
        id=f"ps-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
        id_etablissement=etab,
        idempotency_key=idempotency_key,
        offre_saas=offre,
        moyen_paiement_saas=calcul["moyen_paiement_saas"],
        reference_paiement=ref_propre,
        devise=calcul["devise_paiement_saas"],
        taux_change_usd=calcul["taux_change_paiement_saas"],
        montant_usd_brut=prix_brut,
        reduction_usd=reduction,
        montant_usd_net=prix_net,
        montant_devise_paiement=calcul["montant_paiement_saas"],
        code_promo=code_valide,
        statut=statut_paiement,
        reference_doublon_detectee=False,
        cree_par=utilisateur if getattr(utilisateur, "is_authenticated", False) else None,
        valide_par=utilisateur if simuler_confirmation and getattr(utilisateur, "is_authenticated", False) else None,
        traite_le=maintenant if simuler_confirmation else None,
    )

    facture = None
    if simuler_confirmation:
        debut = timezone.localdate()
        fin = debut + timedelta(days=30)
        facture = FactureSaas.objects.create(
            id=f"fac-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            numero_facture=f"FAC-{debut.strftime('%Y%m')}-{secrets.token_hex(3).upper()}",
            id_etablissement=etab,
            id_paiement=paiement,
            offre_saas=offre,
            periode_debut=debut,
            periode_fin=fin,
            montant_usd=prix_net,
            devise=calcul["devise_paiement_saas"],
            montant_devise=calcul["montant_paiement_saas"],
            statut="PAYEE",
        )
        etab.date_expiration_abonnement = fin

    return paiement, facture, calcul


@api_view(["GET", "PATCH"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def configuration_plateforme_vue(request):
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    if request.method == "GET":
        donnees = ConfigurationPlateformeSerializer(config).data
        donnees["google_client_id"] = settings.GOOGLE_CLIENT_ID
        return Response(donnees)

    if not a_permission_plateforme(request.user, "plateforme:marque:gerer") and not a_permission_plateforme(
        request.user, "plateforme:config:gerer"
    ):
        raise PermissionDenied("Seul un administrateur plateforme habilité peut modifier cette configuration.")

    serializer = ConfigurationPlateformeSerializer(config, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    _journaliser_plateforme(
        request,
        "Mise à jour configuration plateforme / marque blanche",
        "ConfigurationPlateforme",
        "1",
        motif=str(request.data.get("motif") or "Mise à jour console"),
    )
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([AllowAny])
def catalogue_configuration_publique_vue(_request):
    """Catalogue public pour l'assistant de déploiement (types extensibles, tutelles, modèles, annonces actives)."""
    _assurer_types_et_tutelles_defaut()
    maintenant = timezone.now()
    annonces = AnnonceGlobalePlateforme.objects.filter(est_active=True).filter(
        date_fin__isnull=True
    ) | AnnonceGlobalePlateforme.objects.filter(est_active=True, date_fin__gt=maintenant)
    return Response(
        {
            "types_etablissements": TypeEtablissementConfigSerializer(
                TypeEtablissementConfig.objects.filter(est_actif=True), many=True
            ).data,
            "autorites_tutelle": AutoriteTutelleConfigSerializer(
                AutoriteTutelleConfig.objects.filter(est_actif=True), many=True
            ).data,
            "modeles_configuration": ModeleConfigurationTypeSerializer(
                ModeleConfigurationType.objects.filter(est_actif=True), many=True
            ).data,
            "annonces_actives": AnnonceGlobalePlateformeSerializer(annonces.distinct(), many=True).data,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def valider_code_promo_vue(request):
    code = str(request.data.get("code") or "").strip().upper()
    offre = str(request.data.get("offre_saas") or "Essentiel").strip()
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
    prix_brut = float(
        (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
    )
    brut, reduction, net, code_norm = _appliquer_code_promo_et_calculer(prix_brut, code, offre, incrementer=False)
    return Response(
        {
            "valide": True,
            "code": code_norm,
            "montant_usd_brut": brut,
            "reduction_usd": reduction,
            "montant_usd_net": net,
        }
    )


def _enregistrer_audit_plateforme(utilisateur_acteur: Utilisateur, utilisateur_cible: Utilisateur, action_libelle: str) -> None:
    premiere_aff = AffiliationEtablissement.objects.filter(utilisateur=utilisateur_cible).first()
    etab_id = (
        premiere_aff.etablissement_id
        if premiere_aff
        else Etablissement.objects.values_list("id", flat=True).first()
    )
    if etab_id:
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=utilisateur_acteur,
            role="SUPER_ADMIN",
            action=action_libelle,
            cible=utilisateur_cible.courriel,
            categorie="AUTH",
        )


class PlateformeUtilisateursViewSet(viewsets.ModelViewSet):
    """Gestion globale des comptes utilisateurs réservée au personnel plateforme."""

    serializer_class = UtilisateurPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_queryset(self):
        return Utilisateur.objects.prefetch_related("affiliations").order_by("nom_complet", "courriel")

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
            raise PermissionDenied("Permission plateforme:utilisateurs:gerer requise.")
        cible: Utilisateur = self.get_object()
        serializer = ModificationUtilisateurPlateformeSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        champs_maj: list[str] = []
        if "nom_complet" in d and d["nom_complet"].strip():
            nom = d["nom_complet"].strip()
            cible.nom_complet = nom
            initiales = "".join(part[0].upper() for part in nom.split()[:2]) or cible.initiales_avatar
            cible.initiales_avatar = initiales
            champs_maj.extend(["nom_complet", "initiales_avatar"])
        if "telephone" in d:
            cible.telephone = d["telephone"].strip()
            champs_maj.append("telephone")
        if "poste" in d:
            cible.poste = d["poste"].strip()
            champs_maj.append("poste")
        if "langue_preferee" in d:
            cible.langue_preferee = d["langue_preferee"]
            champs_maj.append("langue_preferee")
        if "double_facteur_actif" in d:
            cible.double_facteur_actif = bool(d["double_facteur_actif"])
            champs_maj.append("double_facteur_actif")
        if "role_plateforme" in d:
            role_p = d["role_plateforme"]
            cible.role_plateforme = role_p
            cible.est_super_admin_plateforme = bool(role_p)
            cible.is_staff = role_p == "SUPER_ADMIN"
            cible.is_superuser = role_p == "SUPER_ADMIN"
            champs_maj.extend(["role_plateforme", "est_super_admin_plateforme", "is_staff", "is_superuser"])

        if champs_maj:
            cible.save(update_fields=list(dict.fromkeys(champs_maj)))
            _enregistrer_audit_plateforme(request.user, cible, "Mise à jour utilisateur global (Console SaaS)")
            _journaliser_plateforme(request, "Mise à jour utilisateur", "Utilisateur", cible.id, motif="Console SaaS")
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="basculer-actif")
    def basculer_actif(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
            raise PermissionDenied("Permission plateforme:utilisateurs:gerer requise.")
        cible: Utilisateur = self.get_object()
        if cible.id == request.user.id:
            raise PermissionDenied("Vous ne pouvez pas suspendre votre propre compte actif.")
        if cible.est_super_admin_plateforme:
            raise PermissionDenied("Le compte Super-admin plateforme ne peut pas être suspendu.")
        cible.est_actif = not cible.est_actif
        cible.save(update_fields=["est_actif", "is_active"])
        _enregistrer_audit_plateforme(
            request.user,
            cible,
            "Réactivation compte global (Console SaaS)" if cible.est_actif else "Suspension compte global (Console SaaS)",
        )
        _journaliser_plateforme(
            request,
            "Bascule statut utilisateur",
            "Utilisateur",
            cible.id,
            motif=str(request.data.get("motif") or ("Réactivation" if cible.est_actif else "Suspension")),
        )
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="basculer-2fa")
    def basculer_2fa(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
            raise PermissionDenied("Permission plateforme:utilisateurs:gerer requise.")
        cible: Utilisateur = self.get_object()
        cible.double_facteur_actif = not cible.double_facteur_actif
        cible.save(update_fields=["double_facteur_actif"])
        _enregistrer_audit_plateforme(
            request.user,
            cible,
            "Activation 2FA globale" if cible.double_facteur_actif else "Désactivation 2FA globale",
        )
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="reinitialiser-mot-de-passe")
    def reinitialiser_mot_de_passe(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
            raise PermissionDenied("Permission plateforme:utilisateurs:gerer requise.")
        cible: Utilisateur = self.get_object()
        nouveau = str(request.data.get("nouveau_mot_de_passe") or "").strip()
        if not nouveau:
            raise ValidationError({"nouveau_mot_de_passe": "Un mot de passe temporaire valide est requis."})
        try:
            validate_password(nouveau, user=cible)
        except DjangoValidationError as exc:
            raise ValidationError({"nouveau_mot_de_passe": list(exc.messages)}) from exc

        doit_changer = bool(request.data.get("doit_changer_mot_de_passe", True))
        cible.set_password(nouveau)
        cible.doit_changer_mot_de_passe = doit_changer
        cible.mot_de_passe_mis_a_jour_le = timezone.now()
        cible.tentatives_connexion_echouees = 0
        cible.verrouille_jusqua = None
        cible.save(
            update_fields=[
                "password",
                "doit_changer_mot_de_passe",
                "mot_de_passe_mis_a_jour_le",
                "tentatives_connexion_echouees",
                "verrouille_jusqua",
            ]
        )
        _enregistrer_audit_plateforme(request.user, cible, "Réinitialisation mot de passe global (Console SaaS)")
        _journaliser_plateforme(request, "Réinitialisation mot de passe", "Utilisateur", cible.id)
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="debloquer")
    def debloquer(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
            raise PermissionDenied("Permission plateforme:utilisateurs:gerer requise.")
        cible: Utilisateur = self.get_object()
        cible.tentatives_connexion_echouees = 0
        cible.verrouille_jusqua = None
        cible.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])
        _enregistrer_audit_plateforme(request.user, cible, "Déblocage compte global (Console SaaS)")
        return Response(UtilisateurPlateformeSerializer(cible).data)


class EtablissementsAffiliesViewSet(viewsets.ModelViewSet):
    """Expose uniquement les établissements réellement affiliés à l'utilisateur connecté."""

    serializer_class = EtablissementParametresTenantSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        return Etablissement.objects.filter(
            affiliations_utilisateurs__utilisateur=self.request.user,
            est_supprime=False,
        ).distinct()

    def create(self, request, *args, **kwargs):
        raise MethodNotAllowed(request.method)

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        cles_donnees = set(request.data.keys()) if isinstance(request.data, dict) else set()
        modifie_rbac = "surcharges_permissions" in cles_donnees
        modifie_autres_champs = bool(cles_donnees - {"surcharges_permissions"}) or not cles_donnees
        if modifie_rbac and not utilisateur_a_permission_etablissement(request.user, etab.id, "roles:gerer"):
            raise PermissionDenied("Permission roles:gerer requise pour modifier la matrice RBAC.")
        if modifie_autres_champs and not utilisateur_a_permission_etablissement(
            request.user, etab.id, "parametres:gerer"
        ):
            raise PermissionDenied("Permission parametres:gerer requise.")
        if etab.statut == "SUSPENDU":
            raise PermissionDenied("Cet établissement est actuellement suspendu.")

        serializer = self.get_serializer(etab, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        extra_updates: dict = {"derniere_activite_le": timezone.now()}
        nouvelle_offre = serializer.validated_data.get("offre_saas")
        ref_paiement = serializer.validated_data.get("reference_paiement_saas")
        offre_cible = nouvelle_offre or etab.offre_saas
        statut_demande = serializer.validated_data.get("statut_abonnement_saas")
        if offre_cible != "Gratuit" and statut_demande == "ESSAI_14J":
            raise ValidationError(
                {"statut_abonnement_saas": "L'essai gratuit est réservé au forfait Gratuit."}
            )
        if nouvelle_offre == "Gratuit":
            extra_updates["statut_abonnement_saas"] = "GRATUIT"
            extra_updates["date_fin_essai_saas"] = None
        elif nouvelle_offre and nouvelle_offre != etab.offre_saas:
            extra_updates["statut_abonnement_saas"] = "EN_ATTENTE_PAIEMENT"
            extra_updates["date_fin_essai_saas"] = None

        if ref_paiement and str(ref_paiement).strip():
            extra_updates["statut_abonnement_saas"] = "EN_ATTENTE_PAIEMENT"
            code_moyen = serializer.validated_data.get("moyen_paiement_saas") or etab.moyen_paiement_saas
            moyen = resoudre_moyen_paiement_saas(code_moyen)
            if moyen:
                offre_cible = nouvelle_offre or etab.offre_saas
                paiement, _, calcul = _enregistrer_paiement_saas_et_facture(
                    etab=etab,
                    offre=offre_cible,
                    code_moyen=moyen["id"],
                    reference=str(ref_paiement).strip(),
                    utilisateur=request.user,
                    simuler_confirmation=False,
                    code_promo=request.data.get("code_promo"),
                )
                extra_updates.update(calcul)
                extra_updates["date_paiement_saas"] = timezone.now()

        serializer.save(**extra_updates)

        if "comptes_bancaires" in request.data:
            comptes_entree = request.data.get("comptes_bancaires")
            if not isinstance(comptes_entree, list):
                raise ValidationError({"comptes_bancaires": "Liste de comptes bancaires invalide."})
            ids_conserves: list[str] = []
            for idx, item in enumerate(comptes_entree):
                cb_ser = CompteBancaireSerializer(data=item)
                cb_ser.is_valid(raise_exception=True)
                d_cb = cb_ser.validated_data
                cb_id = str(d_cb.get("id") or f"cb-{etab.id}-{idx}-{secrets.token_hex(2)}")
                CompteBancaire.objects.update_or_create(
                    id=cb_id,
                    defaults={
                        "id_etablissement": etab,
                        "nom_banque": d_cb["nom_banque"],
                        "numero_compte": d_cb["numero_compte"],
                        "devise": d_cb["devise"],
                        "titulaire": d_cb["titulaire"],
                        "par_defaut": bool(d_cb.get("par_defaut", False)),
                        "actif": bool(d_cb.get("actif", True)),
                    },
                )
                ids_conserves.append(cb_id)
            CompteBancaire.objects.filter(id_etablissement=etab).exclude(id__in=ids_conserves).delete()

        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action="Mise à jour paramètres établissement",
            cible=etab.nom_court,
            categorie="CONFIG",
        )
        return Response(EtablissementSerializer(etab).data)

    @action(detail=True, methods=["post"], url_path="confirmer-paiement-saas")
    @transaction.atomic
    def confirmer_paiement_saas(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        etab = Etablissement.objects.select_for_update().get(pk=etab.pk)
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")
        est_super = bool(getattr(request.user, "est_super_admin_plateforme", False))
        if etab.statut == "SUSPENDU" and not est_super:
            raise PermissionDenied("Cet établissement est actuellement suspendu.")

        offre = str(request.data.get("offre_saas") or etab.offre_saas).strip()
        if offre not in {"Essentiel", "Croissance", "Institutionnel"}:
            raise ValidationError(
                {"offre_saas": "Sélectionnez un forfait payant valide (Essentiel, Croissance ou Institutionnel)."}
            )

        code_moyen = str(request.data.get("moyen_paiement_saas") or "").strip()
        moyen = resoudre_moyen_paiement_saas(code_moyen)
        if not moyen:
            raise ValidationError({"moyen_paiement_saas": "Moyen de paiement SaaS invalide."})

        reference = str(request.data.get("reference_paiement_saas") or "").strip()
        if len(reference) < 4:
            raise ValidationError(
                {"reference_paiement_saas": "Une référence de transaction valide (min. 4 caractères) est requise."}
            )

        simuler_confirmation = bool(request.data.get("simuler_confirmation", False))
        if simuler_confirmation and not (settings.DEBUG or est_super):
            raise PermissionDenied(
                "La confirmation simulée est réservée à l'environnement de développement ou de test."
            )

        paiement, _, calcul = _enregistrer_paiement_saas_et_facture(
            etab=etab,
            offre=offre,
            code_moyen=moyen["id"],
            reference=reference,
            utilisateur=request.user,
            simuler_confirmation=simuler_confirmation,
            code_promo=request.data.get("code_promo"),
            idempotency_key=_obtenir_cle_idempotence(request, obligatoire=True),
        )

        etab.offre_saas = offre
        etab.reference_paiement_saas = reference[:120]
        etab.moyen_paiement_saas = calcul["moyen_paiement_saas"]
        etab.devise_paiement_saas = calcul["devise_paiement_saas"]
        etab.taux_change_paiement_saas = calcul["taux_change_paiement_saas"]
        etab.montant_paiement_saas = calcul["montant_paiement_saas"]
        etab.coordonnees_paiement_saas = calcul["coordonnees_paiement_saas"]
        etab.date_paiement_saas = timezone.now()
        etab.date_fin_essai_saas = None
        etab.statut_abonnement_saas = (
            "PAYE" if paiement.statut == "VALIDE" else "EN_ATTENTE_PAIEMENT"
        )
        etab.save()

        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action=f"Confirmation paiement SaaS ({moyen['nom']} · {etab.statut_abonnement_saas})",
            cible=f"{etab.nom_court} · {etab.reference_paiement_saas}",
            categorie="FINANCE",
        )
        return Response(EtablissementSerializer(etab).data)

    @action(detail=True, methods=["post"], url_path="creer-session-paiement-en-ligne")
    @transaction.atomic
    def creer_session_paiement_en_ligne(self, request, *args, **kwargs):
        """Crée une session Stripe Checkout ou une commande PayPal Checkout côté serveur (montant calculé en base)."""
        etab: Etablissement = self.get_object()
        etab = Etablissement.objects.select_for_update().get(pk=etab.pk)
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")

        offre = str(request.data.get("offre_saas") or etab.offre_saas).strip()
        if offre not in {"Essentiel", "Croissance", "Institutionnel"}:
            raise ValidationError(
                {"offre_saas": "Sélectionnez un forfait payant valide (Essentiel, Croissance ou Institutionnel)."}
            )
        code_moyen = str(request.data.get("moyen_paiement_saas") or "").strip().upper()
        if code_moyen not in {"CARTE_BANCAIRE", "PAYPAL"}:
            raise ValidationError(
                {"moyen_paiement_saas": "Ce point d'accès accepte uniquement CARTE_BANCAIRE (Stripe) ou PAYPAL."}
            )
        idempotency_key = _obtenir_cle_idempotence(request, obligatoire=True)

        config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
        prix_brut = float(
            (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
        )
        prix_brut, reduction, prix_net, code_promo_valide = _appliquer_code_promo_et_calculer(
            prix_brut, request.data.get("code_promo"), offre, incrementer=False
        )
        if prix_net <= 0:
            raise ValidationError({"detail": "Le montant net doit être strictement positif."})

        paiement = PaiementSaas.objects.select_for_update().filter(
            idempotency_key=idempotency_key
        ).first()
        if paiement and (
            paiement.id_etablissement_id != etab.id
            or paiement.offre_saas != offre
            or paiement.moyen_paiement_saas != code_moyen
            or abs(paiement.montant_usd_net - prix_net) > 0.001
        ):
            raise ValidationError(
                {"detail": "Cette clé d’idempotence a déjà été utilisée pour une autre session."}
            )
        if paiement and paiement.checkout_url:
            return Response(
                {
                    "provider": "stripe" if code_moyen == "CARTE_BANCAIRE" else "paypal",
                    "session_id": paiement.reference_paiement if code_moyen == "CARTE_BANCAIRE" else "",
                    "order_id": paiement.reference_paiement if code_moyen == "PAYPAL" else "",
                    "checkout_url": paiement.checkout_url,
                    "reference": paiement.reference_paiement,
                    "montant_usd_net": paiement.montant_usd_net,
                }
            )

        prefixe = "STRIPE" if code_moyen == "CARTE_BANCAIRE" else "PAYPAL"
        reference = f"{prefixe}-{int(time.time())}-{secrets.token_hex(3).upper()}"
        if paiement is None:
            paiement = PaiementSaas.objects.create(
                id=f"ps-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
                id_etablissement=etab,
                idempotency_key=idempotency_key,
                offre_saas=offre,
                moyen_paiement_saas=code_moyen,
                reference_paiement=reference,
                devise="USD",
                taux_change_usd=1.0,
                montant_usd_brut=prix_brut,
                reduction_usd=reduction,
                montant_usd_net=prix_net,
                montant_devise_paiement=prix_net,
                code_promo=code_promo_valide,
                statut="EN_ATTENTE",
                cree_par=request.user,
            )
        else:
            reference = paiement.reference_paiement

        etab.offre_saas = offre
        etab.statut_abonnement_saas = "EN_ATTENTE_PAIEMENT"
        etab.moyen_paiement_saas = code_moyen
        etab.reference_paiement_saas = reference
        etab.devise_paiement_saas = "USD"
        etab.taux_change_paiement_saas = 1.0
        etab.montant_paiement_saas = prix_net
        etab.save(
            update_fields=[
                "offre_saas",
                "statut_abonnement_saas",
                "moyen_paiement_saas",
                "reference_paiement_saas",
                "devise_paiement_saas",
                "taux_change_paiement_saas",
                "montant_paiement_saas",
            ]
        )

        url_app_defaut = str(os.environ.get("PUBLIC_APP_URL") or "http://localhost:3000").rstrip("/")
        url_succes = _valider_url_retour(
            request.data.get("success_url"),
            f"{url_app_defaut}/parametres?paiement=succes&ref={reference}",
        )
        url_annulation = _valider_url_retour(
            request.data.get("cancel_url"),
            f"{url_app_defaut}/parametres?paiement=annule",
        )

        if code_moyen == "CARTE_BANCAIRE":
            stripe_secret = str(
                os.environ.get("STRIPE_SECRET_KEY") or getattr(settings, "STRIPE_SECRET_KEY", "") or ""
            ).strip()
            if not stripe_secret:
                return Response(
                    {
                        "detail": "Passerelle Stripe non configurée sur le serveur (STRIPE_SECRET_KEY manquant).",
                        "provider": "stripe",
                        "configure": False,
                        "reference": reference,
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
            params = urllib.parse.urlencode(
                {
                    "mode": "payment",
                    "success_url": url_succes,
                    "cancel_url": url_annulation,
                    "client_reference_id": paiement.id,
                    "customer_email": getattr(request.user, "courriel", "") or etab.courriel,
                    "line_items[0][quantity]": "1",
                    "line_items[0][price_data][currency]": "usd",
                    "line_items[0][price_data][unit_amount]": str(int(round(prix_net * 100))),
                    "line_items[0][price_data][product_data][name]": f"Klasik ERP — Forfait {offre} ({etab.nom_court})",
                    "metadata[paiement_id]": paiement.id,
                    "metadata[etablissement_id]": etab.id,
                    "metadata[offre_saas]": offre,
                }
            ).encode("utf-8")
            req_stripe = urllib.request.Request(
                "https://api.stripe.com/v1/checkout/sessions",
                data=params,
                headers={
                    "Authorization": f"Bearer {stripe_secret}",
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Idempotency-Key": idempotency_key,
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(req_stripe, timeout=20) as resp:
                    session = json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                return Response(
                    {"detail": f"Erreur Stripe lors de la création de la session ({exc.code})."},
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            session_id = str(session.get("id") or "")
            checkout_url = str(session.get("url") or "")
            if session_id:
                paiement.reference_paiement = session_id[:120]
            paiement.checkout_url = checkout_url
            paiement.save(update_fields=["reference_paiement", "checkout_url"])
            return Response(
                {
                    "provider": "stripe",
                    "session_id": session_id,
                    "checkout_url": checkout_url,
                    "reference": paiement.reference_paiement,
                    "montant_usd_net": prix_net,
                }
            )

        paypal_client_id = str(
            os.environ.get("PAYPAL_CLIENT_ID") or getattr(settings, "PAYPAL_CLIENT_ID", "") or ""
        ).strip()
        paypal_secret = str(
            os.environ.get("PAYPAL_CLIENT_SECRET") or getattr(settings, "PAYPAL_CLIENT_SECRET", "") or ""
        ).strip()
        if not (paypal_client_id and paypal_secret):
            return Response(
                {
                    "detail": "Passerelle PayPal non configurée sur le serveur (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET manquants).",
                    "provider": "paypal",
                    "configure": False,
                    "reference": reference,
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        paypal_mode = str(
            os.environ.get("PAYPAL_MODE")
            or os.environ.get("PAYPAL_ENV")
            or getattr(settings, "PAYPAL_MODE", "sandbox")
            or "sandbox"
        ).strip().lower()
        base_paypal = (
            "https://api-m.paypal.com"
            if paypal_mode in {"live", "prod", "production"}
            else "https://api-m.sandbox.paypal.com"
        )
        try:
            token_pp = _obtenir_jeton_paypal(paypal_client_id, paypal_secret, base_paypal)
            corps_pp = json.dumps(
                {
                    "intent": "CAPTURE",
                    "purchase_units": [
                        {
                            "reference_id": paiement.id,
                            "custom_id": paiement.id,
                            "description": f"Klasik ERP — Forfait {offre} ({etab.nom_court})",
                            "amount": {"currency_code": "USD", "value": f"{prix_net:.2f}"},
                        }
                    ],
                    "application_context": {
                        "return_url": url_succes,
                        "cancel_url": url_annulation,
                        "user_action": "PAY_NOW",
                    },
                }
            ).encode("utf-8")
            req_pp = urllib.request.Request(
                f"{base_paypal}/v2/checkout/orders",
                data=corps_pp,
                headers={
                    "Authorization": f"Bearer {token_pp}",
                    "Content-Type": "application/json",
                    "PayPal-Request-Id": idempotency_key[:38],
                },
                method="POST",
            )
            with urllib.request.urlopen(req_pp, timeout=20) as resp:
                commande = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            return Response(
                {"detail": f"Erreur PayPal lors de la création de la commande ({exc.code})."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        order_id = str(commande.get("id") or "")
        liens = commande.get("links") or []
        approval_url = next(
            (str(l.get("href") or "") for l in liens if l.get("rel") == "approve"),
            "",
        )
        if order_id:
            paiement.reference_paiement = order_id[:120]
        paiement.checkout_url = approval_url
        paiement.save(update_fields=["reference_paiement", "checkout_url"])
        return Response(
            {
                "provider": "paypal",
                "order_id": order_id,
                "checkout_url": approval_url,
                "reference": paiement.reference_paiement,
                "montant_usd_net": prix_net,
            }
        )

    @action(detail=True, methods=["post"], url_path="capturer-paypal")
    @transaction.atomic
    def capturer_paypal(self, request, *args, **kwargs):
        """Valide et capture une commande PayPal approuvée côté serveur avant d'activer l'abonnement."""
        etab: Etablissement = self.get_object()
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")
        order_id = str(request.data.get("order_id") or "").strip()
        if not order_id:
            raise ValidationError({"order_id": "Identifiant de commande PayPal requis."})
        paiement = PaiementSaas.objects.filter(
            id_etablissement=etab,
            moyen_paiement_saas="PAYPAL",
            reference_paiement=order_id,
        ).first()
        if not paiement:
            return Response({"detail": "Paiement PayPal introuvable pour cet établissement."}, status=status.HTTP_404_NOT_FOUND)
        if paiement.statut == "VALIDE":
            return Response(EtablissementSerializer(etab).data)

        paypal_client_id = str(
            os.environ.get("PAYPAL_CLIENT_ID") or getattr(settings, "PAYPAL_CLIENT_ID", "") or ""
        ).strip()
        paypal_secret = str(
            os.environ.get("PAYPAL_CLIENT_SECRET") or getattr(settings, "PAYPAL_CLIENT_SECRET", "") or ""
        ).strip()
        if not (paypal_client_id and paypal_secret):
            return Response(
                {"detail": "Passerelle PayPal non configurée sur le serveur."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        paypal_mode = str(
            os.environ.get("PAYPAL_MODE")
            or os.environ.get("PAYPAL_ENV")
            or getattr(settings, "PAYPAL_MODE", "sandbox")
            or "sandbox"
        ).strip().lower()
        base_paypal = (
            "https://api-m.paypal.com"
            if paypal_mode in {"live", "prod", "production"}
            else "https://api-m.sandbox.paypal.com"
        )
        try:
            token_pp = _obtenir_jeton_paypal(paypal_client_id, paypal_secret, base_paypal)
            req_cap = urllib.request.Request(
                f"{base_paypal}/v2/checkout/orders/{urllib.parse.quote(order_id)}/capture",
                data=b"{}",
                headers={
                    "Authorization": f"Bearer {token_pp}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req_cap, timeout=20) as resp:
                resultat = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            return Response(
                {"detail": f"Capture PayPal refusée ({exc.code})."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        if str(resultat.get("status") or "").upper() != "COMPLETED":
            return Response(
                {"detail": "Le paiement PayPal n'est pas encore complété."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        etab_maj = _activer_abonnement_apres_paiement_valide(paiement, order_id)
        enregistrer_audit(
            etablissement_id=etab_maj.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action="Abonnement SaaS activé automatiquement (PayPal Checkout)",
            cible=f"{etab_maj.nom_court} · {order_id}",
            categorie="FINANCE",
        )
        return Response(EtablissementSerializer(etab_maj).data)

    @action(detail=True, methods=["get"], url_path="sessions-support")
    def lister_sessions_support(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        if not (
            utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer")
            or utilisateur_a_permission_etablissement(request.user, etab.id, "audit:voir")
        ):
            raise PermissionDenied("Permission d'administration requise.")
        sessions = SessionSupportExceptionnel.objects.filter(id_etablissement=etab).order_by("-cree_le")[:30]
        return Response(SessionSupportExceptionnelSerializer(sessions, many=True).data)

    @action(detail=True, methods=["post"], url_path="support-exceptionnel/approuver")
    def approuver_support_exceptionnel(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Seul un administrateur de l'établissement peut approuver un accès support.")
        session_id = str(request.data.get("session_id") or "").strip()
        session = SessionSupportExceptionnel.objects.filter(
            id=session_id, id_etablissement=etab, statut="EN_ATTENTE"
        ).first()
        if not session:
            return Response({"detail": "Demande de support introuvable ou déjà traitée."}, status=status.HTTP_404_NOT_FOUND)
        duree = min(480, max(15, int(request.data.get("duree_minutes") or session.duree_minutes or 60)))
        maintenant = timezone.now()
        session.statut = "ACTIVE"
        session.duree_minutes = duree
        session.approuve_par = request.user
        session.approuvee_le = maintenant
        session.expire_le = maintenant + timedelta(minutes=duree)
        session.save()
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action=f"Approbation accès support exceptionnel lecture seule ({duree} min)",
            cible=session.admin_support.courriel,
            categorie="RBAC",
        )
        return Response(SessionSupportExceptionnelSerializer(session).data)

    @action(detail=True, methods=["post"], url_path="support-exceptionnel/revoquer")
    def revoquer_support_exceptionnel(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")
        session_id = str(request.data.get("session_id") or "").strip()
        session = SessionSupportExceptionnel.objects.filter(id=session_id, id_etablissement=etab).first()
        if not session:
            return Response({"detail": "Session de support introuvable."}, status=status.HTTP_404_NOT_FOUND)
        session.statut = "REVOQUEE"
        session.revoquee_le = timezone.now()
        session.save(update_fields=["statut", "revoquee_le"])
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action="Révocation immédiate session support exceptionnel",
            cible=session.admin_support.courriel,
            categorie="RBAC",
        )
        return Response(SessionSupportExceptionnelSerializer(session).data)

    @action(detail=True, methods=["get", "post"], url_path="tickets-support")
    def gerer_tickets_support(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        peut_gerer_tickets = utilisateur_a_permission_etablissement(
            request.user, etab.id, "parametres:gerer"
        )
        if request.method == "GET":
            tickets = TicketSupportPlateforme.objects.filter(id_etablissement=etab)
            if not peut_gerer_tickets:
                tickets = tickets.filter(cree_par=request.user)
            return Response(TicketSupportPlateformeSerializer(tickets, many=True).data)

        sujet = str(request.data.get("sujet") or "").strip()
        message = str(request.data.get("message_initial") or "").strip()
        if len(sujet) < 3 or len(message) < 5:
            raise ValidationError({"detail": "Sujet et description détaillée requis."})
        categorie = str(request.data.get("categorie") or "TECHNIQUE").strip().upper()
        priorite = str(request.data.get("priorite") or "NORMALE").strip().upper()
        if categorie not in {code for code, _ in TicketSupportPlateforme.CATEGORIES}:
            raise ValidationError({"categorie": "Catégorie de ticket invalide."})
        if priorite not in {code for code, _ in TicketSupportPlateforme.PRIORITES}:
            raise ValidationError({"priorite": "Priorité de ticket invalide."})
        ticket = TicketSupportPlateforme.objects.create(
            id=f"tkt-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            id_etablissement=etab,
            cree_par=request.user,
            sujet=sujet[:180],
            categorie=categorie,
            priorite=priorite,
            message_initial=message,
        )
        return Response(TicketSupportPlateformeSerializer(ticket).data, status=status.HTTP_201_CREATED)


class PlateformeEtablissementsViewSet(viewsets.ModelViewSet):
    """Console de supervision SaaS strictement réservée au personnel plateforme (zéro PII apprenant)."""

    serializer_class = EtablissementPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]

    def get_queryset(self):
        inclure_supprimes = str(self.request.query_params.get("inclure_supprimes") or "").lower() in {"1", "true"}
        qs = Etablissement.objects.select_related("proprietaire", "id_organisation").all()
        if self.action in {"restaurer"}:
            return qs
        if not inclure_supprimes:
            qs = qs.filter(est_supprime=False)
        return qs

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        etab = self.get_object()
        champs_sensibles = {"statut", "offre_saas", "statut_abonnement_saas", "quota_apprenants_personnalise"}
        if champs_sensibles & set(request.data.keys()):
            motif = _exiger_motif(request.data)
        else:
            motif = str(request.data.get("motif") or request.data.get("motif_statut") or "Modification console").strip()

        serializer = self.get_serializer(etab, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        offre_cible = serializer.validated_data.get("offre_saas", etab.offre_saas)
        statut_cible = serializer.validated_data.get(
            "statut_abonnement_saas", etab.statut_abonnement_saas
        )
        if (
            offre_cible != "Gratuit"
            and statut_cible == "ESSAI_14J"
            and (
                offre_cible != etab.offre_saas
                or statut_cible != etab.statut_abonnement_saas
            )
        ):
            raise ValidationError(
                {"statut_abonnement_saas": "L'essai gratuit est réservé au forfait Gratuit."}
            )
        etab_maj = serializer.save(motif_statut=motif)
        _journaliser_plateforme(
            request,
            "Mise à jour établissement (Console SaaS)",
            "Etablissement",
            etab_maj.id,
            motif=motif,
            details={k: str(v) for k, v in request.data.items() if k in champs_sensibles},
        )
        return Response(EtablissementPlateformeSerializer(etab_maj).data)

    @action(detail=True, methods=["post"])
    def basculer_statut(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        motif = _exiger_motif(request.data)
        etab = self.get_object()
        etab.statut = "SUSPENDU" if etab.statut == "ACTIF" else "ACTIF"
        etab.motif_statut = motif
        etab.save(update_fields=["statut", "motif_statut", "modifie_le"])
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="SUPER_ADMIN",
            action=f"Basculement statut établissement ({etab.statut})",
            cible=f"{etab.nom_court} · Motif: {motif[:80]}",
            categorie="CONFIG",
        )
        _journaliser_plateforme(
            request,
            f"Basculement statut -> {etab.statut}",
            "Etablissement",
            etab.id,
            motif=motif,
        )
        return Response(EtablissementPlateformeSerializer(etab).data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        etab = self.get_object()
        motif = _exiger_motif(request.data)
        confirmation_nom = str(request.data.get("confirmation_nom") or "").strip()
        if confirmation_nom != etab.nom.strip():
            raise ValidationError(
                {"confirmation_nom": f"Saisissez exactement le nom « {etab.nom} » pour confirmer la mise en corbeille."}
            )
        config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        delai_jours = int((config.parametres_systeme or {}).get("delai_grace_retention_suppression_jours", 30))
        maintenant = timezone.now()
        etab.est_supprime = True
        etab.supprime_le = maintenant
        etab.purge_prevue_le = maintenant + timedelta(days=max(7, delai_jours))
        etab.statut = "SUSPENDU"
        etab.motif_statut = motif
        etab.save(
            update_fields=[
                "est_supprime",
                "supprime_le",
                "purge_prevue_le",
                "statut",
                "motif_statut",
                "modifie_le",
            ]
        )
        _journaliser_plateforme(
            request,
            "Mise en corbeille logique (rétention avant purge)",
            "Etablissement",
            etab.id,
            motif=motif,
        )
        return Response(EtablissementPlateformeSerializer(etab).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def restaurer(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        motif = _exiger_motif(request.data)
        etab = self.get_object()
        etab.est_supprime = False
        etab.supprime_le = None
        etab.purge_prevue_le = None
        etab.statut = "ACTIF"
        etab.motif_statut = motif
        etab.save(
            update_fields=[
                "est_supprime",
                "supprime_le",
                "purge_prevue_le",
                "statut",
                "motif_statut",
                "modifie_le",
            ]
        )
        _journaliser_plateforme(request, "Restauration établissement", "Etablissement", etab.id, motif=motif)
        return Response(EtablissementPlateformeSerializer(etab).data)

    @action(detail=True, methods=["post"], url_path="relancer-essai")
    def relancer_essai(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        etab = self.get_object()
        dest = etab.courriel
        if etab.proprietaire and etab.proprietaire.courriel:
            dest = etab.proprietaire.courriel
        sujet = f"[{etab.nom_court}] Fin proche de votre essai Klasik ERP"
        corps = (
            f"Bonjour,\n\nLa période d'essai SaaS de {etab.nom} ({etab.offre_saas}) expire bientôt"
            f"{f' le {etab.date_fin_essai_saas}' if etab.date_fin_essai_saas else ''}.\n"
            f"Connectez-vous à l'espace Paramètres > Abonnement SaaS pour valider votre forfait."
        )
        try:
            send_mail(
                subject=sujet,
                message=corps,
                from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@klasik-erp.org"),
                recipient_list=[dest],
                fail_silently=True,
            )
        except Exception:
            pass
        _journaliser_plateforme(
            request,
            "Relance essai / renouvellement envoyée",
            "Etablissement",
            etab.id,
            motif=f"Destinataire {dest}",
        )
        return Response({"ok": True, "destinataire": dest})

    @action(detail=False, methods=["post"], url_path="actions-lot")
    @transaction.atomic
    def actions_lot(self, request):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:gerer"):
            raise PermissionDenied("Permission plateforme:etablissements:gerer requise.")
        ids = request.data.get("ids") or []
        action_lot = str(request.data.get("action") or "").strip().upper()
        motif = _exiger_motif(request.data)
        if not isinstance(ids, list) or not ids:
            raise ValidationError({"ids": "Sélectionnez au moins un établissement."})
        if action_lot not in {"SUSPENDRE", "ACTIVER"}:
            raise ValidationError({"action": "Action groupée non supportée (SUSPENDRE / ACTIVER)."})
        nouveau_statut = "SUSPENDU" if action_lot == "SUSPENDRE" else "ACTIF"
        etabs = list(Etablissement.objects.filter(id__in=ids, est_supprime=False))
        for etab in etabs:
            etab.statut = nouveau_statut
            etab.motif_statut = motif
            etab.save(update_fields=["statut", "motif_statut", "modifie_le"])
        _journaliser_plateforme(
            request,
            f"Action groupée {action_lot} ({len(etabs)} établissements)",
            "EtablissementLot",
            ",".join(e.id for e in etabs)[:80],
            motif=motif,
        )
        return Response({"ok": True, "modifies": len(etabs)})

    @action(detail=False, methods=["get"], url_path="export-reseau-csv")
    def export_reseau_csv(self, request):
        if not a_permission_plateforme(request.user, "plateforme:etablissements:voir"):
            raise PermissionDenied("Accès réservé au personnel plateforme.")
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "id", "code", "nom", "type", "code_pays", "statut",
            "offre_saas", "statut_abonnement_saas", "nb_apprenants", "nb_unites", "nb_documents",
        ])
        for etab in self.get_queryset():
            writer.writerow([
                etab.id,
                etab.code,
                etab.nom,
                etab.type,
                etab.code_pays,
                etab.statut,
                etab.offre_saas,
                etab.statut_abonnement_saas,
                etab.apprenants.count(),
                etab.unites.count(),
                etab.documents_emis.count(),
            ])
        _journaliser_plateforme(request, "Export CSV agrégé réseau (sans PII)", "Reseau", "CSV")
        reponse = HttpResponse(buf.getvalue(), content_type="text/csv; charset=utf-8")
        reponse["Content-Disposition"] = 'attachment; filename="reseau-etablissements-agregats.csv"'
        return reponse


class PlateformePaiementsSaasViewSet(viewsets.ModelViewSet):
    queryset = PaiementSaas.objects.select_related("id_etablissement", "valide_par").all()
    serializer_class = PaiementSaasSerializer
    permission_classes = [EstSuperAdminPlateforme]

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def valider(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:facturation:gerer"):
            raise PermissionDenied("Permission plateforme:facturation:gerer requise.")
        paiement = self.get_object()
        if paiement.statut == "VALIDE":
            return Response(PaiementSaasSerializer(paiement).data)
        motif = str(request.data.get("motif") or "Paiement vérifié et rapproché").strip()
        maintenant = timezone.now()
        paiement.statut = "VALIDE"
        paiement.motif_decision = motif
        paiement.valide_par = request.user
        paiement.traite_le = maintenant
        paiement.save()

        debut = timezone.localdate()
        fin = debut + timedelta(days=30)
        etab = paiement.id_etablissement
        etab.offre_saas = paiement.offre_saas
        etab.statut_abonnement_saas = "PAYE"
        etab.date_fin_essai_saas = None
        etab.date_expiration_abonnement = fin
        etab.reference_paiement_saas = paiement.reference_paiement
        etab.moyen_paiement_saas = paiement.moyen_paiement_saas
        etab.devise_paiement_saas = paiement.devise
        etab.taux_change_paiement_saas = paiement.taux_change_usd
        etab.montant_paiement_saas = paiement.montant_devise_paiement
        etab.date_paiement_saas = maintenant
        etab.save()

        FactureSaas.objects.get_or_create(
            id_paiement=paiement,
            defaults={
                "id": f"fac-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
                "numero_facture": f"FAC-{debut.strftime('%Y%m')}-{secrets.token_hex(3).upper()}",
                "id_etablissement": etab,
                "offre_saas": paiement.offre_saas,
                "periode_debut": debut,
                "periode_fin": fin,
                "montant_usd": paiement.montant_usd_net,
                "devise": paiement.devise,
                "montant_devise": paiement.montant_devise_paiement,
                "statut": "PAYEE",
            },
        )
        _journaliser_plateforme(request, "Validation paiement SaaS", "PaiementSaas", paiement.id, motif=motif)
        return Response(PaiementSaasSerializer(paiement).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def refuser(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:facturation:gerer"):
            raise PermissionDenied("Permission plateforme:facturation:gerer requise.")
        motif = _exiger_motif(request.data)
        paiement = self.get_object()
        paiement.statut = "REFUSE"
        paiement.motif_decision = motif
        paiement.valide_par = request.user
        paiement.traite_le = timezone.now()
        paiement.save()
        etab = paiement.id_etablissement
        if etab.statut_abonnement_saas == "EN_ATTENTE_PAIEMENT" and etab.offre_saas == "Gratuit":
            etab.statut_abonnement_saas = "GRATUIT"
            etab.save(update_fields=["statut_abonnement_saas", "modifie_le"])
        _journaliser_plateforme(request, "Refus paiement SaaS", "PaiementSaas", paiement.id, motif=motif)
        return Response(PaiementSaasSerializer(paiement).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def rembourser(self, request, pk=None):
        if not a_permission_plateforme(request.user, "plateforme:facturation:gerer"):
            raise PermissionDenied("Permission plateforme:facturation:gerer requise.")
        motif = _exiger_motif(request.data)
        paiement = self.get_object()
        paiement.statut = "REMBOURSE"
        paiement.motif_decision = motif
        paiement.traite_le = timezone.now()
        paiement.save()
        FactureSaas.objects.filter(id_paiement=paiement).update(statut="REMBOURSEE")
        _journaliser_plateforme(request, "Remboursement paiement SaaS", "PaiementSaas", paiement.id, motif=motif)
        return Response(PaiementSaasSerializer(paiement).data)


class PlateformeFacturesSaasViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = FactureSaas.objects.select_related("id_etablissement").all()
    serializer_class = FactureSaasSerializer
    permission_classes = [EstSuperAdminPlateforme]


class PlateformeCodesPromoViewSet(viewsets.ModelViewSet):
    queryset = CodePromoSaas.objects.all()
    serializer_class = CodePromoSaasSerializer
    permission_classes = [EstSuperAdminPlateforme]

    def perform_create(self, serializer):
        serializer.save(
            id=f"prm-{uuid.uuid4().hex[:12]}",
        )


class PlateformeOrganisationsViewSet(viewsets.ModelViewSet):
    queryset = OrganisationReseau.objects.all()
    serializer_class = OrganisationReseauSerializer
    permission_classes = [EstSuperAdminPlateforme]


class PlateformeTypesEtabViewSet(viewsets.ModelViewSet):
    queryset = TypeEtablissementConfig.objects.all()
    serializer_class = TypeEtablissementConfigSerializer
    permission_classes = [EstSuperAdminPlateforme]

    def list(self, request, *args, **kwargs):
        _assurer_types_et_tutelles_defaut()
        return super().list(request, *args, **kwargs)


class PlateformeTutellesViewSet(viewsets.ModelViewSet):
    queryset = AutoriteTutelleConfig.objects.all()
    serializer_class = AutoriteTutelleConfigSerializer
    permission_classes = [EstSuperAdminPlateforme]


class PlateformeModelesConfigViewSet(viewsets.ModelViewSet):
    queryset = ModeleConfigurationType.objects.all()
    serializer_class = ModeleConfigurationTypeSerializer
    permission_classes = [EstSuperAdminPlateforme]


class PlateformeSessionsSupportViewSet(viewsets.ModelViewSet):
    queryset = SessionSupportExceptionnel.objects.select_related(
        "id_etablissement", "admin_support", "approuve_par"
    ).all()
    serializer_class = SessionSupportExceptionnelSerializer
    permission_classes = [EstSuperAdminPlateforme]

    def create(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:support:gerer"):
            raise PermissionDenied("Permission plateforme:support:gerer requise.")
        etab_id = str(request.data.get("id_etablissement") or "").strip()
        etab = Etablissement.objects.filter(id=etab_id, est_supprime=False).first()
        if not etab:
            raise ValidationError({"id_etablissement": "Établissement cible introuvable."})
        motif = _exiger_motif(request.data)
        duree = min(480, max(15, int(request.data.get("duree_minutes") or 60)))
        session = SessionSupportExceptionnel.objects.create(
            id=f"sup-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            id_etablissement=etab,
            admin_support=request.user,
            motif=motif,
            duree_minutes=duree,
            statut="EN_ATTENTE",
        )
        _journaliser_plateforme(
            request,
            "Demande accès support exceptionnel (lecture seule)",
            "Etablissement",
            etab.id,
            motif=motif,
        )
        return Response(SessionSupportExceptionnelSerializer(session).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def revoquer(self, request, pk=None):
        session = self.get_object()
        session.statut = "REVOQUEE"
        session.revoquee_le = timezone.now()
        session.save(update_fields=["statut", "revoquee_le"])
        _journaliser_plateforme(
            request,
            "Clôture session support exceptionnel",
            "SessionSupportExceptionnel",
            session.id,
        )
        return Response(SessionSupportExceptionnelSerializer(session).data)


class PlateformeTicketsSupportViewSet(viewsets.ModelViewSet):
    queryset = TicketSupportPlateforme.objects.select_related(
        "id_etablissement", "cree_par", "assigne_a"
    ).all()
    serializer_class = TicketSupportPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]


class PlateformeAnnoncesViewSet(viewsets.ModelViewSet):
    queryset = AnnonceGlobalePlateforme.objects.all()
    serializer_class = AnnonceGlobalePlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]

    def perform_create(self, serializer):
        serializer.save(id=f"ann-{int(time.time() * 1000)}-{secrets.token_hex(3)}")


class PlateformeAuditViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = JournalAuditPlateforme.objects.all()
    serializer_class = JournalAuditPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]

    @action(detail=False, methods=["get"], url_path="export-csv")
    def export_csv(self, request):
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["horodatage", "acteur_courriel", "role_plateforme", "action", "cible_type", "cible_id", "motif"])
        for row in self.get_queryset()[:500]:
            writer.writerow([
                row.horodatage.isoformat(),
                row.acteur_courriel,
                row.role_plateforme,
                row.action,
                row.cible_type,
                row.cible_id,
                row.motif,
            ])
        reponse = HttpResponse(buf.getvalue(), content_type="text/csv; charset=utf-8")
        reponse["Content-Disposition"] = 'attachment; filename="journal-audit-plateforme.csv"'
        return reponse


class PlateformeSauvegardesViewSet(viewsets.ModelViewSet):
    queryset = SauvegardeTenantLog.objects.select_related("id_etablissement", "declenche_par").all()
    serializer_class = SauvegardeTenantLogSerializer
    permission_classes = [EstSuperAdminPlateforme]

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        if not a_permission_plateforme(request.user, "plateforme:config:gerer"):
            raise PermissionDenied("Permission plateforme:config:gerer requise.")
        etab_id = str(request.data.get("id_etablissement") or "").strip()
        etab = Etablissement.objects.filter(id=etab_id).first() if etab_id else None
        op = str(request.data.get("type_operation") or "EXPORT_METADONNEES")
        taille = 2048
        if etab:
            taille = max(1024, (etab.unites.count() + 1) * 512)
        log = SauvegardeTenantLog.objects.create(
            id=f"bak-{int(time.time() * 1000)}-{secrets.token_hex(2)}",
            id_etablissement=etab,
            type_operation=op,
            statut="TERMINEE",
            taille_octets=taille,
            declenche_par=request.user,
            note=str(request.data.get("note") or "Exécution depuis la gouvernance RGPD"),
        )
        _journaliser_plateforme(
            request,
            f"Opération sauvegarde / RGPD ({op})",
            "Etablissement",
            etab_id or "PLATEFORME",
            motif=log.note,
        )
        return Response(SauvegardeTenantLogSerializer(log).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def metriques_plateforme_vue(request):
    if not a_permission_plateforme(request.user, "plateforme:analytique:voir"):
        raise PermissionDenied("Accès réservé à l'analytique plateforme.")

    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
    maintenant = timezone.now()
    il_y_a_30j = maintenant - timedelta(days=30)
    aujourd_hui = timezone.localdate()
    dans_7j = aujourd_hui + timedelta(days=7)

    etabs_actifs_qs = Etablissement.objects.filter(est_supprime=False)
    etabs_supprimes_nb = Etablissement.objects.filter(est_supprime=True).count()
    etabs = list(etabs_actifs_qs)

    mrr_usd = 0.0
    par_type: dict[str, int] = {}
    par_pays: dict[str, int] = {}
    essais_expirant: list[dict] = []
    actifs_30j = 0
    payants_nb = 0
    essais_nb = 0

    for e in etabs:
        par_type[e.type] = par_type.get(e.type, 0) + 1
        par_pays[e.code_pays] = par_pays.get(e.code_pays, 0) + 1
        if e.derniere_activite_le and e.derniere_activite_le >= il_y_a_30j:
            actifs_30j += 1
        elif e.modifie_le >= il_y_a_30j:
            actifs_30j += 1

        if e.statut_abonnement_saas == "PAYE":
            payants_nb += 1
            prix = float((tarifs.get(e.offre_saas) or {}).get("prix_mensuel_usd", 0))
            mrr_usd += prix
        elif e.statut_abonnement_saas == "ESSAI_14J":
            essais_nb += 1
            if e.date_fin_essai_saas and aujourd_hui <= e.date_fin_essai_saas <= dans_7j:
                essais_expirant.append(
                    {
                        "id": e.id,
                        "nom": e.nom,
                        "code": e.code,
                        "offre_saas": e.offre_saas,
                        "date_fin_essai_saas": e.date_fin_essai_saas.isoformat(),
                    }
                )

    paiements_attente = PaiementSaas.objects.filter(statut="EN_ATTENTE").count()
    revenu_valide_usd = sum(p.montant_usd_net for p in PaiementSaas.objects.filter(statut="VALIDE"))
    base_conversion = payants_nb + essais_nb
    taux_conversion = round((payants_nb / base_conversion) * 100, 1) if base_conversion > 0 else 0.0
    taux_churn = round(
        (etabs_supprimes_nb / max(1, len(etabs) + etabs_supprimes_nb)) * 100, 1
    )

    return Response(
        {
            "total_etablissements": len(etabs),
            "etablissements_actifs": sum(1 for e in etabs if e.statut == "ACTIF"),
            "etablissements_suspendus": sum(1 for e in etabs if e.statut == "SUSPENDU"),
            "etablissements_supprimes": etabs_supprimes_nb,
            "actifs_30_jours": actifs_30j,
            "mrr_usd": round(mrr_usd, 2),
            "arr_usd": round(mrr_usd * 12, 2),
            "revenu_saas_valide_usd": round(revenu_valide_usd, 2),
            "paiements_saas_en_attente": paiements_attente,
            "taux_conversion_essai_pct": taux_conversion,
            "taux_attrition_pct": taux_churn,
            "repartition_par_type": par_type,
            "repartition_par_pays": par_pays,
            "essais_expirant_bientot": essais_expirant,
            "tickets_ouverts": TicketSupportPlateforme.objects.filter(statut__in=["OUVERT", "EN_COURS"]).count(),
            "sessions_support_actives": SessionSupportExceptionnel.objects.filter(
                statut="ACTIVE", expire_le__gt=maintenant
            ).count(),
            "notice_saisonnalite": (
                "Les réabonnements et inscriptions suivent les rentrées et trimestres académiques : "
                "interpréter la conversion sur des périodes comparables."
            ),
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def sante_plateforme_vue(request):
    if not a_permission_plateforme(request.user, "plateforme:securite:voir"):
        raise PermissionDenied("Accès réservé à la supervision technique.")

    t0 = time.perf_counter()
    db_ok = True
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        db_ok = False
    latence_db_ms = round((time.perf_counter() - t0) * 1000, 2)

    media_root = str(getattr(settings, "MEDIA_ROOT", ""))
    taille_media_octets = 0
    if media_root and os.path.isdir(media_root):
        for racine, _dirs, fichiers in os.walk(media_root):
            for nom in fichiers:
                try:
                    taille_media_octets += os.path.getsize(os.path.join(racine, nom))
                except OSError:
                    pass
    disque_total = 0
    disque_libre = 0
    try:
        usage = shutil.disk_usage(media_root if os.path.isdir(media_root) else str(settings.BASE_DIR))
        disque_total = usage.total
        disque_libre = usage.free
    except Exception:
        pass

    requetes_24h = 0
    erreurs_5xx_24h = 0
    try:
        requetes_24h = int(cache.get("klasik_obs_req_24h") or 0)
        erreurs_5xx_24h = int(cache.get("klasik_obs_5xx_24h") or 0)
    except Exception:
        pass

    il_y_a_24h = timezone.now() - timedelta(hours=24)
    echecs_connexion_24h = TentativeConnexion.objects.filter(succes=False, horodatage__gte=il_y_a_24h).count()

    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
    alertes_quotas: list[dict] = []
    for etab in Etablissement.objects.filter(est_supprime=False):
        quota = etab.quota_apprenants_personnalise or (tarifs.get(etab.offre_saas) or {}).get("quota_apprenants")
        if quota:
            nb = etab.apprenants.count()
            ratio = nb / max(1, quota)
            if ratio >= 0.85:
                alertes_quotas.append(
                    {
                        "etablissement_id": etab.id,
                        "etablissement_nom": etab.nom,
                        "apprenants": nb,
                        "quota": quota,
                        "taux_pct": round(ratio * 100, 1),
                    }
                )

    return Response(
        {
            "base_donnees_ok": db_ok,
            "latence_db_ms": latence_db_ms,
            "media_octets_utilises": taille_media_octets,
            "disque_total_octets": disque_total,
            "disque_libre_octets": disque_libre,
            "requetes_api_24h": requetes_24h,
            "erreurs_5xx_24h": erreurs_5xx_24h,
            "echecs_connexion_24h": echecs_connexion_24h,
            "alertes_quotas": alertes_quotas,
            "horodatage": timezone.now().isoformat(),
        }
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def enregistrer_don_plateforme_vue(request):
    serializer = DonPlateformeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    donateur = request.user if request.user.is_authenticated else None
    don = serializer.save(donateur=donateur)
    return Response(DonPlateformeSerializer(don).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def mes_dons_plateforme_vue(request):
    dons = DonPlateforme.objects.filter(donateur=request.user).select_related("donateur")
    return Response(DonPlateformeSerializer(dons, many=True).data)


@api_view(["GET"])
@permission_classes([EstSuperAdminPlateforme])
def historique_dons_plateforme_vue(request):
    dons = DonPlateforme.objects.select_related("donateur").all()
    return Response(DonPlateformeSerializer(dons, many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def statut_passerelles_dons_vue(request):
    """État en temps réel des passerelles de dons (Stripe / PayPal) — aucune clé secrète exposée."""
    if not (
        getattr(request.user, "est_super_admin_plateforme", False)
        or a_permission_plateforme(request.user, "plateforme:facturation:gerer")
        or a_permission_plateforme(request.user, "plateforme:securite:voir")
    ):
        raise PermissionDenied("Accès réservé à la Console Plateforme.")

    stripe_public = str(
        os.environ.get("STRIPE_PUBLISHABLE_KEY")
        or os.environ.get("STRIPE_PUBLIC_KEY")
        or getattr(settings, "STRIPE_PUBLISHABLE_KEY", "")
        or ""
    ).strip()
    stripe_secret = str(
        os.environ.get("STRIPE_SECRET_KEY")
        or getattr(settings, "STRIPE_SECRET_KEY", "")
        or ""
    ).strip()
    stripe_actif = bool(stripe_public and stripe_secret)
    wallets_env = str(
        os.environ.get("STRIPE_WALLETS")
        or getattr(settings, "STRIPE_WALLETS", "")
        or ""
    ).strip()
    if wallets_env:
        stripe_portefeuilles = [w.strip() for w in wallets_env.split(",") if w.strip()]
    else:
        stripe_portefeuilles = ["Apple Pay", "Google Pay"] if stripe_actif else []

    paypal_client_id = str(
        os.environ.get("PAYPAL_CLIENT_ID")
        or getattr(settings, "PAYPAL_CLIENT_ID", "")
        or ""
    ).strip()
    paypal_secret = str(
        os.environ.get("PAYPAL_CLIENT_SECRET")
        or getattr(settings, "PAYPAL_CLIENT_SECRET", "")
        or ""
    ).strip()
    paypal_env_raw = str(
        os.environ.get("PAYPAL_MODE")
        or os.environ.get("PAYPAL_ENV")
        or getattr(settings, "PAYPAL_MODE", "sandbox")
        or "sandbox"
    ).strip().lower()
    paypal_env = "live" if paypal_env_raw in {"live", "prod", "production"} else "sandbox"
    paypal_actif = bool(paypal_client_id and paypal_secret)

    devises_raw = str(
        os.environ.get("DONATIONS_CURRENCIES")
        or os.environ.get("DONATION_CURRENCIES")
        or getattr(settings, "DONATIONS_CURRENCIES", "")
        or ""
    ).strip()
    if devises_raw:
        devises_actives = [d.strip().upper() for d in devises_raw.split(",") if d.strip()]
    else:
        devises_actives = ["USD"] if (stripe_actif or paypal_actif) else []

    return Response(
        {
            "stripe": {
                "actif": stripe_actif,
                "cle_publique_configuree": bool(stripe_public),
                "portefeuilles": stripe_portefeuilles,
            },
            "paypal": {
                "actif": paypal_actif,
                "environnement": paypal_env,
            },
            "devises_actives": devises_actives,
            "historique_disponible": True,
            "verifie_le": timezone.now().isoformat(),
        }
    )


@csrf_exempt
@api_view(["POST"])
@permission_classes([AllowAny])
def webhook_stripe_paiement_vue(request):
    """Webhook Stripe signé (HMAC-SHA256) activant automatiquement l'abonnement après confirmation."""
    webhook_secret = str(
        os.environ.get("STRIPE_WEBHOOK_SECRET") or getattr(settings, "STRIPE_WEBHOOK_SECRET", "") or ""
    ).strip()
    if not webhook_secret:
        return Response(
            {"detail": "STRIPE_WEBHOOK_SECRET non configuré."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    signature = str(request.META.get("HTTP_STRIPE_SIGNATURE") or "")
    corps_brut = request.body or b""
    if not _verifier_signature_stripe(corps_brut, signature, webhook_secret):
        return Response({"detail": "Signature Stripe invalide."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        evenement = json.loads(corps_brut.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return Response({"detail": "Charge JSON invalide."}, status=status.HTTP_400_BAD_REQUEST)

    if evenement.get("type") == "checkout.session.completed":
        session = (evenement.get("data") or {}).get("object") or {}
        if str(session.get("payment_status") or "").lower() == "paid":
            metadata = session.get("metadata") or {}
            paiement_id = str(metadata.get("paiement_id") or session.get("client_reference_id") or "").strip()
            session_id = str(session.get("id") or "").strip()
            paiement = (
                PaiementSaas.objects.filter(id=paiement_id).first()
                if paiement_id
                else None
            ) or (
                PaiementSaas.objects.filter(reference_paiement=session_id).first()
                if session_id
                else None
            )
            if paiement is not None:
                etab_maj = _activer_abonnement_apres_paiement_valide(paiement, session_id)
                enregistrer_audit(
                    etablissement_id=etab_maj.id,
                    utilisateur=paiement.cree_par,
                    role="WEBHOOK_STRIPE",
                    action="Abonnement SaaS activé automatiquement (webhook Stripe)",
                    cible=f"{etab_maj.nom_court} · {session_id or paiement.reference_paiement}",
                    categorie="FINANCE",
                )
    return Response({"received": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def enregistrer_evenement_funnel_vue(request):
    id_session = str(request.data.get("id_session_navigateur") or "anon").strip()[:80]
    etape = min(6, max(1, int(request.data.get("etape") or 1)))
    action_evt = str(request.data.get("action") or "ENTREE").upper()
    if action_evt not in {"ENTREE", "VALIDATION", "ABANDON", "TERMINEE"}:
        action_evt = "ENTREE"
    EvenementFunnelCreation.objects.create(
        id_session_navigateur=id_session,
        etape=etape,
        action=action_evt,
        type_etablissement=str(request.data.get("type_etablissement") or "")[:40],
        code_pays=str(request.data.get("code_pays") or "")[:8],
        offre_saas=str(request.data.get("offre_saas") or "")[:24],
    )
    return Response({"ok": True}, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def funnel_creation_statistiques_vue(request):
    if not a_permission_plateforme(request.user, "plateforme:analytique:voir"):
        raise PermissionDenied("Accès réservé à l'analytique plateforme.")
    par_etape: dict[int, dict[str, int]] = {}
    for evt in EvenementFunnelCreation.objects.all()[:1000]:
        bucket = par_etape.setdefault(evt.etape, {"entrees": 0, "validations": 0, "abandons": 0, "terminees": 0})
        if evt.action == "ENTREE":
            bucket["entrees"] += 1
        elif evt.action == "VALIDATION":
            bucket["validations"] += 1
        elif evt.action == "ABANDON":
            bucket["abandons"] += 1
        elif evt.action == "TERMINEE":
            bucket["terminees"] += 1
    return Response(
        {
            "par_etape": [{"etape": k, **v} for k, v in sorted(par_etape.items())],
            "evenements_recents": EvenementFunnelCreationSerializer(
                EvenementFunnelCreation.objects.all()[:40], many=True
            ).data,
        }
    )


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleCreationEtab])
@transaction.atomic
def creer_etablissement_complet_vue(request):
    """
    Création atomique d'un nouvel établissement + unité/élément initiaux optionnels + compte fondateur.
    Impose la génération serveur de l'ID, le statut SaaS initial et la validation du mot de passe.
    """
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    est_super = bool(
        request.user
        and request.user.is_authenticated
        and getattr(request.user, "est_super_admin_plateforme", False)
    )
    if not config.autoriser_creation_autonome and not est_super:
        raise PermissionDenied("La création autonome d'établissements est désactivée.")

    idempotency_key = _obtenir_cle_idempotence(request)
    donnees_etab = dict(request.data.get("etablissement") or {})
    donnees_fondateur = request.data.get("fondateur") or {}
    unites_initiales = request.data.get("unites") or []
    elements_initiaux = request.data.get("elements") or []
    rattacher_compte_courant = bool(request.data.get("rattacher_compte_courant", False))
    simuler_confirmation = bool(request.data.get("simuler_confirmation", False))
    code_promo = request.data.get("code_promo") or donnees_etab.get("code_promo")

    etab_id = f"etb-{int(time.time() * 1000)}-{secrets.token_hex(3)}"
    offre = str(donnees_etab.get("offre_saas") or "Gratuit")
    if offre not in {"Gratuit", "Essentiel", "Croissance", "Institutionnel"}:
        offre = "Gratuit"

    code_moyen_saisi = str(donnees_etab.get("moyen_paiement_saas") or "").strip()
    ref_paiement_saisie = str(donnees_etab.get("reference_paiement_saas") or "").strip()
    if offre != "Gratuit" and not code_moyen_saisi and not ref_paiement_saisie:
        raise ValidationError(
            {
                "etablissement": {
                    "moyen_paiement_saas": "Un moyen de paiement est requis pour souscrire à un forfait payant."
                }
            }
        )

    duree_essai = _obtenir_duree_essai_jours(config)
    statut_abo_initial = "GRATUIT" if offre == "Gratuit" else "EN_ATTENTE_PAIEMENT"
    date_fin_essai = (
        (timezone.localdate() + timedelta(days=duree_essai)).isoformat()
        if offre == "Gratuit"
        else None
    )
    reference_paiement = ""
    champs_paiement_saas: dict = {
        "moyen_paiement_saas": "",
        "devise_paiement_saas": "",
        "taux_change_paiement_saas": None,
        "montant_paiement_saas": None,
        "coordonnees_paiement_saas": "",
        "date_paiement_saas": None,
    }

    paiement_initial_args = None
    attente_checkout_en_ligne = False
    if offre != "Gratuit" and (code_moyen_saisi or ref_paiement_saisie):
        moyen = resoudre_moyen_paiement_saas(code_moyen_saisi)
        if not moyen:
            raise ValidationError({"etablissement": {"moyen_paiement_saas": "Moyen de paiement SaaS invalide."}})
        est_en_ligne = moyen.get("categorie") == "INSTANTANE"
        if est_en_ligne and not ref_paiement_saisie:
            tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
            prix_usd = float(
                (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
            )
            _, _, prix_net, _ = _appliquer_code_promo_et_calculer(prix_usd, code_promo, offre, incrementer=False)
            calcul = calculer_montant_paiement_saas(prix_net, moyen["id"])
            champs_paiement_saas = {
                **calcul,
                "date_paiement_saas": None,
            }
            reference_paiement = ""
            date_fin_essai = None
            statut_abo_initial = "EN_ATTENTE_PAIEMENT"
            attente_checkout_en_ligne = True
        else:
            if len(ref_paiement_saisie) < 4:
                raise ValidationError(
                    {"etablissement": {"reference_paiement_saas": "Une référence de transaction valide (min. 4 caractères) est requise."}}
                )
            if simuler_confirmation and not (settings.DEBUG or est_super):
                raise PermissionDenied(
                    "La confirmation simulée est réservée à l'environnement de développement ou de test."
                )
            tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
            prix_usd = float(
                (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
            )
            _, _, prix_net, _ = _appliquer_code_promo_et_calculer(prix_usd, code_promo, offre, incrementer=False)
            calcul = calculer_montant_paiement_saas(prix_net, moyen["id"])
            champs_paiement_saas = {
                **calcul,
                "date_paiement_saas": timezone.now().isoformat(),
            }
            reference_paiement = ref_paiement_saisie[:120]
            date_fin_essai = None
            statut_abo_initial = "PAYE" if simuler_confirmation else "EN_ATTENTE_PAIEMENT"
            paiement_initial_args = (
                offre,
                moyen["id"],
                reference_paiement,
                simuler_confirmation,
                code_promo,
                idempotency_key,
            )

    donnees_etab_norm = {
        **donnees_etab,
        "id": etab_id,
        "statut": "ACTIF",
        "offre_saas": offre,
        "statut_abonnement_saas": statut_abo_initial,
        "date_fin_essai_saas": date_fin_essai,
        "reference_paiement_saas": reference_paiement,
        **champs_paiement_saas,
    }

    serializer_etab = EtablissementSerializer(data=donnees_etab_norm)
    serializer_etab.is_valid(raise_exception=True)

    courriel_fondateur = str(donnees_fondateur.get("courriel") or donnees_etab.get("courriel") or "").strip()
    try:
        courriel_fondateur = valider_courriel(courriel_fondateur)
    except ValueError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    courriel_lower = courriel_fondateur.lower()
    utilisateur_connecte = request.user if request.user and request.user.is_authenticated else None

    rattache_courant = bool(
        utilisateur_connecte
        and courriel_lower == utilisateur_connecte.courriel.lower()
    )
    utilisateur_existant = (
        utilisateur_connecte
        if rattache_courant and utilisateur_connecte is not None
        else Utilisateur.objects.filter(courriel__iexact=courriel_lower).first()
    )
    rattache_compte_existant = False

    if rattache_courant and utilisateur_connecte is not None:
        proprietaire = utilisateur_connecte
        rattache_compte_existant = True
        champs_maj_proprio: list[str] = []
        nom_fondateur_maj = str(
            donnees_fondateur.get("nom_complet") or donnees_etab.get("nom_direction") or ""
        ).strip()[:160]
        if len(nom_fondateur_maj) >= 2 and nom_fondateur_maj != proprietaire.nom_complet:
            proprietaire.nom_complet = nom_fondateur_maj
            proprietaire.initiales_avatar = (
                "".join(part[0].upper() for part in nom_fondateur_maj.split()[:2])
                or proprietaire.initiales_avatar
            )
            champs_maj_proprio.extend(["nom_complet", "initiales_avatar"])

        tel_fondateur_saisi = str(donnees_fondateur.get("telephone") or "").strip()[:40]
        tel_etab_valide = str(serializer_etab.validated_data.get("telephone") or "").strip()[:40]
        tel_cible = tel_fondateur_saisi or (tel_etab_valide if not proprietaire.telephone else "")
        if tel_cible and (not proprietaire.telephone or tel_fondateur_saisi):
            if proprietaire.telephone != tel_cible:
                proprietaire.telephone = tel_cible
                champs_maj_proprio.append("telephone")

        ville_etab = str(serializer_etab.validated_data.get("ville") or "").strip()[:120]
        if ville_etab and not proprietaire.ville:
            proprietaire.ville = ville_etab
            champs_maj_proprio.append("ville")

        pays_etab = str(serializer_etab.validated_data.get("nom_pays") or "").strip()[:120]
        if pays_etab and not proprietaire.pays:
            proprietaire.pays = pays_etab
            champs_maj_proprio.append("pays")

        if champs_maj_proprio:
            proprietaire.save(update_fields=list(dict.fromkeys(champs_maj_proprio)))
    elif est_super and utilisateur_existant is not None:
        proprietaire = utilisateur_existant
        rattache_compte_existant = True
    else:
        if utilisateur_existant is not None:
            return Response(
                {
                    "detail": (
                        "Ce courriel administrateur est déjà rattaché à un compte existant. "
                        "Connectez-vous d'abord avec ce compte pour créer et rattacher un établissement."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        mot_de_passe = str(donnees_fondateur.get("mot_de_passe") or "").strip()
        if len(mot_de_passe) < 8:
            return Response(
                {"detail": "Le mot de passe du compte administrateur doit contenir au moins 8 caractères."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(mot_de_passe)
        except DjangoValidationError as exc:
            return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        nom_fondateur = str(
            donnees_fondateur.get("nom_complet") or donnees_etab.get("nom_direction") or ""
        ).strip()
        if len(nom_fondateur) < 2:
            return Response(
                {"detail": "Le nom complet du responsable est requis (minimum 2 caractères)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        initiales = "".join(part[0].upper() for part in nom_fondateur.split()[:2]) or "DR"
        proprietaire = Utilisateur.objects.create_user(
            courriel=courriel_fondateur,
            password=mot_de_passe,
            nom_complet=nom_fondateur,
            telephone=str(donnees_fondateur.get("telephone") or serializer_etab.validated_data["telephone"]),
            ville=str(serializer_etab.validated_data.get("ville") or "")[:120],
            pays=str(serializer_etab.validated_data.get("nom_pays") or "")[:120],
            initiales_avatar=initiales,
        )

    etablissement = serializer_etab.save(proprietaire=proprietaire)

    if paiement_initial_args:
        o_p, m_p, r_p, s_p, c_p, cle_p = paiement_initial_args
        _enregistrer_paiement_saas_et_facture(
            etab=etablissement,
            offre=o_p,
            code_moyen=m_p,
            reference=r_p,
            utilisateur=proprietaire,
            simuler_confirmation=s_p,
            code_promo=c_p,
            idempotency_key=cle_p,
        )

    AffiliationEtablissement.objects.get_or_create(
        utilisateur=proprietaire,
        etablissement=etablissement,
        defaults={
            "id_role": "DIRECTEUR",
            "fonction_locale": etablissement.titre_direction,
        },
    )

    unites_creees: dict[str, UniteAcademique] = {}
    for idx, unite_data in enumerate(unites_initiales):
        frais_sco = float(unite_data.get("frais_scolarite_htg", 0))
        frais_ins = float(unite_data.get("frais_inscription_htg", 0))
        capacite = int(unite_data.get("capacite", 35))
        if frais_sco < 0 or frais_ins < 0 or capacite < 1:
            raise ValidationError({"detail": "Les frais doivent être positifs et la capacité >= 1."})
        unite = UniteAcademique.objects.create(
            id=f"u-{etablissement.id}-{idx}-{secrets.token_hex(2)}",
            id_etablissement=etablissement,
            code=str(unite_data.get("code") or f"U-{idx + 1:02d}"),
            nom=str(unite_data.get("nom") or "Unité initiale"),
            categorie=str(unite_data.get("categorie") or etablissement.type),
            niveau_ou_duree=str(unite_data.get("niveau_ou_duree") or "Annuel"),
            capacite=capacite,
            frais_scolarite_htg=frais_sco,
            frais_inscription_htg=frais_ins,
            repartition_facturation=str(unite_data.get("repartition_facturation") or "Par période"),
            responsable_nom=str(unite_data.get("responsable_nom") or proprietaire.nom_complet),
        )
        unites_creees[str(unite_data.get("id") or unite.id)] = unite

    for idx, elem_data in enumerate(elements_initiaux):
        unite_ref = unites_creees.get(str(elem_data.get("id_unite") or ""))
        if not unite_ref:
            continue
        ElementPedagogique.objects.create(
            id=f"pi-{etablissement.id}-{idx}-{secrets.token_hex(2)}",
            id_etablissement=etablissement,
            id_unite=unite_ref,
            code=str(elem_data.get("code") or f"MOD-{idx + 1:02d}"),
            nom=str(elem_data.get("nom") or "Module fondamental"),
            nature=str(elem_data.get("nature") or "MATIERE"),
            coefficient_ou_credits=float(elem_data.get("coefficient_ou_credits", 1)),
            volume_horaire_total=int(elem_data.get("volume_horaire_total", 30)),
            libelle_periode=str(elem_data.get("libelle_periode") or etablissement.libelle_periode_courante),
        )

    EvenementCalendrierAcademique.objects.create(
        id=f"cal-init-{etablissement.id}-1",
        id_etablissement=etablissement,
        type="PERIODE",
        titre=etablissement.libelle_periode_courante,
        date_debut="2026-09-14",
        concerne_unites="Tout l’établissement",
    )

    enregistrer_audit(
        etablissement_id=etablissement.id,
        utilisateur=proprietaire,
        role="DIRECTEUR",
        action=f"Création initiale de l'établissement ({etablissement.offre_saas})",
        cible=etablissement.nom,
        categorie="CONFIG",
    )

    if not rattache_compte_existant:
        nom_plateforme = config.nom_plateforme.strip() or "Klasik ERP"
        libelle_offre = "Gratuit limité" if etablissement.offre_saas == "Gratuit" else etablissement.offre_saas
        date_fin_essai_email = (
            etablissement.date_fin_essai_saas.isoformat()
            if etablissement.date_fin_essai_saas
            else ""
        )
        etat_espace = (
            "est désormais prêt à l'emploi."
            if etablissement.offre_saas == "Gratuit"
            else f"a été créé avec la formule {libelle_offre}."
        )
        message_bienvenue = (
            f"Bonjour {proprietaire.nom_complet},\n\n"
            f"Merci d'avoir créé « {etablissement.nom} » sur {nom_plateforme}. "
            f"Votre espace comptable ({libelle_offre}) {etat_espace}\n"
        )
        if date_fin_essai_email:
            message_bienvenue += (
                f"Rappel : votre période d'essai ({libelle_offre}) arrive à échéance "
                f"le {date_fin_essai_email}.\n"
            )
        message_bienvenue += (
            "\nVous pouvez consulter ou modifier votre formule à tout moment depuis "
            "Forfait & abonnement."
        )

        def envoyer_courriel_bienvenue() -> None:
            try:
                send_mail(
                    f"Bienvenue sur {nom_plateforme}",
                    message_bienvenue,
                    None,
                    [proprietaire.courriel],
                    fail_silently=False,
                )
            except Exception:
                logger.exception(
                    "Échec de l’envoi du courriel de bienvenue à %s pour l’établissement %s.",
                    proprietaire.courriel,
                    etablissement.id,
                )

        transaction.on_commit(envoyer_courriel_bienvenue)

    proprietaire = Utilisateur.objects.prefetch_related("affiliations").get(pk=proprietaire.pk)
    etabs_affilies = Etablissement.objects.filter(
        affiliations_utilisateurs__utilisateur=proprietaire,
        est_supprime=False,
    ).distinct()
    payload = {
        "etablissement": EtablissementSerializer(etablissement).data,
        "id_proprietaire": proprietaire.id,
        "utilisateur": UtilisateurSerializer(proprietaire).data,
        "etablissements": EtablissementSerializer(etabs_affilies, many=True).data,
    }
    if not utilisateur_connecte and not rattache_compte_existant:
        refresh = RefreshToken.for_user(proprietaire)
        payload["access"] = str(refresh.access_token)
        reponse = Response(payload, status=status.HTTP_201_CREATED)
        _attacher_cookies_jwt(reponse, refresh)
        return reponse

    return Response(payload, status=status.HTTP_201_CREATED)
