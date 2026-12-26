"""Matrice RBAC et permissions multi-tenant (miroir de src/configuration/roles_permissions.ts)."""
from rest_framework.permissions import BasePermission

PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN: set[str] = {
    "tableau_de_bord:voir",
    "admissions:voir",
    "admissions:gerer",
    "apprenants:voir",
    "apprenants:gerer",
    "pedagogie:voir",
    "pedagogie:noter",
    "pedagogie:appel",
    "pedagogie:verrouiller",
    "campus_numerique:voir",
    "emplois_du_temps:voir",
    "emplois_du_temps:gerer",
    "stages:voir",
    "stages:gerer",
    "finances:voir",
    "finances:encaisser",
    "finances:gerer",
    "rh:voir",
    "rh:gerer",
    "documents:voir",
    "documents:emettre",
    "communication:voir",
    "communication:envoyer",
    "services:voir",
    "services:gerer",
    "bibliotheque_materiels:voir",
    "bibliotheque_materiels:gerer",
    "actualites:voir",
    "actualites:gerer",
    "badges:voir",
    "badges:gerer",
    "rapports:voir",
    "importations:gerer",
    "messagerie:utiliser",
    "parametres:voir",
    "parametres:gerer",
    "roles:gerer",
    "audit:voir",
    "comptes:gerer",
    "rgpd:gerer",
}

PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE: set[str] = {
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
    "audit:voir",
}

ROLES_PLATEFORME_PERMISSIONS: dict[str, set[str]] = {
    "SUPER_ADMIN": {
        "plateforme:voir",
        "plateforme:gerer",
        "plateforme:etablissements:voir",
        "plateforme:etablissements:gerer",
        "plateforme:facturation:voir",
        "plateforme:facturation:gerer",
        "plateforme:forfaits:voir",
        "plateforme:forfaits:gerer",
        "plateforme:utilisateurs:voir",
        "plateforme:utilisateurs:gerer",
        "plateforme:securite:voir",
        "plateforme:securite:gerer",
        "plateforme:config:voir",
        "plateforme:config:gerer",
        "plateforme:marque:gerer",
        "plateforme:support:voir",
        "plateforme:support:gerer",
        "plateforme:analytique:voir",
        "plateforme:audit:voir",
    },
    "SUPPORT": {
        "plateforme:voir",
        "plateforme:gerer",
        "plateforme:etablissements:voir",
        "plateforme:support:voir",
        "plateforme:support:gerer",
        "plateforme:analytique:voir",
        "plateforme:audit:voir",
    },
    "FINANCE": {
        "plateforme:voir",
        "plateforme:gerer",
        "plateforme:etablissements:voir",
        "plateforme:facturation:voir",
        "plateforme:facturation:gerer",
        "plateforme:forfaits:voir",
        "plateforme:forfaits:gerer",
        "plateforme:analytique:voir",
        "plateforme:audit:voir",
    },
    "TECHNIQUE": {
        "plateforme:voir",
        "plateforme:gerer",
        "plateforme:etablissements:voir",
        "plateforme:securite:voir",
        "plateforme:securite:gerer",
        "plateforme:config:voir",
        "plateforme:config:gerer",
        "plateforme:marque:gerer",
        "plateforme:analytique:voir",
        "plateforme:audit:voir",
    },
}

ROLES_PERMISSIONS: dict[str, set[str]] = {
    "SUPER_ADMIN": {
        "plateforme:gerer",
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


def obtenir_session_support_active(utilisateur, etablissement_id: str):
    """Retourne la session de support exceptionnel approuvée et active si elle existe."""
    if not utilisateur or not utilisateur.is_authenticated:
        return None
    if not (getattr(utilisateur, "est_super_admin_plateforme", False) or getattr(utilisateur, "is_superuser", False)):
        return None
    try:
        from django.utils import timezone
        from etablissements.models import SessionSupportExceptionnel

        return (
            SessionSupportExceptionnel.objects.filter(
                admin_support=utilisateur,
                id_etablissement_id=etablissement_id,
                statut="ACTIVE",
                expire_le__gt=timezone.now(),
            )
            .order_by("-expire_le")
            .first()
        )
    except Exception:
        return None


def a_permission_plateforme(utilisateur, permission_plateforme: str = "plateforme:gerer") -> bool:
    if not utilisateur or not utilisateur.is_authenticated or not getattr(utilisateur, "est_actif", True):
        return False
    if getattr(utilisateur, "is_superuser", False):
        return True
    if not getattr(utilisateur, "est_super_admin_plateforme", False):
        return False
    role_plt = getattr(utilisateur, "role_plateforme", "SUPER_ADMIN") or "SUPER_ADMIN"
    perms = ROLES_PLATEFORME_PERMISSIONS.get(role_plt, ROLES_PLATEFORME_PERMISSIONS["SUPER_ADMIN"])
    return permission_plateforme in perms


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
        if role == "SUPER_ADMIN":
            permissions_role = ROLES_PERMISSIONS.get(role, set())
            if permission in PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN:
                return False
            return permission in permissions_role

        from etablissements.models import Etablissement

        surcharges = (
            Etablissement.objects.filter(id=etablissement_id)
            .values_list("surcharges_permissions", flat=True)
            .first()
        )
        if isinstance(surcharges, dict) and isinstance(surcharges.get(role), list):
            permissions_role = {str(p) for p in surcharges[role]} - {"plateforme:gerer"}
        else:
            permissions_role = ROLES_PERMISSIONS.get(role, set())
        return permission in permissions_role

    # Sans affiliation directe sur l'établissement, le Super-Admin plateforme n'accède aux données
    # métier que dans le strict cadre d'une session de support exceptionnel approuvée par l'établissement
    # et uniquement en lecture seule.
    if getattr(utilisateur, "est_super_admin_plateforme", False) or getattr(
        utilisateur, "is_superuser", False
    ):
        if permission in {"plateforme:gerer", "profil:voir"}:
            return True
        if permission in PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE and obtenir_session_support_active(
            utilisateur, etablissement_id
        ):
            return True
        return False

    return False


class EstSuperAdminPlateforme(BasePermission):
    message = "Accès réservé au Super-administrateur de plateforme."

    def has_permission(self, request, view) -> bool:
        u = request.user
        if not (
            u
            and u.is_authenticated
            and getattr(u, "est_actif", True)
            and (getattr(u, "est_super_admin_plateforme", False) or u.is_superuser)
        ):
            return False
        perm_plt = getattr(view, "permission_plateforme_requise", "plateforme:gerer")
        return a_permission_plateforme(u, perm_plt)


class PermissionTenantRBAC(BasePermission):
    """Vérifie l'affiliation au tenant actif, la session support en lecture seule et la permission RBAC."""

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

        # Si l'accès provient d'une session support sans affiliation directe, seules les méthodes de lecture sont tolérées
        if (
            request.method not in {"GET", "HEAD", "OPTIONS"}
            and getattr(u, "est_super_admin_plateforme", False)
        ):
            from comptes.models import AffiliationEtablissement

            est_affilie = AffiliationEtablissement.objects.filter(
                utilisateur=u, etablissement_id=etablissement_id
            ).exists()
            if not est_affilie:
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
