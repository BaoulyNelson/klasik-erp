"""Routes DRF services annexes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from services_annexes.views import (
    AbonnementServiceViewSet,
    ArticleInventaireViewSet,
    DemandeCongeViewSet,
    EmpruntBibliothequeViewSet,
    FicheAncienEtudiantViewSet,
    IncidentDisciplineViewSet,
    LivreBibliothequeViewSet,
    PretMaterielViewSet,
    VisiteInfirmerieViewSet,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/livres", LivreBibliothequeViewSet, basename="livres")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/emprunts", EmpruntBibliothequeViewSet, basename="emprunts")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/infirmerie", VisiteInfirmerieViewSet, basename="infirmerie")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/discipline", IncidentDisciplineViewSet, basename="discipline")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/abonnements-services", AbonnementServiceViewSet, basename="abonnements-services")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/inventaire", ArticleInventaireViewSet, basename="inventaire")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/prets-materiels", PretMaterielViewSet, basename="prets-materiels")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/anciens", FicheAncienEtudiantViewSet, basename="anciens")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/conges", DemandeCongeViewSet, basename="conges")

urlpatterns = [path("", include(router.urls))]
