"""Routes d'authentification et gestion de comptes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from comptes.views import (
    InvitationsTenantViewSet,
    UtilisateursTenantViewSet,
    activer_invitation_publique_vue,
    changer_mot_de_passe_vue,
    confirmer_reinitialisation_vue,
    configuration_google_vue,
    connexion_google_vue,
    connexion_token_vue,
    deconnexion_vue,
    demander_reinitialisation_vue,
    ouvrir_session_admin_vue,
    profil_courant_vue,
    rafraichir_token_vue,
    verifier_invitation_publique_vue,
)

router_comptes = DefaultRouter()
router_comptes.register(
    r"etablissements/(?P<id_etablissement>[^/.]+)/utilisateurs",
    UtilisateursTenantViewSet,
    basename="tenant-utilisateurs",
)
router_comptes.register(
    r"etablissements/(?P<id_etablissement>[^/.]+)/invitations",
    InvitationsTenantViewSet,
    basename="tenant-invitations",
)

urlpatterns_tenant = [
    path("", include(router_comptes.urls)),
]

urlpatterns = [
    path("token/", connexion_token_vue, name="auth-token"),
    path("admin-session/", ouvrir_session_admin_vue, name="auth-admin-session"),
    path("refresh/", rafraichir_token_vue, name="auth-refresh"),
    path("logout/", deconnexion_vue, name="auth-logout"),
    path("me/", profil_courant_vue, name="auth-me"),
    path("password/change/", changer_mot_de_passe_vue, name="auth-password-change"),
    path("password/reset/", demander_reinitialisation_vue, name="auth-password-reset"),
    path("password/reset/confirm/", confirmer_reinitialisation_vue, name="auth-password-reset-confirm"),
    path("google/config/", configuration_google_vue, name="auth-google-config"),
    path("google/", connexion_google_vue, name="auth-google"),
    path("invitations/<str:jeton>/", verifier_invitation_publique_vue, name="invitation-verify"),
    path("invitations/<str:jeton>/activer/", activer_invitation_publique_vue, name="invitation-activate"),
]
