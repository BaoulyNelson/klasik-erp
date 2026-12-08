"""Enregistrement Django Admin pour pedagogie."""
from django.contrib import admin

from pedagogie.models import (
    CreneauEmploiDuTemps,
    ElementPedagogique,
    EntreeCahierTextes,
    EvenementCalendrierAcademique,
    NoteEvaluation,
    PresenceEnregistree,
)

admin.site.register(ElementPedagogique)
admin.site.register(NoteEvaluation)
admin.site.register(PresenceEnregistree)
admin.site.register(CreneauEmploiDuTemps)
admin.site.register(EntreeCahierTextes)
admin.site.register(EvenementCalendrierAcademique)
