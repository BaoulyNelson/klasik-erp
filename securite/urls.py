"""Routes DRF sécurité, audit, fichiers et RGPD."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from securite.views import (
    ConsentementRgpdViewSet,
    DemandeRgpdViewSet,
    JournalAuditViewSet,
    LotImportationViewSet,
    telecharger_fichier_tenant_vue,
    televerser_fichier_tenant_vue,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/audit", JournalAuditViewSet, basename="audit")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/rgpd-consentements", ConsentementRgpdViewSet, basename="rgpd-consentements")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/rgpd-demandes", DemandeRgpdViewSet, basename="rgpd-demandes")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/importations", LotImportationViewSet, basename="importations")

urlpatterns = [
    path(
        "etablissements/<str:id_etablissement>/fichiers/",
        televerser_fichier_tenant_vue,
        name="tenant-fichier-upload",
    ),
    path(
        "fichiers/<uuid:id_fichier>/",
        telecharger_fichier_tenant_vue,
        name="tenant-fichier-download",
    ),
    path("", include(router.urls)),
]
