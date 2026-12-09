from etablissements.models import ConfigurationPlateforme


def logo_marque_plateforme(request):
    if not request.path.startswith("/admin/"):
        return {}

    configuration = ConfigurationPlateforme.objects.filter(pk=1).only("url_logo").first()
    return {
        "logo_marque_plateforme": configuration.url_logo if configuration else "",
    }
