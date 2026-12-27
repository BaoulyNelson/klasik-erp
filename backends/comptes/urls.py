"""Routes d'authentification, 2FA TOTP, sessions et gestion de comptes."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from comptes.views import (
    InvitationsTenantViewSet,
    UtilisateursTenantViewSet,
    activer_2fa_vue,
    activer_invitation_publique_vue,
    changer_mot_de_passe_vue,
    configurer_2fa_vue,
    confirmer_reinitialisation_vue,
    configuration_google_vue,
    connexion_google_vue,
    demarrer_connexion_google_vue,
    retour_connexion_google_vue,
    connexion_token_vue,
    deconnexion_vue,
    demander_reinitialisation_vue,
    desactiver_2fa_vue,
    mes_sessions_actives_vue,
    ouvrir_session_admin_vue,
    plateforme_revoquer_session_vue,
    plateforme_role_utilisateur_vue,
    plateforme_sessions_vue,
    plateforme_tentatives_connexion_vue,
    profil_courant_vue,
    rafraichir_token_vue,
    regenerer_codes_secours_2fa_vue,
    revoquer_ma_session_vue,
    verifier_connexion_2fa_vue,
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

urlpatterns_plateforme = [
    path("plateforme/sessions/", plateforme_sessions_vue, name="plateforme-sessions"),
    path(
        "plateforme/sessions/<str:id_session>/revoquer/",
        plateforme_revoquer_session_vue,
        name="plateforme-session-revoke",
    ),
    path(
        "plateforme/tentatives-connexion/",
        plateforme_tentatives_connexion_vue,
        name="plateforme-login-attempts",
    ),
    path(
        "plateforme/utilisateurs/<str:id_utilisateur>/role-plateforme/",
        plateforme_role_utilisateur_vue,
        name="plateforme-user-role",
    ),
]

urlpatterns = [
    path("token/", connexion_token_vue, name="auth-token"),
    path("2fa/verifier-connexion/", verifier_connexion_2fa_vue, name="auth-2fa-verify-login"),
    path("2fa/configurer/", configurer_2fa_vue, name="auth-2fa-setup"),
    path("2fa/activer/", activer_2fa_vue, name="auth-2fa-activate"),
    path("2fa/desactiver/", desactiver_2fa_vue, name="auth-2fa-disable"),
    path("2fa/codes-secours/", regenerer_codes_secours_2fa_vue, name="auth-2fa-backup-codes"),
    path("sessions/", mes_sessions_actives_vue, name="auth-sessions"),
    path("sessions/<str:id_session>/revoquer/", revoquer_ma_session_vue, name="auth-session-revoke"),
    path("admin-session/", ouvrir_session_admin_vue, name="auth-admin-session"),
    path("refresh/", rafraichir_token_vue, name="auth-refresh"),
    path("logout/", deconnexion_vue, name="auth-logout"),
    path("me/", profil_courant_vue, name="auth-me"),
    path("password/change/", changer_mot_de_passe_vue, name="auth-password-change"),
    path("password/reset/", demander_reinitialisation_vue, name="auth-password-reset"),
    path("password/reset/confirm/", confirmer_reinitialisation_vue, name="auth-password-reset-confirm"),
    path("google/config/", configuration_google_vue, name="auth-google-config"),
    path("google/login/", demarrer_connexion_google_vue, name="auth-google-login"),
    path("google/start/", demarrer_connexion_google_vue, name="auth-google-start"),
    path("google/callback/", retour_connexion_google_vue, name="auth-google-callback"),
    path("google/", connexion_google_vue, name="auth-google"),
    path("invitations/<str:jeton>/", verifier_invitation_publique_vue, name="invitation-verify"),
    path("invitations/<str:jeton>/activer/", activer_invitation_publique_vue, name="invitation-activate"),
]
