"""Enregistrement Django Admin pour etablissements et gouvernance SaaS."""
from django.contrib import admin

from etablissements.models import (
    AnnonceGlobalePlateforme,
    AutoriteTutelleConfig,
    CodePromoSaas,
    CompteBancaire,
    ConfigurationPlateforme,
    DonPlateforme,
    Etablissement,
    FactureSaas,
    JournalAuditPlateforme,
    ModeleConfigurationType,
    OrganisationReseau,
    PaiementSaas,
    SauvegardeTenantLog,
    SessionSupportExceptionnel,
    TicketSupportPlateforme,
    TypeEtablissementConfig,
)

admin.site.register(ConfigurationPlateforme)
admin.site.register(OrganisationReseau)
admin.site.register(Etablissement)
admin.site.register(CompteBancaire)
admin.site.register(TypeEtablissementConfig)
admin.site.register(AutoriteTutelleConfig)
admin.site.register(ModeleConfigurationType)
admin.site.register(CodePromoSaas)
admin.site.register(PaiementSaas)
admin.site.register(DonPlateforme)
admin.site.register(FactureSaas)
admin.site.register(JournalAuditPlateforme)
admin.site.register(SessionSupportExceptionnel)
admin.site.register(TicketSupportPlateforme)
admin.site.register(AnnonceGlobalePlateforme)
admin.site.register(SauvegardeTenantLog)
