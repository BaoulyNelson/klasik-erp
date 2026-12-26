from django.conf import settings
from etablissements.models import ConfigurationPlateforme

_MAP_LANGUES = {
    "fr": "fr",
    "français": "fr",
    "francais": "fr",
    "en": "en",
    "english": "en",
    "es": "es",
    "español": "es",
    "espanol": "es",
    "ht": "ht",
    "créole haïtien": "ht",
    "creole haitien": "ht",
    "kreyòl ayisyen": "ht",
}


def normaliser_code_langue_plateforme(valeur) -> str | None:
    if not isinstance(valeur, str):
        return None
    brut = valeur.strip().lower()
    if not brut:
        return None
    if brut in _MAP_LANGUES:
        return _MAP_LANGUES[brut]
    racine = brut.split("-")[0].split("_")[0]
    return _MAP_LANGUES.get(racine)


def logo_marque_plateforme(request):
    if not request.path.startswith("/admin/"):
        return {}

    langue_query = normaliser_code_langue_plateforme(request.GET.get("lang"))
    if langue_query and hasattr(request, "session"):
        request.session["klasik_langue"] = langue_query

    langue_utilisateur = (
        normaliser_code_langue_plateforme(getattr(request.user, "langue_preferee", ""))
        if getattr(request, "user", None) and request.user.is_authenticated
        else None
    )
    langue_cookie = normaliser_code_langue_plateforme(request.COOKIES.get("klasik_langue"))
    langue_session = (
        normaliser_code_langue_plateforme(request.session.get("klasik_langue"))
        if hasattr(request, "session")
        else None
    )

    langue_active = langue_query or langue_cookie or langue_session or langue_utilisateur or "fr"
    if hasattr(request, "session") and request.session.get("klasik_langue") != langue_active:
        request.session["klasik_langue"] = langue_active

    configuration = (
        ConfigurationPlateforme.objects.filter(pk=1)
        .only("url_logo", "nom_plateforme", "accroche_courte", "couleur_marque")
        .first()
    )

    frontend_url = getattr(
        settings, "PUBLIC_APP_URL", getattr(settings, "FRONTEND_URL", "http://localhost:3000")
    ).rstrip("/")
    url_retour = f"{frontend_url}/?source=admin&lang={langue_active}"

    return {
        "logo_marque_plateforme": configuration.url_logo if configuration else "",
        "nom_plateforme": configuration.nom_plateforme if configuration else "Klasik ERP",
        "accroche_plateforme": configuration.accroche_courte if configuration else "Console Plateforme",
        "couleur_marque_plateforme": configuration.couleur_marque if configuration else "slate",
        "langue_interface_plateforme": langue_active,
        "url_retour_plateforme": url_retour,
    }
