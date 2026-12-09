"""Routage HTTP principal du backend Django Klasik ERP."""
from django.conf import settings
from django.contrib import admin
from django.http import HttpResponseRedirect
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny, IsAuthenticated

from comptes.views import revoquer_jeton_rafraichissement, supprimer_cookies_jwt
from config.context_processors import normaliser_code_langue_plateforme

URL_FRONTEND_ACCUEIL = f"{settings.FRONTEND_URL}/?source=admin"
admin.site.site_url = URL_FRONTEND_ACCUEIL
admin.site.site_header = "Klasik ERP"
admin.site.site_title = "Klasik ERP"
admin.site.index_title = "Administration de la plateforme"


def redirection_accueil_frontend(request):
    langue = (
        normaliser_code_langue_plateforme(request.GET.get("lang"))
        or normaliser_code_langue_plateforme(request.COOKIES.get("klasik_langue"))
        or (
            normaliser_code_langue_plateforme(request.session.get("klasik_langue"))
            if hasattr(request, "session")
            else None
        )
    )
    cible = f"{URL_FRONTEND_ACCUEIL}&lang={langue}" if langue else URL_FRONTEND_ACCUEIL
    return HttpResponseRedirect(cible)


def deconnexion_admin_synchronisee_vue(request):
    if request.method == "POST":
        revoquer_jeton_rafraichissement(request)
    reponse = admin.site.logout(request)
    if request.method == "POST":
        supprimer_cookies_jwt(reponse)
    return reponse


_docs_permissions = (
    [AllowAny]
    if (settings.DEBUG or getattr(settings, "EXPOSE_API_DOCS", False))
    else [IsAuthenticated]
)

urlpatterns = [
    path("admin/logout/", deconnexion_admin_synchronisee_vue, name="admin-logout-sync"),
    path("admin/", admin.site.urls),
    path("", redirection_accueil_frontend, name="site-home"),
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=_docs_permissions), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=_docs_permissions),
        name="swagger-ui",
    ),
    path("api/", include("api.urls")),
]
