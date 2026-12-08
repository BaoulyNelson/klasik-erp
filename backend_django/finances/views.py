"""ViewSets finances : paiements immuables, dépenses et paie."""
from api.mixins import TenantScopedViewSetMixin
from finances.models import BulletinPaie, DepenseEnregistree, PaiementEnregistre
from finances.serializers import (
    BulletinPaieSerializer,
    DepenseEnregistreeSerializer,
    PaiementEnregistreSerializer,
)


class PaiementViewSet(TenantScopedViewSetMixin):
    queryset = PaiementEnregistre.objects.all()
    serializer_class = PaiementEnregistreSerializer
    permission_lecture = "finances:voir"
    permission_ecriture = "finances:encaisser"
    # Les paiements encaissés sont comptablement immuables
    http_method_names = ["get", "post", "head", "options"]

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx


class DepenseViewSet(TenantScopedViewSetMixin):
    queryset = DepenseEnregistree.objects.all()
    serializer_class = DepenseEnregistreeSerializer
    permission_lecture = "finances:voir"
    permission_ecriture = "finances:gerer"


class BulletinPaieViewSet(TenantScopedViewSetMixin):
    queryset = BulletinPaie.objects.all()
    serializer_class = BulletinPaieSerializer
    permission_lecture = "rh:voir"
    permission_ecriture = "rh:gerer"

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        return ctx
