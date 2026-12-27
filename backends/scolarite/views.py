"""ViewSets scolarité avec isolation multi-tenant, quotas SaaS, capacité d'unité et RBAC."""
from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from etablissements.models import (
    ConfigurationPlateforme,
    Etablissement,
    tarifs_forfaits_saas_defaut,
)
from scolarite.models import (
    Apprenant,
    AttributionBadge,
    InscriptionApprenant,
    PartenaireStage,
    PersonnelEnseignant,
    SoutenanceMemoire,
    UniteAcademique,
)
from scolarite.serializers import (
    ApprenantSerializer,
    AttributionBadgeSerializer,
    InscriptionApprenantSerializer,
    PartenaireStageSerializer,
    PersonnelEnseignantSerializer,
    SoutenanceMemoireSerializer,
    UniteAcademiqueSerializer,
)
from securite.services import enregistrer_audit

def _verifier_abonnement_et_quota_apprenants(etab: Etablissement, verifier_quota: bool = True) -> None:
    if etab.statut == "SUSPENDU":
        raise PermissionDenied("Cet établissement est actuellement suspendu.")
    acces_limite_dans_le_temps = (
        etab.statut_abonnement_saas == "ESSAI_14J" or etab.offre_saas == "Gratuit"
    )
    if acces_limite_dans_le_temps and etab.date_fin_essai_saas:
        if timezone.localdate() > etab.date_fin_essai_saas:
            configuration = ConfigurationPlateforme.objects.filter(pk=1).first()
            try:
                duree_essai = int(
                    (configuration.parametres_systeme or {}).get("duree_essai_jours", 14)
                ) if configuration else 14
            except (TypeError, ValueError):
                duree_essai = 14
            duree_bornee = max(1, min(90, duree_essai))
            message_expiration = (
                f"L'accès gratuit de {duree_bornee} jours est expiré."
                if etab.offre_saas == "Gratuit"
                else f"La période d'essai SaaS de {duree_bornee} jours est expirée."
            )
            raise PermissionDenied(f"{message_expiration} Régularisez l'abonnement dans Paramètres.")
    if verifier_quota:
        configuration = ConfigurationPlateforme.objects.filter(pk=1).only(
            "tarifs_forfaits_usd"
        ).first()
        tarifs = (
            configuration.tarifs_forfaits_usd
            if configuration
            else tarifs_forfaits_saas_defaut()
        )
        definition_forfait = tarifs.get(etab.offre_saas) if isinstance(tarifs, dict) else None
        if not isinstance(definition_forfait, dict) or "quota_apprenants" not in definition_forfait:
            raise ValidationError({"quota": "La configuration du forfait est invalide."})
        quota = definition_forfait["quota_apprenants"]
        if quota is not None and (type(quota) is not int or quota < 1):
            raise ValidationError({"quota": "La configuration du quota est invalide."})
        if quota is not None and etab.apprenants.count() >= quota:
            raise ValidationError(
                {
                    "quota": f"Quota du forfait {etab.offre_saas} atteint ({quota} apprenants maximum)."
                }
            )


class UniteViewSet(TenantScopedViewSetMixin):
    queryset = UniteAcademique.objects.all()
    serializer_class = UniteAcademiqueSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "parametres:gerer"


class ApprenantViewSet(TenantScopedViewSetMixin):
    queryset = Apprenant.objects.all()
    serializer_class = ApprenantSerializer
    permission_lecture = "apprenants:voir"
    permission_ecriture = "apprenants:gerer"
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab = Etablissement.objects.select_for_update().get(id=self.obtenir_id_etablissement_courant())
        _verifier_abonnement_et_quota_apprenants(etab, verifier_quota=True)
        unite: UniteAcademique = serializer.validated_data["id_unite"]
        bourse = float(serializer.validated_data.get("pourcentage_bourse", 0.0) or 0.0)
        brut = float(unite.frais_scolarite_htg + unite.frais_inscription_htg)
        total_du = round(brut * (1.0 - bourse / 100.0), 2)
        apprenant = serializer.save(
            id_etablissement_id=etab.id,
            total_du_htg=serializer.validated_data.get("total_du_htg", total_du),
            total_paye_htg=0.0,
            statut_paiement="A_JOUR" if total_du <= 0 else "PARTIEL",
            moyenne_generale=0.0,
            taux_assiduite=100.0,
        )
        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=self.request.user,
            role="apprenants:gerer",
            action="Création dossier apprenant",
            cible=apprenant.matricule,
            categorie="ADMISSION",
        )

    def obtenir_permission_requise(self, request) -> str:
        if getattr(self, "action", None) == "anonymiser":
            return "rgpd:gerer"
        return super().obtenir_permission_requise(request)

    @action(detail=True, methods=["post"], url_path="anonymiser")
    @transaction.atomic
    def anonymiser(self, request, **kwargs):
        apprenant = self.get_object()
        etab_id = self.obtenir_id_etablissement_courant()
        etiquette = apprenant.id[-4:].upper()
        apprenant.prenom = "Anonyme"
        apprenant.nom = f"RGPD-{etiquette}"
        apprenant.telephone = "0000-0000"
        apprenant.courriel = ""
        apprenant.adresse = "Données effacées (Art. 17 RGPD)"
        apprenant.lieu_naissance = "Confidentiel"
        apprenant.tuteurs = []
        apprenant.statut = "SUSPENDU"
        apprenant.save(
            update_fields=[
                "prenom",
                "nom",
                "telephone",
                "courriel",
                "adresse",
                "lieu_naissance",
                "tuteurs",
                "statut",
            ]
        )
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="rgpd:gerer",
            action="Anonymisation RGPD (Droit à l'oubli Art. 17)",
            cible=apprenant.id,
            categorie="RBAC",
        )
        return Response(ApprenantSerializer(apprenant).data)

    def destroy(self, request, *args, **kwargs):
        apprenant = self.get_object()
        try:
            apprenant.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "Impossible de supprimer un dossier apprenant disposant d'inscriptions, "
                        "de paiements, de notes ou de documents officiels. Utilisez l'anonymisation RGPD."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class InscriptionViewSet(TenantScopedViewSetMixin):
    queryset = InscriptionApprenant.objects.all()
    serializer_class = InscriptionApprenantSerializer
    permission_lecture = "admissions:voir"
    permission_ecriture = "admissions:gerer"
    cloisonner_par_apprenant = True

    @transaction.atomic
    def perform_create(self, serializer):
        etab = Etablissement.objects.select_for_update().get(id=self.obtenir_id_etablissement_courant())
        type_ins = serializer.validated_data.get("type_inscription", "NOUVELLE")
        _verifier_abonnement_et_quota_apprenants(etab, verifier_quota=(type_ins == "NOUVELLE"))

        unite = UniteAcademique.objects.select_for_update().get(
            id=serializer.validated_data["id_unite"].id,
            id_etablissement_id=etab.id,
        )
        inscrits_actifs = Apprenant.objects.filter(
            id_etablissement_id=etab.id,
            id_unite=unite,
            statut__in=["ACTIF", "EN_STAGE", "REDOUBLANT"],
        ).count()
        if type_ins == "NOUVELLE" and inscrits_actifs >= unite.capacite:
            raise ValidationError(
                {"id_unite": f"Capacité maximale atteinte pour {unite.nom} ({unite.capacite} places)."}
            )

        bourse = float(serializer.validated_data.get("pourcentage_bourse", 0.0) or 0.0)
        montant_brut = round(float(unite.frais_scolarite_htg + unite.frais_inscription_htg), 2)
        montant_net = round(montant_brut * (1.0 - bourse / 100.0), 2)

        inscription = serializer.save(
            id_etablissement_id=etab.id,
            montant_brut_htg=montant_brut,
            montant_net_htg=montant_net,
        )

        apprenant = inscription.id_apprenant
        if inscription.statut_inscription == "VALIDEE":
            apprenant.id_unite = unite
            apprenant.libelle_niveau = inscription.libelle_niveau
            apprenant.pourcentage_bourse = bourse
            apprenant.total_du_htg = montant_net
            apprenant.statut_paiement = (
                "A_JOUR" if apprenant.total_paye_htg >= montant_net else "PARTIEL"
            )
            apprenant.save(
                update_fields=[
                    "id_unite",
                    "libelle_niveau",
                    "pourcentage_bourse",
                    "total_du_htg",
                    "statut_paiement",
                ]
            )

        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=self.request.user,
            role="admissions:gerer",
            action=f"Inscription {inscription.type_inscription} ({inscription.numero_inscription})",
            cible=apprenant.matricule,
            categorie="ADMISSION",
        )

    @transaction.atomic
    def perform_update(self, serializer):
        etab = Etablissement.objects.select_for_update().get(id=self.obtenir_id_etablissement_courant())
        instance = InscriptionApprenant.objects.select_for_update().get(pk=serializer.instance.pk)
        nouvelle_unite_ref = serializer.validated_data.get("id_unite", instance.id_unite)
        unite = UniteAcademique.objects.select_for_update().get(
            id=nouvelle_unite_ref.id,
            id_etablissement_id=etab.id,
        )
        nouveau_statut = serializer.validated_data.get("statut_inscription", instance.statut_inscription)
        if nouveau_statut == "VALIDEE" and (
            unite.id != instance.id_unite_id or instance.statut_inscription != "VALIDEE"
        ):
            inscrits_actifs = (
                Apprenant.objects.filter(
                    id_etablissement_id=etab.id,
                    id_unite=unite,
                    statut__in=["ACTIF", "EN_STAGE", "REDOUBLANT"],
                )
                .exclude(id=instance.id_apprenant_id)
                .count()
            )
            if inscrits_actifs >= unite.capacite:
                raise ValidationError(
                    {"id_unite": f"Capacité maximale atteinte pour {unite.nom} ({unite.capacite} places)."}
                )

        bourse = max(
            0.0,
            min(100.0, float(serializer.validated_data.get("pourcentage_bourse", instance.pourcentage_bourse) or 0.0)),
        )
        montant_brut = round(float(unite.frais_scolarite_htg + unite.frais_inscription_htg), 2)
        montant_net = round(montant_brut * (1.0 - bourse / 100.0), 2)

        inscription = serializer.save(
            montant_brut_htg=montant_brut,
            montant_net_htg=montant_net,
        )
        apprenant = Apprenant.objects.select_for_update().get(id=inscription.id_apprenant_id)
        if inscription.statut_inscription == "VALIDEE":
            apprenant.id_unite = unite
            apprenant.libelle_niveau = inscription.libelle_niveau
            apprenant.pourcentage_bourse = bourse
            apprenant.total_du_htg = montant_net
            if apprenant.total_du_htg <= 0 or apprenant.total_paye_htg >= apprenant.total_du_htg:
                apprenant.statut_paiement = "A_JOUR"
            elif apprenant.total_paye_htg > 0:
                apprenant.statut_paiement = "PARTIEL"
            else:
                apprenant.statut_paiement = "EN_RETARD"
            apprenant.save(
                update_fields=[
                    "id_unite",
                    "libelle_niveau",
                    "pourcentage_bourse",
                    "total_du_htg",
                    "statut_paiement",
                ]
            )

        enregistrer_audit(
            etablissement_id=etab.id,
            utilisateur=self.request.user,
            role="admissions:gerer",
            action=f"Modification inscription {inscription.numero_inscription}",
            cible=apprenant.matricule,
            categorie="ADMISSION",
        )

    @action(detail=True, methods=["post"])
    def annuler(self, request, **kwargs):
        inscription = self.get_object()
        motif = str(request.data.get("motif_statut") or "Annulée par la scolarité").strip()
        inscription.statut_inscription = "ANNULEE"
        inscription.motif_statut = motif
        inscription.save(update_fields=["statut_inscription", "motif_statut", "modifie_le"])
        enregistrer_audit(
            etablissement_id=self.obtenir_id_etablissement_courant(),
            utilisateur=request.user,
            role="admissions:gerer",
            action=f"Annulation inscription {inscription.numero_inscription}",
            cible=inscription.id_apprenant.matricule,
            categorie="ADMISSION",
        )
        return Response(InscriptionApprenantSerializer(inscription).data)

    @action(detail=True, methods=["post"])
    def archiver(self, request, **kwargs):
        inscription = self.get_object()
        motif = str(request.data.get("motif_statut") or "Archivée").strip()
        inscription.statut_inscription = "ARCHIVEE"
        inscription.motif_statut = motif
        inscription.save(update_fields=["statut_inscription", "motif_statut", "modifie_le"])
        return Response(InscriptionApprenantSerializer(inscription).data)

    def destroy(self, request, *args, **kwargs):
        """Supprime uniquement l'inscription sans supprimer ni l'apprenant ni son historique financier."""
        inscription = self.get_object()
        inscription.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PersonnelEnseignantViewSet(TenantScopedViewSetMixin):
    queryset = PersonnelEnseignant.objects.prefetch_related("unites_assignees", "elements_assignes").all()
    serializer_class = PersonnelEnseignantSerializer
    permission_lecture = "rh:voir"
    permission_ecriture = "rh:gerer"


class PartenaireStageViewSet(TenantScopedViewSetMixin):
    queryset = PartenaireStage.objects.all()
    serializer_class = PartenaireStageSerializer
    permission_lecture = "stages:voir"
    permission_ecriture = "stages:gerer"


class SoutenanceMemoireViewSet(TenantScopedViewSetMixin):
    queryset = SoutenanceMemoire.objects.all()
    serializer_class = SoutenanceMemoireSerializer
    permission_lecture = "stages:voir"
    permission_ecriture = "stages:gerer"
    cloisonner_par_apprenant = True


class AttributionBadgeViewSet(TenantScopedViewSetMixin):
    queryset = AttributionBadge.objects.all()
    serializer_class = AttributionBadgeSerializer
    permission_lecture = "badges:voir"
    permission_ecriture = "badges:gerer"
    cloisonner_par_apprenant = True
