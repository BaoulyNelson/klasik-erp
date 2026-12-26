"""Routes scolarité scoped par établissement."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from scolarite.views import (
    ApprenantViewSet,
    AttributionBadgeViewSet,
    InscriptionViewSet,
    PartenaireStageViewSet,
    PersonnelEnseignantViewSet,
    SoutenanceMemoireViewSet,
    UniteViewSet,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/unites", UniteViewSet, basename="unites")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/apprenants", ApprenantViewSet, basename="apprenants")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/inscriptions", InscriptionViewSet, basename="inscriptions")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/enseignants", PersonnelEnseignantViewSet, basename="enseignants")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/partenaires", PartenaireStageViewSet, basename="partenaires")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/soutenances", SoutenanceMemoireViewSet, basename="soutenances")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/badges", AttributionBadgeViewSet, basename="badges")

urlpatterns = [path("", include(router.urls))]
