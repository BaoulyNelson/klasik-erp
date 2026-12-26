"""Middlewares PWA de marque et d'observabilité réelle (latence / erreurs 5xx)."""

from django.conf import settings
from django.core.cache import cache


class PwaRootFilesMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if settings.SERVE_FRONTEND:
            if request.path_info == "/site-logo":
                from config.urls import servir_logo_site_dynamique

                return servir_logo_site_dynamique(request)

            if request.path_info == "/pwa-icon.svg":
                from config.urls import servir_icone_pwa

                return servir_icone_pwa(request)

            noms_fichiers_pwa = {
                "/sw.js": "sw.js",
                "/registerSW.js": "registerSW.js",
                "/manifest.webmanifest": "manifest.webmanifest",
                "/offline.html": "offline.html",
                "/favicon.ico": "favicon.ico",
                "/icon.svg": "icon.svg",
                "/apple-touch-icon.png": "apple-touch-icon.png",
                "/logo.png": "logo.png",
                "/pwa-192x192.png": "pwa-192x192.png",
                "/pwa-512x512.png": "pwa-512x512.png",
                "/pwa-maskable-512x512.png": "pwa-maskable-512x512.png",
                "/screenshot-wide.png": "screenshot-wide.png",
                "/screenshot-narrow.png": "screenshot-narrow.png",
            }
            nom_fichier = noms_fichiers_pwa.get(request.path_info)
            if nom_fichier:
                from config.urls import servir_fichier_racine_pwa

                return servir_fichier_racine_pwa(request, nom_fichier)

        return self.get_response(request)


class ObservabiliteApiMiddleware:
    """Compteur léger en cache des requêtes /api/ et erreurs HTTP 5xx réelles."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        est_api = str(getattr(request, "path_info", "")).startswith("/api/")
        try:
            response = self.get_response(request)
        except Exception:
            if est_api:
                self._incrementer("klasik_obs_req_24h")
                self._incrementer("klasik_obs_5xx_24h")
            raise

        if est_api:
            self._incrementer("klasik_obs_req_24h")
            if getattr(response, "status_code", 200) >= 500:
                self._incrementer("klasik_obs_5xx_24h")
        return response

    def _incrementer(self, cle: str) -> None:
        try:
            valeur = int(cache.get(cle) or 0) + 1
            cache.set(cle, valeur, timeout=86400)
        except Exception:
            pass
