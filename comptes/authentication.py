"""Authentification JWT compatible en-tête Bearer ET cookie HttpOnly avec protection CSRF."""
from django.conf import settings
from rest_framework import exceptions
from rest_framework.authentication import CSRFCheck
from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieOuBearerJWTAuthentication(JWTAuthentication):
    def _verifier_csrf(self, request) -> None:
        check = CSRFCheck(lambda _req: None)
        check.process_request(request)
        raison = check.process_view(request, None, (), {})
        if raison:
            raise exceptions.PermissionDenied(f"Échec de vérification CSRF : {raison}")

    def authenticate(self, request):
        entete = self.get_header(request)
        depuis_cookie = False
        if entete is not None:
            raw_token = self.get_raw_token(entete)
        else:
            raw_token = request.COOKIES.get(settings.JWT_COOKIE_ACCESS)
            depuis_cookie = raw_token is not None

        if raw_token is None:
            return None

        if depuis_cookie and request.method not in {"GET", "HEAD", "OPTIONS"}:
            self._verifier_csrf(request)

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token
