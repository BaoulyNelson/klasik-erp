"""Vues API pour la gestion multi-tenant des établissements et la console plateforme."""
import secrets
import time
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import MethodNotAllowed, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle

from rest_framework_simplejwt.tokens import RefreshToken

from api.permissions import EstSuperAdminPlateforme, utilisateur_a_permission_etablissement
from api.validators import valider_courriel
from comptes.models import AffiliationEtablissement, Utilisateur
from comptes.serializers import (
    ModificationUtilisateurPlateformeSerializer,
    UtilisateurPlateformeSerializer,
    UtilisateurSerializer,
)
from comptes.views import _attacher_cookies_jwt
from etablissements.models import (
    CompteBancaire,
    ConfigurationPlateforme,
    Etablissement,
    tarifs_forfaits_saas_defaut,
)
from etablissements.paiements_saas import (
    calculer_montant_paiement_saas,
    resoudre_moyen_paiement_saas,
)
from etablissements.serializers import (
    CompteBancaireSerializer,
    ConfigurationPlateformeSerializer,
    EtablissementParametresTenantSerializer,
    EtablissementPlateformeSerializer,
    EtablissementSerializer,
)
from pedagogie.models import ElementPedagogique, EvenementCalendrierAcademique
from scolarite.models import UniteAcademique
from securite.services import enregistrer_audit


class ThrottleCreationEtab(AnonRateThrottle):
    scope = "tenant_create"


@api_view(["GET", "PATCH"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def configuration_plateforme_vue(request):
    config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
    if request.method == "GET":
        return Response(ConfigurationPlateformeSerializer(config).data)

    if not request.user or not request.user.is_authenticated or not (
        request.user.est_super_admin_plateforme or request.user.is_superuser
    ):
        raise PermissionDenied("Seul le Super-admin Plateforme peut modifier la marque blanche.")

    serializer = ConfigurationPlateformeSerializer(config, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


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
    """Gestion globale des comptes utilisateurs réservée au Super-admin Plateforme."""

    serializer_class = UtilisateurPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_queryset(self):
        return Utilisateur.objects.prefetch_related("affiliations").order_by(
            "nom_complet", "courriel"
        )

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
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

        if champs_maj:
            cible.save(update_fields=list(dict.fromkeys(champs_maj)))
            _enregistrer_audit_plateforme(
                request.user,
                cible,
                "Mise à jour utilisateur global (Console SaaS)",
            )
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="basculer-actif")
    def basculer_actif(self, request, *args, **kwargs):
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
            "Réactivation compte global (Console SaaS)"
            if cible.est_actif
            else "Suspension compte global (Console SaaS)",
        )
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="basculer-2fa")
    def basculer_2fa(self, request, *args, **kwargs):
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
        _enregistrer_audit_plateforme(
            request.user,
            cible,
            "Réinitialisation mot de passe global (Console SaaS)",
        )
        return Response(UtilisateurPlateformeSerializer(cible).data)

    @action(detail=True, methods=["post"], url_path="debloquer")
    def debloquer(self, request, *args, **kwargs):
        cible: Utilisateur = self.get_object()
        cible.tentatives_connexion_echouees = 0
        cible.verrouille_jusqua = None
        cible.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])
        _enregistrer_audit_plateforme(
            request.user,
            cible,
            "Déblocage compte global (Console SaaS)",
        )
        return Response(UtilisateurPlateformeSerializer(cible).data)


class EtablissementsAffiliesViewSet(viewsets.ModelViewSet):
    """Expose uniquement les établissements réellement affiliés à l'utilisateur connecté."""

    serializer_class = EtablissementParametresTenantSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        return Etablissement.objects.filter(
            affiliations_utilisateurs__utilisateur=self.request.user
        ).distinct()

    def create(self, request, *args, **kwargs):
        raise MethodNotAllowed(request.method)

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        etab: Etablissement = self.get_object()
        if not utilisateur_a_permission_etablissement(request.user, etab.id, "parametres:gerer"):
            raise PermissionDenied("Permission parametres:gerer requise.")
        if etab.statut == "SUSPENDU" and not getattr(request.user, "est_super_admin_plateforme", False):
            raise PermissionDenied("Cet établissement est actuellement suspendu.")

        serializer = self.get_serializer(etab, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        extra_updates: dict = {}
        nouvelle_offre = serializer.validated_data.get("offre_saas")
        ref_paiement = serializer.validated_data.get("reference_paiement_saas")
        if nouvelle_offre == "Gratuit":
            extra_updates["statut_abonnement_saas"] = "GRATUIT"
            extra_updates["date_fin_essai_saas"] = None
        elif nouvelle_offre and nouvelle_offre != etab.offre_saas:
            if etab.date_fin_essai_saas is None and etab.statut_abonnement_saas in {"GRATUIT", "ESSAI_14J"}:
                extra_updates["statut_abonnement_saas"] = "ESSAI_14J"
                extra_updates["date_fin_essai_saas"] = timezone.localdate() + timedelta(days=14)
            else:
                extra_updates["statut_abonnement_saas"] = "EN_ATTENTE_PAIEMENT"

        if ref_paiement and str(ref_paiement).strip():
            # La confirmation réelle PAYE reste exclusivement validée par la console Super-Admin Plateforme
            extra_updates["statut_abonnement_saas"] = "EN_ATTENTE_PAIEMENT"
            code_moyen = serializer.validated_data.get("moyen_paiement_saas") or etab.moyen_paiement_saas
            moyen = resoudre_moyen_paiement_saas(code_moyen)
            if moyen:
                config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
                tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
                offre_cible = nouvelle_offre or etab.offre_saas
                prix_usd = float(
                    (tarifs.get(offre_cible) or tarifs_forfaits_saas_defaut().get(offre_cible) or {}).get(
                        "prix_mensuel_usd", 0
                    )
                )
                extra_updates.update(calculer_montant_paiement_saas(prix_usd, moyen["id"]))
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

        config, _ = ConfigurationPlateforme.objects.get_or_create(pk=1)
        tarifs = config.tarifs_forfaits_usd or tarifs_forfaits_saas_defaut()
        prix_usd = float(
            (tarifs.get(offre) or tarifs_forfaits_saas_defaut().get(offre) or {}).get("prix_mensuel_usd", 0)
        )
        calcul = calculer_montant_paiement_saas(prix_usd, moyen["id"])

        etab.offre_saas = offre
        etab.reference_paiement_saas = reference[:120]
        etab.moyen_paiement_saas = calcul["moyen_paiement_saas"]
        etab.devise_paiement_saas = calcul["devise_paiement_saas"]
        etab.taux_change_paiement_saas = calcul["taux_change_paiement_saas"]
        etab.montant_paiement_saas = calcul["montant_paiement_saas"]
        etab.coordonnees_paiement_saas = calcul["coordonnees_paiement_saas"]
        etab.date_paiement_saas = timezone.now()
        etab.date_fin_essai_saas = None
        etab.statut_abonnement_saas = "PAYE" if simuler_confirmation else "EN_ATTENTE_PAIEMENT"
        etab.save(
            update_fields=[
                "offre_saas",
                "reference_paiement_saas",
                "moyen_paiement_saas",
                "devise_paiement_saas",
                "taux_change_paiement_saas",
                "montant_paiement_saas",
                "coordonnees_paiement_saas",
                "date_paiement_saas",
                "date_fin_essai_saas",
                "statut_abonnement_saas",
                "modifie_le",
            ]
        )

        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="parametres:gerer",
            action=f"Confirmation paiement SaaS ({moyen['nom']} · {etab.statut_abonnement_saas})",
            cible=f"{etab.nom_court} · {etab.reference_paiement_saas}",
            categorie="FINANCE",
        )
        return Response(EtablissementSerializer(etab).data)


class PlateformeEtablissementsViewSet(viewsets.ModelViewSet):
    """Console de supervision SaaS strictement réservée au Super-admin Plateforme."""

    queryset = Etablissement.objects.all()
    serializer_class = EtablissementPlateformeSerializer
    permission_classes = [EstSuperAdminPlateforme]

    @action(detail=True, methods=["post"])
    def basculer_statut(self, request, pk=None):
        etab = self.get_object()
        etab.statut = "SUSPENDU" if etab.statut == "ACTIF" else "ACTIF"
        etab.save(update_fields=["statut", "modifie_le"])
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=request.user,
            role="SUPER_ADMIN",
            action=f"Basculement statut établissement ({etab.statut})",
            cible=etab.nom_court,
            categorie="CONFIG",
        )
        return Response(EtablissementPlateformeSerializer(etab).data)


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

    donnees_etab = dict(request.data.get("etablissement") or {})
    donnees_fondateur = request.data.get("fondateur") or {}
    unites_initiales = request.data.get("unites") or []
    elements_initiaux = request.data.get("elements") or []
    rattacher_compte_courant = bool(request.data.get("rattacher_compte_courant", False))
    simuler_confirmation = bool(request.data.get("simuler_confirmation", False))

    etab_id = f"etb-{int(time.time() * 1000)}-{secrets.token_hex(3)}"
    offre = str(donnees_etab.get("offre_saas") or "Gratuit")
    if offre not in {"Gratuit", "Essentiel", "Croissance", "Institutionnel"}:
        offre = "Gratuit"

    statut_abo_initial = "GRATUIT" if offre == "Gratuit" else "ESSAI_14J"
    date_fin_essai = None if offre == "Gratuit" else (timezone.localdate() + timedelta(days=14)).isoformat()
    reference_paiement = ""
    champs_paiement_saas: dict = {
        "moyen_paiement_saas": "",
        "devise_paiement_saas": "",
        "taux_change_paiement_saas": None,
        "montant_paiement_saas": None,
        "coordonnees_paiement_saas": "",
        "date_paiement_saas": None,
    }

    code_moyen_saisi = str(donnees_etab.get("moyen_paiement_saas") or "").strip()
    ref_paiement_saisie = str(donnees_etab.get("reference_paiement_saas") or "").strip()

    if offre != "Gratuit" and (code_moyen_saisi or ref_paiement_saisie):
        moyen = resoudre_moyen_paiement_saas(code_moyen_saisi)
        if not moyen:
            raise ValidationError({"etablissement": {"moyen_paiement_saas": "Moyen de paiement SaaS invalide."}})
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
        calcul = calculer_montant_paiement_saas(prix_usd, moyen["id"])
        champs_paiement_saas = {
            **calcul,
            "date_paiement_saas": timezone.now().isoformat(),
        }
        reference_paiement = ref_paiement_saisie[:120]
        date_fin_essai = None
        statut_abo_initial = "PAYE" if simuler_confirmation else "EN_ATTENTE_PAIEMENT"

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
        and (
            (not est_super and courriel_lower == utilisateur_connecte.courriel.lower())
            or (est_super and rattacher_compte_courant and courriel_lower == utilisateur_connecte.courriel.lower())
        )
    )

    if rattache_courant and utilisateur_connecte is not None:
        proprietaire = utilisateur_connecte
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
    else:
        if Utilisateur.objects.filter(courriel__iexact=courriel_lower).exists():
            return Response(
                {"detail": "Ce courriel administrateur est déjà rattaché à un compte existant."},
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

    AffiliationEtablissement.objects.create(
        utilisateur=proprietaire,
        etablissement=etablissement,
        id_role="DIRECTEUR",
        fonction_locale=etablissement.titre_direction,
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

    etabs_affilies = Etablissement.objects.filter(
        affiliations_utilisateurs__utilisateur=proprietaire
    ).distinct()
    payload = {
        "etablissement": EtablissementSerializer(etablissement).data,
        "id_proprietaire": proprietaire.id,
        "utilisateur": UtilisateurSerializer(proprietaire).data,
        "etablissements": EtablissementSerializer(etabs_affilies, many=True).data,
    }
    if not utilisateur_connecte:
        refresh = RefreshToken.for_user(proprietaire)
        payload["access"] = str(refresh.access_token)
        reponse = Response(payload, status=status.HTTP_201_CREATED)
        _attacher_cookies_jwt(reponse, refresh)
        return reponse

    return Response(payload, status=status.HTTP_201_CREATED)
