"""Administration Django pour campus_numerique — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from campus_numerique.models import DevoirLms, RemiseDevoirLms, RessourcePedagogiqueLms

admin.site.register(RessourcePedagogiqueLms, AdminModeleTenantIsole)
admin.site.register(DevoirLms, AdminModeleTenantIsole)
admin.site.register(RemiseDevoirLms, AdminModeleTenantIsole)
