"""Routes URL pour établissements et console plateforme."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from etablissements.views import (
    EtablissementsAffiliesViewSet,
    PlateformeEtablissementsViewSet,
    PlateformeUtilisateursViewSet,
    configuration_plateforme_vue,
    creer_etablissement_complet_vue,
)

router_etablissements = DefaultRouter()
router_etablissements.register(r"etablissements", EtablissementsAffiliesViewSet, basename="etablissements")

router_plateforme = DefaultRouter()
router_plateforme.register(
    r"plateforme/etablissements",
    PlateformeEtablissementsViewSet,
    basename="plateforme-etablissements",
)
router_plateforme.register(
    r"plateforme/utilisateurs",
    PlateformeUtilisateursViewSet,
    basename="plateforme-utilisateurs",
)

urlpatterns = [
    path("plateforme/config/", configuration_plateforme_vue, name="plateforme-config"),
    path("etablissements/creer-complet/", creer_etablissement_complet_vue, name="etablissements-creer-complet"),
    path("", include(router_etablissements.urls)),
    path("", include(router_plateforme.urls)),
]
