"""Administration Django pour scolarite — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from scolarite.models import (
    Apprenant,
    AttributionBadge,
    InscriptionApprenant,
    PartenaireStage,
    PersonnelEnseignant,
    SoutenanceMemoire,
    UniteAcademique,
)

admin.site.register(UniteAcademique, AdminModeleTenantIsole)
admin.site.register(Apprenant, AdminModeleTenantIsole)
admin.site.register(InscriptionApprenant, AdminModeleTenantIsole)
admin.site.register(PersonnelEnseignant, AdminModeleTenantIsole)
admin.site.register(PartenaireStage, AdminModeleTenantIsole)
admin.site.register(SoutenanceMemoire, AdminModeleTenantIsole)
admin.site.register(AttributionBadge, AdminModeleTenantIsole)
