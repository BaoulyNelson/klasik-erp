"""Routes DRF pour l'application pedagogie."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from pedagogie.views import (
    CahierTextesViewSet,
    CreneauEmploiDuTempsViewSet,
    ElementPedagogiqueViewSet,
    EvenementCalendrierViewSet,
    NoteEvaluationViewSet,
    PresenceViewSet,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/elements", ElementPedagogiqueViewSet, basename="elements")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/notes", NoteEvaluationViewSet, basename="notes")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/presences", PresenceViewSet, basename="presences")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/emplois-du-temps", CreneauEmploiDuTempsViewSet, basename="emplois-du-temps")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/cahiers-textes", CahierTextesViewSet, basename="cahiers-textes")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/calendrier", EvenementCalendrierViewSet, basename="calendrier")

urlpatterns = [path("", include(router.urls))]
