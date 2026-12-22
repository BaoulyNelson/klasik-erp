"""Routage central de l'API REST /api/... de Klasik ERP."""
from django.urls import include, path

from api.telemetry_summary import telemetry_summary
from api.views import assistant_discuter_api, csrf_cookie_api, sante_api
from comptes.urls import (
    urlpatterns_plateforme as comptes_plateforme_urls,
    urlpatterns_tenant as comptes_tenant_urls,
)

urlpatterns = [
    path(
        "superadmin/telemetry/summary/",
        telemetry_summary,
        name="superadmin-telemetry-summary",
    ),
    path("sante/", sante_api, name="api-sante"),
    path("csrf/", csrf_cookie_api, name="api-csrf"),
    path("assistant/discuter/", assistant_discuter_api, name="api-assistant-discuter"),
    path("auth/", include("comptes.urls")),
    path("", include(comptes_plateforme_urls)),
    path("", include(comptes_tenant_urls)),
    path("", include("etablissements.urls")),
    path("", include("scolarite.urls")),
    path("", include("pedagogie.urls")),
    path("", include("finances.urls")),
    path("", include("documents.urls")),
    path("", include("communication.urls")),
    path("", include("campus_numerique.urls")),
    path("", include("services_annexes.urls")),
    path("", include("securite.urls")),
]
