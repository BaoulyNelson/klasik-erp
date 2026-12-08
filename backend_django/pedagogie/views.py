"""ViewSets pédagogie avec permissions granulaires par action."""
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from api.mixins import TenantScopedViewSetMixin
from api.permissions import utilisateur_a_permission_etablissement
from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)
from pedagogie.serializers import (
    CreneauEmploiDuTempsSerializer,
    ElementPedagogiqueSerializer,
    EntreeCahierTextesSerializer,
    EvenementCalendrierSerializer,
    NoteEvaluationSerializer,
    PresenceEnregistreeSerializer,
)


class ElementPedagogiqueViewSet(TenantScopedViewSetMixin):
    queryset = ElementPedagogique.objects.all()
    serializer_class = ElementPedagogiqueSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "parametres:gerer"


class NoteEvaluationViewSet(TenantScopedViewSetMixin):
    queryset = NoteEvaluation.objects.all()
    serializer_class = NoteEvaluationSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:noter"

    @action(detail=True, methods=["post"])
    def verrouiller(self, request, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        if not utilisateur_a_permission_etablissement(request.user, etab_id, "pedagogie:verrouiller"):
            raise PermissionDenied("Permission pedagogie:verrouiller requise.")
        note = self.get_object()
        note.verrouillee = True
        note.save(update_fields=["verrouillee"])
        return Response(NoteEvaluationSerializer(note).data)


class PresenceViewSet(TenantScopedViewSetMixin):
    queryset = PresenceEnregistree.objects.all()
    serializer_class = PresenceEnregistreeSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:appel"


class CreneauEmploiDuTempsViewSet(TenantScopedViewSetMixin):
    queryset = CreneauEmploiDuTemps.objects.all()
    serializer_class = CreneauEmploiDuTempsSerializer
    permission_lecture = "emplois_du_temps:voir"
    permission_ecriture = "emplois_du_temps:gerer"

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx


class CahierTextesViewSet(TenantScopedViewSetMixin):
    queryset = EntreeCahierTextes.objects.all()
    serializer_class = EntreeCahierTextesSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "pedagogie:noter"


class EvenementCalendrierViewSet(TenantScopedViewSetMixin):
    queryset = EvenementCalendrierAcademique.objects.all()
    serializer_class = EvenementCalendrierSerializer
    permission_lecture = "pedagogie:voir"
    permission_ecriture = "parametres:gerer"
