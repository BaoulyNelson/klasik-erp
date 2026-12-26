"""Administration Django pour pedagogie — isolation stricte des données métier."""
from django.contrib import admin

from api.admin_securite import AdminModeleTenantIsole
from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)

admin.site.register(ElementPedagogique, AdminModeleTenantIsole)
admin.site.register(NoteEvaluation, AdminModeleTenantIsole)
admin.site.register(PresenceEnregistree, AdminModeleTenantIsole)
admin.site.register(CreneauEmploiDuTemps, AdminModeleTenantIsole)
admin.site.register(EntreeCahierTextes, AdminModeleTenantIsole)
admin.site.register(EvenementCalendrierAcademique, AdminModeleTenantIsole)
