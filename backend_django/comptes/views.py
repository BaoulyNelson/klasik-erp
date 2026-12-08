"""Vues d'authentification (JWT cookies/Bearer, Google OAuth, profil, gestion comptes tenant et invitations)."""
import secrets
import time
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.utils import timezone
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from api.permissions import PermissionTenantRBAC
from comptes.models import AffiliationEtablissement, InvitationUtilisateur, Utilisateur
from comptes.serializers import (
    ActivationInvitationSerializer,
    CreationInvitationIndividuelleSerializer,
    CreationInvitationsGroupeSerializer,
    CreationUtilisateurTenantSerializer,
    InvitationUtilisateurSerializer,
    UtilisateurSerializer,
)
from etablissements.models import Etablissement
from etablissements.serializers import EtablissementSerializer


def _attacher_cookies_jwt(reponse: Response, refresh: RefreshToken) -> None:
    secure = settings.SECURE_COOKIES
    samesite = "None" if secure else "Lax"
    reponse.set_cookie(
        key=settings.JWT_COOKIE_ACCESS,
        value=str(refresh.access_token),
        httponly=True,
        secure=secure,
        samesite=samesite,
        max_age=1800,
    )
    reponse.set_cookie(
        key=settings.JWT_COOKIE_REFRESH,
        value=str(refresh),
        httponly=True,
        secure=secure,
        samesite=samesite,
        max_age=7 * 86400,
    )


def _charge_utilisateur_etablissements(utilisateur: Utilisateur) -> dict:
    etabs_affilies = Etablissement.objects.filter(
        affiliations_utilisateurs__utilisateur=utilisateur
    ).distinct()
    return {
        "utilisateur": UtilisateurSerializer(utilisateur).data,
        "etablissements": EtablissementSerializer(etabs_affilies, many=True).data,
        "besoin_etablissement": (
            not utilisateur.est_super_admin_plateforme and etabs_affilies.count() == 0
        ),
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def connexion_token_vue(request):
    identifiant = str(request.data.get("courriel") or request.data.get("identifiant") or "").strip().lower()
    mot_de_passe = str(request.data.get("mot_de_passe") or request.data.get("password") or "")
    if not identifiant or not mot_de_passe:
        return Response(
            {"detail": "Courriel et mot de passe requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    utilisateur = authenticate(request, username=identifiant, password=mot_de_passe)
    if not utilisateur:
        return Response(
            {"detail": "Identifiants invalides."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    if not utilisateur.est_actif:
        return Response(
            {"detail": "Ce compte utilisateur est actuellement désactivé."},
            status=status.HTTP_403_FORBIDDEN,
        )

    refresh = RefreshToken.for_user(utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh)
    return reponse


@api_view(["POST"])
@permission_classes([AllowAny])
def rafraichir_token_vue(request):
    refresh_raw = request.COOKIES.get(settings.JWT_COOKIE_REFRESH) or request.data.get("refresh")
    if not refresh_raw:
        return Response({"detail": "Jeton de rafraîchissement absent."}, status=status.HTTP_401_UNAUTHORIZED)
    try:
        refresh = RefreshToken(refresh_raw)
        user_id = refresh.get("user_id")
        utilisateur = Utilisateur.objects.filter(id=user_id, est_actif=True).first()
        if not utilisateur:
            return Response({"detail": "Compte introuvable ou inactif."}, status=status.HTTP_401_UNAUTHORIZED)
        nouveau_refresh = RefreshToken.for_user(utilisateur)
        reponse = Response({"ok": True, "access": str(nouveau_refresh.access_token)})
        _attacher_cookies_jwt(reponse, nouveau_refresh)
        return reponse
    except TokenError:
        return Response({"detail": "Session expirée."}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(["POST"])
@permission_classes([AllowAny])
def deconnexion_vue(request):
    reponse = Response({"ok": True})
    reponse.delete_cookie(settings.JWT_COOKIE_ACCESS)
    reponse.delete_cookie(settings.JWT_COOKIE_REFRESH)
    return reponse


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def profil_courant_vue(request):
    utilisateur: Utilisateur = request.user
    if request.method == "GET":
        return Response(_charge_utilisateur_etablissements(utilisateur))

    champs_autorises = {
        "nom_complet",
        "telephone",
        "url_avatar",
        "biographie",
        "poste",
        "departement",
        "ville",
        "pays",
        "url_linkedin",
        "langue_preferee",
        "preferences_notifications",
    }
    donnees = {k: v for k, v in request.data.items() if k in champs_autorises}
    serializer = UtilisateurSerializer(utilisateur, data=donnees, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(_charge_utilisateur_etablissements(utilisateur))


@api_view(["POST"])
@permission_classes([AllowAny])
def connexion_google_vue(request):
    if not settings.DJANGO_GOOGLE_CLIENT_ID:
        return Response(
            {"detail": "Authentification Google non configurée sur le serveur (DJANGO_GOOGLE_CLIENT_ID manquant)."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    jeton = str(request.data.get("id_token") or request.data.get("credential") or "").strip()
    if not jeton:
        return Response({"detail": "Jeton Google requis."}, status=status.HTTP_400_BAD_REQUEST)

    try:
        info = google_id_token.verify_oauth2_token(
            jeton,
            google_requests.Request(),
            settings.DJANGO_GOOGLE_CLIENT_ID,
        )
    except Exception:
        return Response({"detail": "Jeton Google invalide ou expiré."}, status=status.HTTP_401_UNAUTHORIZED)

    if not info.get("email_verified"):
        return Response(
            {"detail": "L'adresse courriel Google doit être vérifiée."},
            status=status.HTTP_403_FORBIDDEN,
        )

    courriel = str(info.get("email") or "").strip().lower()
    if not courriel:
        return Response({"detail": "Aucun courriel dans le jeton Google."}, status=status.HTTP_400_BAD_REQUEST)

    nom_affiche = str(info.get("name") or courriel.split("@")[0])[:160]
    url_photo = str(info.get("picture") or "")[:1024]

    utilisateur = Utilisateur.objects.filter(courriel__iexact=courriel).first()
    if utilisateur:
        if not utilisateur.est_actif:
            return Response(
                {"detail": "Ce compte utilisateur est actuellement suspendu."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if url_photo and not utilisateur.url_avatar:
            utilisateur.url_avatar = url_photo
            utilisateur.save(update_fields=["url_avatar"])
    else:
        initiales = "".join(p[0].upper() for p in nom_affiche.split()[:2]) or "UG"
        utilisateur = Utilisateur.objects.create_user(
            courriel=courriel,
            password=None,
            nom_complet=nom_affiche,
            initiales_avatar=initiales,
            url_avatar=url_photo,
            mot_de_passe_mis_a_jour_le=timezone.now(),
        )

    refresh = RefreshToken.for_user(utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh)
    return reponse


class UtilisateursTenantViewSet(viewsets.ModelViewSet):
    """Gestion des comptes utilisateurs affiliés à l'établissement actif."""

    serializer_class = UtilisateurSerializer
    permission_classes = [PermissionTenantRBAC]

    def obtenir_id_etablissement_courant(self) -> str:
        return str(
            self.kwargs.get("id_etablissement")
            or self.request.headers.get("X-Etablissement-Id")
            or ""
        ).strip()

    def obtenir_permission_requise(self, request) -> str:
        return "comptes:gerer"

    def get_queryset(self):
        etab_id = self.obtenir_id_etablissement_courant()
        return Utilisateur.objects.filter(affiliations__etablissement_id=etab_id).distinct()

    def create(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer = CreationUtilisateurTenantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        if d["id_role"] == "SUPER_ADMIN":
            raise PermissionDenied("Impossible d'attribuer SUPER_ADMIN depuis un établissement.")

        courriel_norm = d["courriel"].strip().lower()
        if Utilisateur.objects.filter(courriel__iexact=courriel_norm).exists():
            return Response(
                {"detail": "Un compte existe déjà avec ce courriel."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        initiales = "".join(p[0].upper() for p in d["nom_complet"].split()[:2]) or "UT"
        utilisateur = Utilisateur.objects.create_user(
            courriel=courriel_norm,
            password=d["mot_de_passe"],
            nom_complet=d["nom_complet"],
            telephone=d.get("telephone", ""),
            initiales_avatar=initiales,
            ids_apprenants_lies=d.get("ids_apprenants_lies", []),
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur,
            etablissement_id=etab_id,
            id_role=d["id_role"],
            fonction_locale=d.get("fonction_locale", ""),
        )
        return Response(UtilisateurSerializer(utilisateur).data, status=status.HTTP_201_CREATED)


def _envoyer_courriel_invitation(request, invitation: InvitationUtilisateur) -> dict:
    origine_client = str(request.headers.get("Origin") or settings.CORS_ALLOWED_ORIGINS[0]).rstrip("/")
    lien_activation = f"{origine_client}/?invitation={invitation.jeton}"
    sujet = f"Invitation à rejoindre {invitation.etablissement.nom}"
    corps = (
        f"Bonjour {invitation.nom_complet},\n\n"
        f"{invitation.invite_par_nom or 'L’administration'} vous invite à rejoindre "
        f"{invitation.etablissement.nom} ({invitation.fonction_locale or invitation.id_role}).\n"
        f"Ce lien unique expire dans 48 heures ({invitation.expire_le.isoformat()}).\n\n"
        f"Activez votre compte : {lien_activation}\n"
    )
    send_mail(
        subject=sujet,
        message=corps,
        from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@klasik-erp.org"),
        recipient_list=[invitation.courriel],
        fail_silently=True,
    )
    return {"sujet": sujet, "corps": corps, "lien_activation": lien_activation}


class InvitationsTenantViewSet(viewsets.ModelViewSet):
    """Gestion complète des invitations (individuelle, groupe multi-lignes / Excel, renvoi 48h, révocation)."""

    serializer_class = InvitationUtilisateurSerializer
    permission_classes = [PermissionTenantRBAC]

    def obtenir_id_etablissement_courant(self) -> str:
        return str(
            self.kwargs.get("id_etablissement")
            or self.request.headers.get("X-Etablissement-Id")
            or ""
        ).strip()

    def obtenir_permission_requise(self, request) -> str:
        return "comptes:gerer"

    def get_queryset(self):
        etab_id = self.obtenir_id_etablissement_courant()
        return InvitationUtilisateur.objects.select_related("etablissement").filter(
            etablissement_id=etab_id
        )

    def create(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        etablissement = Etablissement.objects.filter(id=etab_id).first()
        if not etablissement:
            return Response({"detail": "Établissement introuvable."}, status=status.HTTP_404_NOT_FOUND)

        serializer = CreationInvitationIndividuelleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        if d["id_role"] == "SUPER_ADMIN":
            raise PermissionDenied("Impossible d'attribuer SUPER_ADMIN par invitation.")

        courriel_norm = d["courriel"].strip().lower()
        if Utilisateur.objects.filter(
            courriel__iexact=courriel_norm,
            affiliations__etablissement_id=etab_id,
        ).exists():
            return Response(
                {"detail": "Cet utilisateur est déjà membre de l'établissement."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        maintenant = timezone.now()
        InvitationUtilisateur.objects.filter(
            etablissement_id=etab_id,
            courriel__iexact=courriel_norm,
            statut="EN_ATTENTE",
        ).update(statut="REVOQUEE", revoquee_le=maintenant)

        invitation = InvitationUtilisateur.objects.create(
            id=f"inv-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
            jeton=secrets.token_urlsafe(24),
            etablissement=etablissement,
            nom_complet=d["nom_complet"].strip(),
            courriel=courriel_norm,
            telephone=d.get("telephone", "").strip(),
            id_role=d["id_role"],
            fonction_locale=d.get("fonction_locale", "").strip() or d["id_role"],
            double_facteur_actif=d.get("double_facteur_actif", False),
            statut="EN_ATTENTE",
            origine="INDIVIDUELLE",
            expire_le=maintenant + timedelta(hours=48),
            dernier_envoi_le=maintenant,
            nombre_envois=1,
            invite_par=request.user,
            invite_par_nom=getattr(request.user, "nom_complet", request.user.courriel),
        )
        apercu = _envoyer_courriel_invitation(request, invitation)
        donnees = InvitationUtilisateurSerializer(invitation).data
        donnees["apercu_local"] = apercu
        return Response(donnees, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="groupe")
    def creer_groupe(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        etablissement = Etablissement.objects.filter(id=etab_id).first()
        if not etablissement:
            return Response({"detail": "Établissement introuvable."}, status=status.HTTP_404_NOT_FOUND)

        serializer = CreationInvitationsGroupeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        maintenant = timezone.now()
        membres_existants = set(
            Utilisateur.objects.filter(affiliations__etablissement_id=etab_id).values_list(
                "courriel", flat=True
            )
        )
        membres_existants = {c.lower() for c in membres_existants}

        vus: set[str] = set()
        creees: list[InvitationUtilisateur] = []
        ignorees = 0

        for idx, ligne in enumerate(d["lignes"]):
            courriel_norm = ligne["courriel"].strip().lower()
            if (
                ligne["id_role"] == "SUPER_ADMIN"
                or courriel_norm in vus
                or courriel_norm in membres_existants
            ):
                ignorees += 1
                continue
            vus.add(courriel_norm)

            InvitationUtilisateur.objects.filter(
                etablissement_id=etab_id,
                courriel__iexact=courriel_norm,
                statut="EN_ATTENTE",
            ).update(statut="REVOQUEE", revoquee_le=maintenant)

            invitation = InvitationUtilisateur.objects.create(
                id=f"inv-{int(time.time() * 1000)}-{idx}-{secrets.token_hex(2)}",
                jeton=secrets.token_urlsafe(24),
                etablissement=etablissement,
                nom_complet=ligne["nom_complet"].strip(),
                courriel=courriel_norm,
                telephone=ligne.get("telephone", "").strip(),
                id_role=ligne["id_role"],
                fonction_locale=ligne.get("fonction_locale", "").strip() or ligne["id_role"],
                double_facteur_actif=d.get("double_facteur_actif", False),
                statut="EN_ATTENTE",
                origine=d["origine"],
                expire_le=maintenant + timedelta(hours=48),
                dernier_envoi_le=maintenant,
                nombre_envois=1,
                invite_par=request.user,
                invite_par_nom=getattr(request.user, "nom_complet", request.user.courriel),
            )
            _envoyer_courriel_invitation(request, invitation)
            creees.append(invitation)

        return Response(
            {
                "creees": len(creees),
                "ignorees": ignorees,
                "invitations": InvitationUtilisateurSerializer(creees, many=True).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="renvoyer")
    def renvoyer(self, request, *args, **kwargs):
        invitation: InvitationUtilisateur = self.get_object()
        if invitation.statut == "ACCEPTEE":
            return Response({"detail": "Invitation déjà acceptée."}, status=status.HTTP_400_BAD_REQUEST)
        maintenant = timezone.now()
        if invitation.statut == "REVOQUEE":
            invitation.jeton = secrets.token_urlsafe(24)
        invitation.statut = "EN_ATTENTE"
        invitation.revoquee_le = None
        invitation.expire_le = maintenant + timedelta(hours=48)
        invitation.dernier_envoi_le = maintenant
        invitation.nombre_envois += 1
        invitation.save()
        apercu = _envoyer_courriel_invitation(request, invitation)
        donnees = InvitationUtilisateurSerializer(invitation).data
        donnees["apercu_local"] = apercu
        return Response(donnees)

    @action(detail=True, methods=["post"], url_path="revoquer")
    def revoquer(self, request, *args, **kwargs):
        invitation: InvitationUtilisateur = self.get_object()
        if invitation.statut == "ACCEPTEE":
            return Response({"detail": "Invitation déjà activée."}, status=status.HTTP_400_BAD_REQUEST)
        invitation.statut = "REVOQUEE"
        invitation.revoquee_le = timezone.now()
        invitation.save(update_fields=["statut", "revoquee_le"])
        return Response(InvitationUtilisateurSerializer(invitation).data)


@api_view(["GET"])
@permission_classes([AllowAny])
def verifier_invitation_publique_vue(request, jeton: str):
    invitation = (
        InvitationUtilisateur.objects.select_related("etablissement")
        .filter(jeton=jeton.strip())
        .first()
    )
    if not invitation:
        return Response({"detail": "Lien d'invitation introuvable."}, status=status.HTTP_404_NOT_FOUND)
    return Response(
        {
            "invitation": InvitationUtilisateurSerializer(invitation).data,
            "etablissement": EtablissementSerializer(invitation.etablissement).data,
            "utilisateur_existant": Utilisateur.objects.filter(
                courriel__iexact=invitation.courriel
            ).exists(),
        }
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def activer_invitation_publique_vue(request, jeton: str):
    invitation = (
        InvitationUtilisateur.objects.select_related("etablissement")
        .filter(jeton=jeton.strip())
        .first()
    )
    if not invitation:
        return Response({"detail": "Lien d'invitation invalide."}, status=status.HTTP_404_NOT_FOUND)

    statut_eff = invitation.statut_effectif
    if statut_eff != "EN_ATTENTE":
        return Response(
            {"detail": f"Invitation inutilisable ({statut_eff}).", "statut": statut_eff},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = ActivationInvitationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    mot_de_passe = serializer.validated_data["mot_de_passe"].strip()

    courriel_norm = invitation.courriel.strip().lower()
    utilisateur = Utilisateur.objects.filter(courriel__iexact=courriel_norm).first()
    maintenant = timezone.now()

    if utilisateur:
        utilisateur.set_password(mot_de_passe)
        utilisateur.est_actif = True
        utilisateur.doit_changer_mot_de_passe = False
        utilisateur.mot_de_passe_mis_a_jour_le = maintenant
        utilisateur.double_facteur_actif = (
            utilisateur.double_facteur_actif or invitation.double_facteur_actif
        )
        utilisateur.save()
    else:
        initiales = "".join(p[0].upper() for p in invitation.nom_complet.split()[:2]) or "UT"
        utilisateur = Utilisateur.objects.create_user(
            courriel=courriel_norm,
            password=mot_de_passe,
            nom_complet=invitation.nom_complet,
            telephone=invitation.telephone or invitation.etablissement.telephone,
            initiales_avatar=initiales,
            double_facteur_actif=invitation.double_facteur_actif,
            mot_de_passe_mis_a_jour_le=maintenant,
        )

    AffiliationEtablissement.objects.update_or_create(
        utilisateur=utilisateur,
        etablissement=invitation.etablissement,
        defaults={
            "id_role": invitation.id_role,
            "fonction_locale": invitation.fonction_locale,
        },
    )

    invitation.statut = "ACCEPTEE"
    invitation.acceptee_le = maintenant
    invitation.save(update_fields=["statut", "acceptee_le"])

    refresh = RefreshToken.for_user(utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh)
    return reponse

