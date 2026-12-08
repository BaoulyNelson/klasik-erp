"""Authentification JWT compatible en-tête Bearer ET cookie HttpOnly."""
from django.conf import settings
from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieOuBearerJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        entete = self.get_header(request)
        if entete is not None:
            raw_token = self.get_raw_token(entete)
        else:
            raw_token = request.COOKIES.get(settings.JWT_COOKIE_ACCESS)

        if raw_token is None:
            return None

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token
