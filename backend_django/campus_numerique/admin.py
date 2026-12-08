"""Administration Django pour campus_numerique."""
from django.contrib import admin

from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms

admin.site.register(RessourcePedagogiqueLms)
admin.site.register(DevoirLms)
admin.site.register(RemiseDevoirLms)
