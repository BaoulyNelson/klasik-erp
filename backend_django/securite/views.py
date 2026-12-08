"""ViewSets sécurité : journal d'audit (lecture seule), RGPD et importations."""
from api.mixins import TenantScopedViewSetMixin
from securite.models import ConsentementRgpd, DemandeRgpd, EntreeJournalAudit, LotImportation
from securite.serializers import (
    ConsentementRgpdSerializer,
    DemandeRgpdSerializer,
    EntreeJournalAuditSerializer,
    LotImportationSerializer,
)


class JournalAuditViewSet(TenantScopedViewSetMixin):
    queryset = EntreeJournalAudit.objects.all().order_by("-horodatage")
    serializer_class = EntreeJournalAuditSerializer
    permission_lecture = "audit:voir"
    permission_ecriture = "audit:voir"
    http_method_names = ["get", "head", "options"]


class ConsentementRgpdViewSet(TenantScopedViewSetMixin):
    queryset = ConsentementRgpd.objects.all()
    serializer_class = ConsentementRgpdSerializer
    permission_lecture = "rgpd:gerer"
    permission_ecriture = "rgpd:gerer"


class DemandeRgpdViewSet(TenantScopedViewSetMixin):
    queryset = DemandeRgpd.objects.all()
    serializer_class = DemandeRgpdSerializer
    permission_lecture = "rgpd:gerer"
    permission_ecriture = "rgpd:gerer"


class LotImportationViewSet(TenantScopedViewSetMixin):
    queryset = LotImportation.objects.all().order_by("-importe_le")
    serializer_class = LotImportationSerializer
    permission_lecture = "importations:gerer"
    permission_ecriture = "importations:gerer"
