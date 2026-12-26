"""Administration Django pour finances — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from finances.models import BulletinPaie, DepenseEnregistree, PaiementEnregistre

admin.site.register(PaiementEnregistre, AdminModeleTenantIsole)
admin.site.register(DepenseEnregistree, AdminModeleTenantIsole)
admin.site.register(BulletinPaie, AdminModeleTenantIsole)
