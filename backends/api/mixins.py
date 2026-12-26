"""Mixins ViewSet et Serializer pour l'isolation stricte multi-tenant, objet-level RBAC et validation FK."""
from rest_framework import serializers, viewsets
from rest_framework.exceptions import PermissionDenied

from api.permissions import PermissionTenantRBAC
from comptes.models import AffiliationEtablissement
from etablissements.models import Etablissement


def resoudre_ids_apprenants_utilisateur(utilisateur, etab_id: str) -> list[str]:
    """Résout les ID apprenants autorisés pour un profil APPRENANT ou PARENT dans un établissement."""
    from scolarite.models import Apprenant

    ids_lies = [str(x) for x in (getattr(utilisateur, "ids_apprenants_lies", None) or []) if x]
    qs = Apprenant.objects.filter(id_etablissement_id=etab_id)
    autorises = set(qs.filter(id__in=ids_lies).values_list("id", flat=True))
    courriel = str(getattr(utilisateur, "courriel", "") or "").strip()
    if courriel:
        autorises.update(qs.filter(courriel__iexact=courriel).values_list("id", flat=True))
    return list(autorises)


class TenantSerializerValidationMixin:
    """
    Valide automatiquement qu'aucune clé étrangère ou relation M2M soumise dans le payload
    ne référence une ressource appartenant à un autre établissement.
    """

    def validate(self, attrs):
        attrs = super().validate(attrs)
        etab_id = self.context.get("etablissement_id") or getattr(self.instance, "id_etablissement_id", None)
        if not etab_id:
            return attrs

        erreurs: dict[str, str] = {}
        for champ, valeur in attrs.items():
            if valeur is None or champ == "id_etablissement":
                continue
            if isinstance(valeur, (list, tuple)):
                for item in valeur:
                    rel_etab = getattr(item, "id_etablissement_id", None)
                    if rel_etab is not None and str(rel_etab) != str(etab_id):
                        erreurs[champ] = "Ressource liée hors de l'établissement actif."
                        break
            else:
                rel_etab = getattr(valeur, "id_etablissement_id", None)
                if rel_etab is not None and str(rel_etab) != str(etab_id):
                    erreurs[champ] = "Ressource liée hors de l'établissement actif."

        if erreurs:
            raise serializers.ValidationError(erreurs)
        return attrs


class TenantScopedViewSetMixin(viewsets.ModelViewSet):
    """
    Filtre automatiquement chaque requête par l'établissement actif,
    vérifie la permission RBAC, applique le cloisonnement objet APPRENANT/PARENT
    et transmet le contexte tenant aux sérialiseurs.
    """

    permission_classes = [PermissionTenantRBAC]
    permission_lecture = "tableau_de_bord:voir"
    permission_ecriture = "parametres:gerer"
    cloisonner_par_apprenant = False

    def obtenir_id_etablissement_courant(self) -> str:
        etab_id = (
            self.kwargs.get("id_etablissement")
            or self.request.headers.get("X-Etablissement-Id")
            or self.request.query_params.get("id_etablissement")
            or ""
        )
        return str(etab_id).strip()

    def obtenir_permission_requise(self, request) -> str:
        if request.method.lower() not in self.http_method_names:
            return self.permission_lecture
        if request.method in {"GET", "HEAD", "OPTIONS"}:
            return self.permission_lecture
        return self.permission_ecriture

    def obtenir_role_actif(self, request) -> str:
        if not request.user or not request.user.is_authenticated:
            return ""
        etab_id = self.obtenir_id_etablissement_courant()
        aff = AffiliationEtablissement.objects.filter(
            utilisateur=request.user, etablissement_id=etab_id
        ).first()
        if aff:
            return aff.id_role
        if getattr(request.user, "est_super_admin_plateforme", False):
            return "SUPER_ADMIN"
        return ""

    def initial(self, request, *args, **kwargs):
        self._etablissement_courant = None
        super().initial(request, *args, **kwargs)
        etab_id = self.obtenir_id_etablissement_courant()
        etab = Etablissement.objects.filter(id=etab_id).first()
        if not etab:
            raise PermissionDenied("Établissement introuvable.")
        if etab.statut == "SUSPENDU" and not getattr(request.user, "est_super_admin_plateforme", False):
            raise PermissionDenied("Cet établissement est actuellement suspendu.")
        self._etablissement_courant = etab

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["etablissement_id"] = self.obtenir_id_etablissement_courant()
        ctx["etablissement"] = getattr(self, "_etablissement_courant", None)
        return ctx

    def get_queryset(self):
        queryset = super().get_queryset()
        etab_id = self.obtenir_id_etablissement_courant()
        qs = queryset.filter(id_etablissement_id=etab_id)

        if self.cloisonner_par_apprenant and self.request.user and self.request.user.is_authenticated:
            role = self.obtenir_role_actif(self.request)
            if role in {"APPRENANT", "PARENT"}:
                ids_autorises = resoudre_ids_apprenants_utilisateur(self.request.user, etab_id)
                modele = queryset.model
                noms_champs = {f.name for f in modele._meta.fields}
                if modele.__name__ == "Apprenant":
                    return qs.filter(id__in=ids_autorises)
                if "id_apprenant" in noms_champs:
                    return qs.filter(id_apprenant_id__in=ids_autorises)
        return qs

    def perform_create(self, serializer):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer.save(id_etablissement_id=etab_id)
