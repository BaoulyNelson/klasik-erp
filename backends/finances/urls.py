"""Routes DRF de l'application finances."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from finances.views import BulletinPaieViewSet, DepenseViewSet, PaiementViewSet

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/paiements", PaiementViewSet, basename="paiements")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/depenses", DepenseViewSet, basename="depenses")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/paies", BulletinPaieViewSet, basename="paies")

urlpatterns = [path("", include(router.urls))]
