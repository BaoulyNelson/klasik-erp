"""Administration Django pour securite : audit technique en lecture seule, données RGPD/fichiers isolées."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from securite.models import (
    ConsentementRgpd,
    DemandeRgpd,
    EntreeJournalAudit,
    FichierTeleverse,
    LotImportation,
)


@admin.register(EntreeJournalAudit)
class EntreeJournalAuditAdmin(admin.ModelAdmin):
    list_display = ("horodatage", "id_etablissement", "categorie", "action", "role_acteur")
    list_filter = ("categorie", "id_etablissement")
    readonly_fields = ("id", "id_etablissement", "categorie", "action", "role_acteur", "horodatage")
    exclude = ("nom_acteur", "cible")
    ordering = ("-horodatage",)

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


admin.site.register(ConsentementRgpd, AdminModeleTenantIsole)
admin.site.register(DemandeRgpd, AdminModeleTenantIsole)
admin.site.register(LotImportation, AdminModeleTenantIsole)
admin.site.register(FichierTeleverse, AdminModeleTenantIsole)
