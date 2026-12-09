"""Matrice RBAC et permissions multi-tenant (miroir de src/configuration/roles_permissions.ts)."""
from rest_framework.permissions import BasePermission

PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN: set[str] = {
    "admissions:gerer",
    "apprenants:gerer",
    "pedagogie:noter",
    "pedagogie:appel",
    "pedagogie:verrouiller",
    "emplois_du_temps:gerer",
    "stages:gerer",
    "finances:encaisser",
    "finances:gerer",
    "rh:gerer",
    "documents:emettre",
    "communication:envoyer",
    "services:gerer",
    "bibliotheque_materiels:gerer",
    "actualites:gerer",
    "badges:gerer",
    "importations:gerer",
    "messagerie:utiliser",
}

ROLES_PERMISSIONS: dict[str, set[str]] = {
    "SUPER_ADMIN": {
        "plateforme:gerer",
        "tableau_de_bord:voir",
        "admissions:voir",
        "apprenants:voir",
        "pedagogie:voir",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "stages:voir",
        "finances:voir",
        "rh:voir",
        "documents:voir",
        "communication:voir",
        "services:voir",
        "bibliotheque_materiels:voir",
        "actualites:voir",
        "badges:voir",
        "rapports:voir",
        "parametres:voir",
        "parametres:gerer",
        "roles:gerer",
        "audit:voir",
        "comptes:gerer",
        "rgpd:gerer",
        "profil:voir",
    },
    "DIRECTEUR": {
        "tableau_de_bord:voir",
        "admissions:voir",
        "admissions:gerer",
        "apprenants:voir",
        "apprenants:gerer",
        "pedagogie:voir",
        "pedagogie:verrouiller",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "stages:voir",
        "finances:voir",
        "finances:gerer",
        "rh:voir",
        "rh:gerer",
        "documents:voir",
        "documents:emettre",
        "communication:voir",
        "communication:envoyer",
        "services:voir",
        "bibliotheque_materiels:voir",
        "bibliotheque_materiels:gerer",
        "rapports:voir",
        "parametres:voir",
        "parametres:gerer",
        "roles:gerer",
        "audit:voir",
        "actualites:voir",
        "actualites:gerer",
        "messagerie:utiliser",
        "badges:voir",
        "badges:gerer",
        "importations:gerer",
        "comptes:gerer",
        "rgpd:gerer",
        "profil:voir",
    },
    "ADMIN_ETAB": {
        "tableau_de_bord:voir",
        "admissions:voir",
        "admissions:gerer",
        "apprenants:voir",
        "apprenants:gerer",
        "pedagogie:voir",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "emplois_du_temps:gerer",
        "stages:voir",
        "finances:voir",
        "rh:voir",
        "documents:voir",
        "documents:emettre",
        "communication:voir",
        "communication:envoyer",
        "services:voir",
        "services:gerer",
        "bibliotheque_materiels:voir",
        "bibliotheque_materiels:gerer",
        "rapports:voir",
        "parametres:voir",
        "parametres:gerer",
        "roles:gerer",
        "audit:voir",
        "actualites:voir",
        "actualites:gerer",
        "messagerie:utiliser",
        "badges:voir",
        "badges:gerer",
        "importations:gerer",
        "comptes:gerer",
        "rgpd:gerer",
        "profil:voir",
    },
    "SCOLARITE": {
        "tableau_de_bord:voir",
        "admissions:voir",
        "admissions:gerer",
        "apprenants:voir",
        "apprenants:gerer",
        "pedagogie:voir",
        "emplois_du_temps:voir",
        "documents:voir",
        "documents:emettre",
        "communication:voir",
        "communication:envoyer",
        "bibliotheque_materiels:voir",
        "rapports:voir",
        "actualites:voir",
        "actualites:gerer",
        "messagerie:utiliser",
        "badges:voir",
        "badges:gerer",
        "importations:gerer",
        "profil:voir",
    },
    "ECONOME": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "finances:voir",
        "finances:encaisser",
        "finances:gerer",
        "rh:voir",
        "rh:gerer",
        "documents:voir",
        "communication:voir",
        "communication:envoyer",
        "rapports:voir",
        "actualites:voir",
        "messagerie:utiliser",
        "importations:gerer",
        "profil:voir",
    },
    "DIR_ETUDES": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "pedagogie:voir",
        "pedagogie:noter",
        "pedagogie:appel",
        "pedagogie:verrouiller",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "emplois_du_temps:gerer",
        "stages:voir",
        "documents:voir",
        "documents:emettre",
        "communication:voir",
        "communication:envoyer",
        "services:voir",
        "bibliotheque_materiels:voir",
        "bibliotheque_materiels:gerer",
        "rapports:voir",
        "actualites:voir",
        "actualites:gerer",
        "messagerie:utiliser",
        "badges:voir",
        "badges:gerer",
        "profil:voir",
    },
    "ENSEIGNANT": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "pedagogie:voir",
        "pedagogie:noter",
        "pedagogie:appel",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "bibliotheque_materiels:voir",
        "communication:voir",
        "portail:enseignant",
        "actualites:voir",
        "messagerie:utiliser",
        "badges:voir",
        "profil:voir",
    },
    "RESP_STAGES": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "stages:voir",
        "stages:gerer",
        "documents:voir",
        "documents:emettre",
        "communication:voir",
        "communication:envoyer",
        "rapports:voir",
        "profil:voir",
    },
    "SERVICES_ANNEXES": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "services:voir",
        "services:gerer",
        "bibliotheque_materiels:voir",
        "bibliotheque_materiels:gerer",
        "communication:voir",
        "profil:voir",
    },
    "PARENT": {
        "portail:parent",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "communication:voir",
        "documents:voir",
        "actualites:voir",
        "messagerie:utiliser",
        "badges:voir",
        "profil:voir",
    },
    "APPRENANT": {
        "portail:apprenant",
        "campus_numerique:voir",
        "emplois_du_temps:voir",
        "bibliotheque_materiels:voir",
        "communication:voir",
        "documents:voir",
        "actualites:voir",
        "messagerie:utiliser",
        "badges:voir",
        "profil:voir",
    },
    "AUDITEUR": {
        "tableau_de_bord:voir",
        "apprenants:voir",
        "pedagogie:voir",
        "emplois_du_temps:voir",
        "stages:voir",
        "finances:voir",
        "rh:voir",
        "documents:voir",
        "bibliotheque_materiels:voir",
        "rapports:voir",
        "audit:voir",
        "profil:voir",
    },
}


def utilisateur_a_permission_etablissement(utilisateur, etablissement_id: str, permission: str) -> bool:
    if not utilisateur or not utilisateur.is_authenticated or not getattr(utilisateur, "est_actif", True):
        return False

    from comptes.models import AffiliationEtablissement

    affiliation = AffiliationEtablissement.objects.filter(
        utilisateur=utilisateur,
        etablissement_id=etablissement_id,
    ).first()

    if affiliation is not None:
        role = affiliation.id_role
        permissions_role = ROLES_PERMISSIONS.get(role, set())
        if role == "SUPER_ADMIN" and permission in PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN:
            return False
        return permission in permissions_role

    # Un super-admin plateforme sans affiliation sur cet établissement n'a accès qu'à la supervision
    # lecture seule / gouvernance plateforme (jamais aux actes métier quotidiens).
    if getattr(utilisateur, "est_super_admin_plateforme", False):
        if permission in PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN:
            return False
        return permission in ROLES_PERMISSIONS["SUPER_ADMIN"]

    return False


class EstSuperAdminPlateforme(BasePermission):
    message = "Accès réservé au Super-administrateur de plateforme."

    def has_permission(self, request, view) -> bool:
        u = request.user
        return bool(
            u
            and u.is_authenticated
            and getattr(u, "est_actif", True)
            and (getattr(u, "est_super_admin_plateforme", False) or u.is_superuser)
        )


class PermissionTenantRBAC(BasePermission):
    """Vérifie l'affiliation au tenant actif et la permission RBAC de la vue."""

    message = "Vous ne disposez pas des droits nécessaires sur cet établissement."

    def has_permission(self, request, view) -> bool:
        u = request.user
        if not u or not u.is_authenticated or not getattr(u, "est_actif", True):
            return False

        etablissement_id = view.obtenir_id_etablissement_courant()
        if not etablissement_id:
            return False

        permission_requise = view.obtenir_permission_requise(request)
        if not permission_requise:
            return False

        return utilisateur_a_permission_etablissement(u, etablissement_id, permission_requise)

    def has_object_permission(self, request, view, obj) -> bool:
        etablissement_id = view.obtenir_id_etablissement_courant()
        obj_etab_id = (
            getattr(obj, "id_etablissement_id", None)
            or getattr(obj, "etablissement_id", None)
            or getattr(obj, "id_etablissement", None)
        )
        if not obj_etab_id:
            affiliations = getattr(obj, "affiliations", None)
            if affiliations is not None and affiliations.filter(etablissement_id=etablissement_id).exists():
                obj_etab_id = etablissement_id
        if not obj_etab_id or str(obj_etab_id) != str(etablissement_id):
            return False
        permission_requise = view.obtenir_permission_requise(request)
        return utilisateur_a_permission_etablissement(request.user, etablissement_id, permission_requise)
