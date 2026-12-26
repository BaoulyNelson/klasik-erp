"""Routes DRF Campus Numérique."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from campus_numerique.views import DevoirLmsViewSet, RemiseDevoirLmsViewSet, RessourceLmsViewSet

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/lms-ressources", RessourceLmsViewSet, basename="lms-ressources")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/lms-devoirs", DevoirLmsViewSet, basename="lms-devoirs")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/lms-remises", RemiseDevoirLmsViewSet, basename="lms-remises")

urlpatterns = [path("", include(router.urls))]
