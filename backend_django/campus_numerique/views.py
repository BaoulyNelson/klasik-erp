"""ViewSets Campus Numérique / LMS."""
from api.mixins import TenantScopedViewSetMixin
from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms
from campus_numerique.serializers import (
    DevoirLmsSerializer,
    RemiseDevoirLmsSerializer,
    RessourceLmsSerializer,
)


class RessourceLmsViewSet(TenantScopedViewSetMixin):
    queryset = RessourcePedagogiqueLms.objects.all()
    serializer_class = RessourceLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "pedagogie:noter"


class DevoirLmsViewSet(TenantScopedViewSetMixin):
    queryset = DevoirLms.objects.all()
    serializer_class = DevoirLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "pedagogie:noter"


class RemiseDevoirLmsViewSet(TenantScopedViewSetMixin):
    queryset = RemiseDevoirLms.objects.all()
    serializer_class = RemiseDevoirLmsSerializer
    permission_lecture = "campus_numerique:voir"
    permission_ecriture = "campus_numerique:voir"
