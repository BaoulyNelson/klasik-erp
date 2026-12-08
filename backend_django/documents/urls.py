"""Routes documents."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from documents.views import DocumentOfficielViewSet, verifier_document_public_vue

router = DefaultRouter()
router.register(r"etablissements/(?P<id_etablissement>[^/.]+)/documents", DocumentOfficielViewSet, basename="documents")

urlpatterns = [
    path("documents/verifier/", verifier_document_public_vue, name="verifier-document-public"),
    path("", include(router.urls)),
]
