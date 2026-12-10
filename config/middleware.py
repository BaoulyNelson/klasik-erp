"""Middleware pour appliquer la marque PWA avant les fichiers statiques WhiteNoise."""

from django.conf import settings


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
