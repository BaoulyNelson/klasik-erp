"""Configuration principale Django / DRF de Klasik ERP."""

import os
from collections.abc import Mapping
from datetime import timedelta
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

from django.core.exceptions import ImproperlyConfigured
from django.core.management.utils import get_random_secret_key
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env", encoding="utf-8")


def _env_bool(nom: str, defaut: bool = False) -> bool:
    valeur = os.getenv(nom)
    if valeur is None:
        return defaut
    return valeur.strip().lower() in {"1", "true", "yes", "oui"}


def _env_int(nom: str, defaut: int) -> int:
    brut = os.getenv(nom, "").strip()
    if not brut:
        return defaut
    try:
        return int(brut)
    except ValueError as erreur:
        raise ImproperlyConfigured(f"{nom} doit être un nombre entier.") from erreur


def _env_list(nom: str, defaut: list[str]) -> list[str]:
    brut = os.getenv(nom, "").strip()
    if not brut:
        return defaut
    return [item.strip() for item in brut.split(",") if item.strip()]


DEBUG = _env_bool("DJANGO_DEBUG", False)
SERVE_FRONTEND = _env_bool("DJANGO_SERVE_FRONTEND", False)
TELEMETRY_TOKEN_SHA256 = os.getenv("TELEMETRY_TOKEN_SHA256", "").strip()
_frontend_url_brut = (
    os.getenv("FRONTEND_URL", "").strip()
    or os.getenv("PUBLIC_APP_URL", "").strip()
    or os.getenv("APP_URL", "").strip()
    or "http://localhost:3000"
).rstrip("/")
FRONTEND_URL = (
    _frontend_url_brut
    if _frontend_url_brut.startswith(("http://", "https://"))
    else "http://localhost:3000"
)
PUBLIC_APP_URL = os.getenv("PUBLIC_APP_URL", "").strip() or FRONTEND_URL

_secret_env = os.getenv("DJANGO_SECRET_KEY", "").strip()
if _secret_env:
    SECRET_KEY = _secret_env
elif DEBUG:
    SECRET_KEY = get_random_secret_key()
else:
    raise ImproperlyConfigured(
        "DJANGO_SECRET_KEY doit être défini lorsque DJANGO_DEBUG=false."
    )

ALLOWED_HOSTS = _env_list("DJANGO_ALLOWED_HOSTS", ["127.0.0.1", "localhost"])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "api",
    "comptes",
    "etablissements",
    "scolarite",
    "pedagogie",
    "finances",
    "documents",
    "communication",
    "campus_numerique",
    "services_annexes",
    "securite",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "config.middleware.PwaRootFilesMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "config.middleware.ObservabiliteApiMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "config.context_processors.logo_marque_plateforme",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"


def _construire_configuration_base_de_donnees(
    variables: Mapping[str, str],
) -> dict[str, dict[str, Any]]:
    database_url = variables.get("DATABASE_URL", "").strip()
    if database_url:
        parsed = urlparse(database_url)
        if parsed.scheme.lower() != "mysql":
            raise ImproperlyConfigured(
                "Seule une base MySQL est prise en charge : DATABASE_URL doit utiliser mysql://."
            )

        configuration: dict[str, Any] = {
            "ENGINE": "django.db.backends.mysql",
            "NAME": unquote(parsed.path.lstrip("/")),
            "USER": unquote(parsed.username or ""),
            "PASSWORD": unquote(parsed.password or ""),
            "HOST": parsed.hostname or "localhost",
            "PORT": str(parsed.port or 3306),
        }
    else:
        moteur_saisi = variables.get("DB_ENGINE", "").strip().lower()
        if moteur_saisi != "mysql":
            raise ImproperlyConfigured("DB_ENGINE=mysql est obligatoire.")

        variables_db_requises = ("DB_NAME", "DB_USER", "DB_PASSWORD", "DB_HOST")
        variables_db_manquantes = [
            variable
            for variable in variables_db_requises
            if variable not in variables
            or (variable != "DB_PASSWORD" and not variables.get(variable, "").strip())
        ]
        if variables_db_manquantes:
            raise ImproperlyConfigured(
                f"Variables de base de données manquantes : {', '.join(variables_db_manquantes)}."
            )

        hote = variables["DB_HOST"].strip()
        mot_de_passe = variables["DB_PASSWORD"]
        if not mot_de_passe and hote.lower() not in {"localhost", "127.0.0.1", "::1"}:
            raise ImproperlyConfigured(
                "DB_PASSWORD ne peut être vide que pour un serveur MySQL local."
            )

        configuration = {
            "ENGINE": "django.db.backends.mysql",
            "NAME": variables["DB_NAME"].strip(),
            "USER": variables["DB_USER"].strip(),
            "PASSWORD": mot_de_passe,
            "HOST": hote,
            "PORT": variables.get("DB_PORT", "").strip() or "3306",
        }

    configuration.update(
        {
            "OPTIONS": {
                "charset": "utf8mb4",
                "sql_mode": "STRICT_TRANS_TABLES",
            },
            "CONN_MAX_AGE": 240,
            "CONN_HEALTH_CHECKS": True,
        }
    )

    return {"default": configuration}


DATABASES = _construire_configuration_base_de_donnees(os.environ)

AUTH_USER_MODEL = "comptes.Utilisateur"

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [
    dossier
    for dossier in (BASE_DIR / "public", BASE_DIR / "static")
    if dossier.is_dir()
]


def whitenoise_headers_pwa(headers, path, _url):
    nom = Path(path).name
    if nom in {"sw.js", "registerSW.js", "manifest.webmanifest"}:
        headers["Cache-Control"] = "no-cache, no-store, must-revalidate"


WHITENOISE_ADD_HEADERS_FUNCTION = whitenoise_headers_pwa
WHITENOISE_MIMETYPES = {".webmanifest": "application/manifest+json"}
if SERVE_FRONTEND:
    frontend_dist_dir = BASE_DIR / "dist"
    if not frontend_dist_dir.is_dir():
        raise ImproperlyConfigured(
            "Le dossier dist est requis lorsque DJANGO_SERVE_FRONTEND=true."
        )
    WHITENOISE_ROOT = str(frontend_dist_dir)
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
FILE_UPLOAD_MAX_MEMORY_SIZE = 26 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 28 * 1024 * 1024
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Cache (Base de données optionnelle en multi-workers via DJANGO_CACHE_BACKEND=database)
if os.getenv("DJANGO_CACHE_BACKEND", "").strip().lower() == "database":
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": "klasik_cache_table",
        }
    }

# CORS, CSRF et COOP (autorise la popup Google OAuth)
from corsheaders.defaults import default_headers

CORS_ALLOWED_ORIGINS = _env_list(
    "DJANGO_CORS_ALLOWED_ORIGINS",
    ["http://localhost:3000", "http://127.0.0.1:3000"],
)
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    *default_headers,
    "x-etablissement-id",
    "x-requested-with",
]
CSRF_TRUSTED_ORIGINS = _env_list(
    "DJANGO_CSRF_TRUSTED_ORIGINS",
    ["http://localhost:3000", "http://127.0.0.1:3000"],
)
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"

# Durcissement HTTPS / Proxy inverse & compatibilité PWA standalone
SECURE_COOKIES = _env_bool("DJANGO_SECURE_COOKIES", not DEBUG)
SESSION_COOKIE_AGE = _env_int("DJANGO_SESSION_COOKIE_AGE", 30 * 86400)
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SECURE = SECURE_COOKIES
SESSION_COOKIE_SAMESITE = os.getenv("DJANGO_SESSION_COOKIE_SAMESITE", "Lax")
CSRF_COOKIE_SECURE = SECURE_COOKIES
CSRF_COOKIE_SAMESITE = os.getenv("DJANGO_CSRF_COOKIE_SAMESITE", "Lax")
JWT_COOKIE_SAMESITE = os.getenv("DJANGO_JWT_COOKIE_SAMESITE", "Lax")
SECURE_CONTENT_TYPE_NOSNIFF = True
USE_X_FORWARDED_HOST = _env_bool("DJANGO_USE_X_FORWARDED_HOST", not DEBUG)
if _env_bool("DJANGO_SECURE_PROXY_SSL_HEADER", not DEBUG):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = _env_int("DJANGO_SECURE_HSTS_SECONDS", 0 if DEBUG else 31536000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = _env_bool(
    "DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS", not DEBUG
)
SECURE_HSTS_PRELOAD = _env_bool("DJANGO_SECURE_HSTS_PRELOAD", False)
SECURE_SSL_REDIRECT = _env_bool("DJANGO_SECURE_SSL_REDIRECT", not DEBUG)

# Messagerie SMTP (console en dev par défaut, SMTP configurable en production)
EMAIL_BACKEND = os.getenv(
    "DJANGO_EMAIL_BACKEND",
    (
        "django.core.mail.backends.console.EmailBackend"
        if DEBUG
        else "django.core.mail.backends.smtp.EmailBackend"
    ),
).strip()
EMAIL_HOST = os.getenv("DJANGO_EMAIL_HOST", "").strip()
EMAIL_PORT = _env_int("DJANGO_EMAIL_PORT", 587)
EMAIL_TIMEOUT = 20
EMAIL_HOST_USER = os.getenv("DJANGO_EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.getenv("DJANGO_EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = _env_bool("DJANGO_EMAIL_USE_TLS", True)
EMAIL_USE_SSL = _env_bool("DJANGO_EMAIL_USE_SSL", False)
if EMAIL_USE_TLS and EMAIL_USE_SSL:
    raise ImproperlyConfigured(
        "DJANGO_EMAIL_USE_TLS et DJANGO_EMAIL_USE_SSL ne peuvent pas être activés simultanément."
    )
DEFAULT_FROM_EMAIL = (
    os.getenv("DJANGO_DEFAULT_FROM_EMAIL", "").strip()
    or os.getenv("DEFAULT_FROM_EMAIL", "").strip()
    or "noreply@klasik-erp.org"
)
SERVER_EMAIL = os.getenv("SERVER_EMAIL", "").strip() or DEFAULT_FROM_EMAIL

GOOGLE_CLIENT_ID = (
    os.getenv("GOOGLE_CLIENT_ID", "").strip()
    or os.getenv("DJANGO_GOOGLE_CLIENT_ID", "").strip()
)
GOOGLE_CLIENT_SECRET = (
    os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    or os.getenv("DJANGO_GOOGLE_CLIENT_SECRET", "").strip()
)
GOOGLE_OAUTH_REDIRECT_URI = (
    os.getenv("GOOGLE_OAUTH_REDIRECT_URI", "").strip()
    or os.getenv("DJANGO_GOOGLE_REDIRECT_URI", "").strip()
)
DJANGO_GOOGLE_CLIENT_ID = GOOGLE_CLIENT_ID
DJANGO_GOOGLE_CLIENT_SECRET = GOOGLE_CLIENT_SECRET
DJANGO_GOOGLE_REDIRECT_URI = GOOGLE_OAUTH_REDIRECT_URI
EXPOSE_API_DOCS = _env_bool("DJANGO_EXPOSE_API_DOCS", False)

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "comptes.authentication.CookieOuBearerJWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/minute",
        "user": "300/minute",
        "auth_login": "10/minute",
        "tenant_create": "5/hour",
        "invitation_public": "20/minute",
        "password_reset": "5/minute",
        "password_reset_confirm": "10/minute",
        "document_verify": "30/minute",
    },
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 100,
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Klasik ERP API",
    "DESCRIPTION": "API REST multi-tenant pour la gestion éducative (écoles professionnelles, établissements scolaires, universités LMD).",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

JWT_COOKIE_ACCESS = "klasik_access_token"
JWT_COOKIE_REFRESH = "klasik_refresh_token"

# Assistant IA Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL_ASSISTANT = (
    os.getenv("GEMINI_MODEL_ASSISTANT", "").strip() or "gemini-2.5-flash"
)
