"""Routes DRF sécurité, audit et RGPD."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from securite.views import (
    ConsentementRgpdViewSet,
    DemandeRgpdViewSet,
    JournalAuditViewSet,
    LotImportationViewSet,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/audit", JournalAuditViewSet, basename="audit")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/rgpd-consentements", ConsentementRgpdViewSet, basename="rgpd-consentements")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/rgpd-demandes", DemandeRgpdViewSet, basename="rgpd-demandes")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/importations", LotImportationViewSet, basename="importations")

urlpatterns = [path("", include(router.urls))]
