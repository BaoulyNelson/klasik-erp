"""Enregistrement Django Admin pour scolarite."""
from django.contrib import admin

from scolarite.models import (
    Apprenant,
    AttributionBadge,
    InscriptionApprenant,
    PartenaireStage,
    PersonnelEnseignant,
    SoutenanceMemoire,
    UniteAcademique,
)

admin.site.register(UniteAcademique)
admin.site.register(Apprenant)
admin.site.register(InscriptionApprenant)
admin.site.register(PersonnelEnseignant)
admin.site.register(PartenaireStage)
admin.site.register(SoutenanceMemoire)
admin.site.register(AttributionBadge)
