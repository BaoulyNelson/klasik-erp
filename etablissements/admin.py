"""Enregistrement Django Admin pour etablissements."""
from django.contrib import admin

from etablissements.models import CompteBancaire, ConfigurationPlateforme, Etablissement

admin.site.register(ConfigurationPlateforme)
admin.site.register(Etablissement)
admin.site.register(CompteBancaire)
