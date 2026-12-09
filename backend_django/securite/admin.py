"""Administration Django pour securite."""
from django.contrib import admin

from securite.models import (
    ConsentementRgpd,
    DemandeRgpd,
    EntreeJournalAudit,
    FichierTeleverse,
    LotImportation,
)

admin.site.register(EntreeJournalAudit)
admin.site.register(ConsentementRgpd)
admin.site.register(DemandeRgpd)
admin.site.register(LotImportation)
admin.site.register(FichierTeleverse)
