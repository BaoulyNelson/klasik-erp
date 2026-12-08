"""ViewSets scolarité avec isolation multi-tenant, RBAC et cycle de vie sécurisé des inscriptions."""
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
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

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx


class InscriptionViewSet(TenantScopedViewSetMixin):
    queryset = InscriptionApprenant.objects.all()
    serializer_class = InscriptionApprenantSerializer
    permission_lecture = "admissions:voir"
    permission_ecriture = "admissions:gerer"

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx

    @action(detail=True, methods=["post"])
    def annuler(self, request, **kwargs):
        inscription = self.get_object()
        motif = str(request.data.get("motif_statut") or "Annulée par la scolarité").strip()
        inscription.statut_inscription = "ANNULEE"
        inscription.motif_statut = motif
        inscription.save(update_fields=["statut_inscription", "motif_statut", "modifie_le"])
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

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx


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


class AttributionBadgeViewSet(TenantScopedViewSetMixin):
    queryset = AttributionBadge.objects.all()
    serializer_class = AttributionBadgeSerializer
    permission_lecture = "badges:voir"
    permission_ecriture = "badges:gerer"
