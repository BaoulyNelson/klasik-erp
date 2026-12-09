"""Enregistrement Django Admin pour comptes et affiliations."""
from django.contrib import admin

from comptes.models import AffiliationEtablissement, InvitationUtilisateur, JetonReinitialisation, Utilisateur

admin.site.register(Utilisateur)
admin.site.register(AffiliationEtablissement)
admin.site.register(InvitationUtilisateur)
admin.site.register(JetonReinitialisation)
