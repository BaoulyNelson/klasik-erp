"""Administration Django pour finances."""
from django.contrib import admin

from finances.models import BulletinPaie, DepenseEnregistree, PaiementEnregistre

admin.site.register(PaiementEnregistre)
admin.site.register(DepenseEnregistree)
admin.site.register(BulletinPaie)
