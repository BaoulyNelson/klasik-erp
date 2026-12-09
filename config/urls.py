"""Routage HTTP principal du backend Django Klasik ERP."""
from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from django.views.generic.base import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny, IsAuthenticated

URL_FRONTEND_ACCUEIL = f"{settings.FRONTEND_URL}/?source=admin"
admin.site.site_url = URL_FRONTEND_ACCUEIL
admin.site.site_header = "Klasik ERP"
admin.site.site_title = "Klasik ERP"
admin.site.index_title = "Administration de la plateforme"

_docs_permissions = (
    [AllowAny]
    if (settings.DEBUG or getattr(settings, "EXPOSE_API_DOCS", False))
    else [IsAuthenticated]
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", RedirectView.as_view(url=URL_FRONTEND_ACCUEIL, permanent=False), name="site-home"),
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=_docs_permissions), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=_docs_permissions),
        name="swagger-ui",
    ),
    path("api/", include("api.urls")),
]
