"""Mixins Django Admin assurant l'isolation stricte des données métier des établissements."""
from django.contrib import admin


class AdminModeleTenantIsoleMixin:
    """
    Interdit l'affichage, la consultation, l'ajout, la modification et l'exportation
    des données métier (apprenants, notes, finances, RH, documents) depuis Django Admin.
    Seules les tables plateforme et l'audit général restent accessibles à l'opérateur SaaS.
    """

    def has_module_permission(self, request) -> bool:
        return False

    def has_view_permission(self, request, obj=None) -> bool:
        return False

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class AdminModeleTenantIsole(AdminModeleTenantIsoleMixin, admin.ModelAdmin):
    """Classe ModelAdmin neutre bloquant l'accès aux tables métier des locataires."""

    pass
