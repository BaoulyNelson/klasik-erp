"""Mixins ViewSet pour l'isolation stricte multi-tenant par id_etablissement."""
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied

from api.permissions import PermissionTenantRBAC
from etablissements.models import Etablissement


class TenantScopedViewSetMixin(viewsets.ModelViewSet):
    """
    Filtre automatiquement chaque requête par l'établissement actif
    (paramètre d'URL `id_etablissement` ou en-tête `X-Etablissement-Id`)
    et vérifie la permission RBAC sur l'ensemble des actions (liste, détail, mutation).
    """

    permission_classes = [PermissionTenantRBAC]
    permission_lecture = "tableau_de_bord:voir"
    permission_ecriture = "parametres:gerer"

    def obtenir_id_etablissement_courant(self) -> str:
        etab_id = (
            self.kwargs.get("id_etablissement")
            or self.request.headers.get("X-Etablissement-Id")
            or self.request.query_params.get("id_etablissement")
            or ""
        )
        return str(etab_id).strip()

    def obtenir_permission_requise(self, request) -> str:
        if request.method in {"GET", "HEAD", "OPTIONS"}:
            return self.permission_lecture
        return self.permission_ecriture

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        etab_id = self.obtenir_id_etablissement_courant()
        etab = Etablissement.objects.filter(id=etab_id).first()
        if not etab:
            raise PermissionDenied("Établissement introuvable.")
        if etab.statut == "SUSPENDU" and not getattr(request.user, "est_super_admin_plateforme", False):
            raise PermissionDenied("Cet établissement est actuellement suspendu.")

    def get_queryset(self):
        queryset = super().get_queryset()
        etab_id = self.obtenir_id_etablissement_courant()
        return queryset.filter(id_etablissement_id=etab_id)

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer.save(id_etablissement_id=etab_id)
