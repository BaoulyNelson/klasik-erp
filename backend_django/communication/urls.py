"""Routes DRF communication."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from communication.views import (
    ArticleActualiteViewSet,
    FilDiscussionViewSet,
    MessageCommunicationViewSet,
    NotificationSystemeViewSet,
)

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/communications", MessageCommunicationViewSet, basename="communications")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/actualites", ArticleActualiteViewSet, basename="actualites")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/messagerie", FilDiscussionViewSet, basename="messagerie")
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/notifications", NotificationSystemeViewSet, basename="notifications")

urlpatterns = [path("", include(router.urls))]
