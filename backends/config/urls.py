"""Routage HTTP principal du backend Django Klasik ERP."""
import base64
import binascii
import json
import logging
from pathlib import Path
import struct

from django.conf import settings
from django.contrib import admin
from django.db.utils import OperationalError, ProgrammingError
from django.http import Http404, HttpResponse, HttpResponseRedirect
from django.shortcuts import render
from django.urls import include, path, re_path
from django.views.decorators.http import require_GET
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny, IsAuthenticated

from comptes.views import revoquer_jeton_rafraichissement, supprimer_cookies_jwt
from config.context_processors import normaliser_code_langue_plateforme
from config.pwa_branding import (
    construire_manifeste_plateforme,
    extraire_logo_plateforme,
    injecter_marque_dans_html_frontend,
    obtenir_configuration_plateforme,
)
from etablissements.models import ConfigurationPlateforme

URL_PUBLIC_APP = settings.FRONTEND_URL.rstrip("/")
URL_FRONTEND_ACCUEIL = f"{URL_PUBLIC_APP}/?source=admin"
logger = logging.getLogger(__name__)
admin.site.site_url = URL_FRONTEND_ACCUEIL
admin.site.site_header = "Klasik ERP"
admin.site.site_title = "Klasik ERP"
admin.site.index_title = "Administration de la plateforme"


def redirection_accueil_frontend(request):
    if settings.SERVE_FRONTEND:
        return servir_frontend_vue(request)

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


TYPES_MIME_PWA = {
    ".js": "application/javascript; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}

FICHIERS_PWA_SANS_CACHE = {"sw.js", "registerSW.js", "manifest.webmanifest"}


def servir_logo_site_dynamique(_request):
    config = obtenir_configuration_plateforme()
    url_logo = (config.url_logo or "").strip() if config else ""
    if url_logo.startswith(("http://", "https://", "/")):
        return HttpResponseRedirect(url_logo)

    extrait = extraire_logo_plateforme(url_logo)
    if not extrait:
        raise Http404("Aucun logo personnalisé valide n’est configuré.")

    contenu, mime = extrait
    reponse = HttpResponse(contenu, content_type=mime)
    reponse["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return reponse


def servir_manifeste_pwa(_request):
    if not settings.SERVE_FRONTEND:
        raise Http404

    fichier = settings.BASE_DIR / "dist" / "manifest.webmanifest"
    if not fichier.is_file():
        raise Http404("Fichier manifest.webmanifest introuvable.")

    manifeste_base = json.loads(fichier.read_text(encoding="utf-8"))
    config = obtenir_configuration_plateforme()
    manifeste = construire_manifeste_plateforme(manifeste_base, config)
    reponse = HttpResponse(
        json.dumps(manifeste, ensure_ascii=False),
        content_type="application/manifest+json; charset=utf-8",
    )
    reponse["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return reponse


def _logo_png_plateforme():
    configuration = ConfigurationPlateforme.objects.filter(pk=1).only("url_logo").first()
    if not configuration or not configuration.url_logo.startswith("data:image/png;base64,"):
        return None

    encoded = configuration.url_logo.partition(",")[2]
    if len(encoded) > 1_000_000:
        return None
    try:
        contenu = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        return None

    if len(contenu) < 24 or contenu[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    largeur, hauteur = struct.unpack(">II", contenu[16:24])
    if not largeur or not hauteur:
        return None
    return encoded, largeur, hauteur


def servir_icone_pwa(_request):
    if not settings.SERVE_FRONTEND:
        raise Http404

    logo = _logo_png_plateforme()
    if not logo:
        raise Http404("Aucun logo PNG de plateforme n’est configuré.")

    encoded, largeur, hauteur = logo
    echelle = min(512 / largeur, 512 / hauteur)
    largeur_affichee = largeur * echelle
    hauteur_affichee = hauteur * echelle
    x = (512 - largeur_affichee) / 2
    y = (512 - hauteur_affichee) / 2
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" '
        'viewBox="0 0 512 512">'
        f'<image href="data:image/png;base64,{encoded}" x="{x:.3f}" y="{y:.3f}" '
        f'width="{largeur_affichee:.3f}" height="{hauteur_affichee:.3f}" '
        'preserveAspectRatio="none"/></svg>'
    )
    reponse = HttpResponse(svg, content_type="image/svg+xml; charset=utf-8")
    reponse["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return reponse


def servir_fichier_racine_pwa(_request, nom_fichier: str):
    if not settings.SERVE_FRONTEND:
        raise Http404

    nom_propre = Path(nom_fichier).name
    if nom_propre == "manifest.webmanifest":
        return servir_manifeste_pwa(_request)

    cibles = [settings.BASE_DIR / "dist" / nom_propre, settings.BASE_DIR / "public" / nom_propre]
    fichier = next((p for p in cibles if p.is_file()), None)
    if fichier is None:
        raise Http404("Fichier PWA introuvable.")

    contenu = fichier.read_bytes()
    type_mime = TYPES_MIME_PWA.get(fichier.suffix.lower(), "application/octet-stream")

    reponse = HttpResponse(contenu, content_type=type_mime)
    if nom_propre in FICHIERS_PWA_SANS_CACHE:
        reponse["Cache-Control"] = "no-cache, no-store, must-revalidate"
    elif nom_propre.startswith("workbox-"):
        reponse["Cache-Control"] = "public, max-age=31536000, immutable"
    return reponse


def servir_frontend_vue(_request, chemin=""):
    if not settings.SERVE_FRONTEND:
        raise Http404

    chemin_normalise = chemin.strip("/")
    if chemin_normalise:
        prefixe = chemin_normalise.split("/", 1)[0]
        if prefixe in {"admin", "api", "assets", "media", "static"}:
            raise Http404
        if Path(chemin_normalise).suffix:
            raise Http404

    index = settings.BASE_DIR / "dist" / "index.html"
    if not index.is_file():
        raise Http404("Le build frontend dist/index.html est introuvable.")
    html_brut = index.read_text(encoding="utf-8")
    try:
        configuration = obtenir_configuration_plateforme()
    except (OperationalError, ProgrammingError):
        logger.warning(
            "Configuration de marque indisponible; le frontend utilise sa marque par défaut.",
            exc_info=True,
        )
        configuration = None
    html_personnalise = injecter_marque_dans_html_frontend(html_brut, configuration)
    reponse = HttpResponse(html_personnalise, content_type="text/html; charset=utf-8")
    reponse["Cache-Control"] = "no-cache"
    return reponse


def deconnexion_admin_synchronisee_vue(request):
    if request.method == "POST":
        revoquer_jeton_rafraichissement(request)
    reponse = admin.site.logout(request)
    if request.method == "POST":
        supprimer_cookies_jwt(reponse)
    return reponse


@require_GET
def page_politique_confidentialite(request):
    return render(request, "politique_confidentialite.html")


_docs_permissions = (
    [AllowAny]
    if (settings.DEBUG or getattr(settings, "EXPOSE_API_DOCS", False))
    else [IsAuthenticated]
)

urlpatterns = [
    path("admin/logout/", deconnexion_admin_synchronisee_vue, name="admin-logout-sync"),
    path("admin/", admin.site.urls),
    path("confidentialite", page_politique_confidentialite, name="politique-confidentialite"),
    path("confidentialite/", page_politique_confidentialite, name="politique-confidentialite-slash"),
    path("", redirection_accueil_frontend, name="site-home"),
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=_docs_permissions), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=_docs_permissions),
        name="swagger-ui",
    ),
    path("api/v1/", include("api.urls")),
    path("api/", include("api.urls")),
    path("site-logo", servir_logo_site_dynamique, name="site-logo"),
    path("pwa-icon.svg", servir_icone_pwa, name="pwa-platform-icon"),
    re_path(
        r"^(?P<nom_fichier>(?:sw\.js|registerSW\.js|manifest\.webmanifest|workbox-[A-Za-z0-9_-]+\.js|offline\.html|favicon\.ico|icon\.svg|apple-touch-icon\.png|logo\.png|pwa-192x192\.png|pwa-512x512\.png|pwa-maskable-512x512\.png|screenshot-wide\.png|screenshot-narrow\.png))$",
        servir_fichier_racine_pwa,
        name="pwa-root-file",
    ),
    path("<path:chemin>", servir_frontend_vue, name="frontend-spa"),
]
