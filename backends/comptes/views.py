"""Vues d'authentification (JWT cookies/Bearer, Google OAuth, OTP reset, profil, comptes tenant et invitations)."""
import base64
import hashlib
import hmac
import json
import logging
import re
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, login, logout as django_logout
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.core import signing
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db import transaction
from django.http import HttpResponse, HttpResponseRedirect
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import status, viewsets
from rest_framework.decorators import (
    action,
    api_view,
    authentication_classes,
    permission_classes,
    throttle_classes,
)
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from api.permissions import PermissionTenantRBAC, a_permission_plateforme
from comptes.models import (
    AffiliationEtablissement,
    InvitationUtilisateur,
    JetonReinitialisation,
    SessionActiveUtilisateur,
    TentativeConnexion,
    Utilisateur,
)
from comptes.serializers import (
    ActivationInvitationSerializer,
    ChangementMotDePasseSerializer,
    ConfirmationReinitialisationSerializer,
    CreationInvitationIndividuelleSerializer,
    CreationInvitationsGroupeSerializer,
    CreationUtilisateurTenantSerializer,
    DemandeReinitialisationSerializer,
    InvitationUtilisateurSerializer,
    ModificationUtilisateurTenantSerializer,
    SessionActiveUtilisateurSerializer,
    TentativeConnexionSerializer,
    UtilisateurPlateformeSerializer,
    UtilisateurSerializer,
)
from comptes.totp import (
    construire_uri_otpauth,
    generer_codes_secours,
    generer_secret_totp,
    verifier_code_totp,
    verifier_et_consommer_code_secours,
)
from etablissements.models import ConfigurationPlateforme, Etablissement
from etablissements.serializers import EtablissementSerializer
from scolarite.models import Apprenant
from securite.services import enregistrer_audit

logger = logging.getLogger(__name__)


class ThrottleConnexion(AnonRateThrottle):
    scope = "auth_login"


class ThrottleInvitationPublique(AnonRateThrottle):
    scope = "invitation_public"


class ThrottleReinitDemande(AnonRateThrottle):
    scope = "password_reset"


class ThrottleReinitConfirm(AnonRateThrottle):
    scope = "password_reset_confirm"


def _normaliser_telephone_recherche(brut: str) -> str:
    nettoye = re.sub(r"[\s().-]", "", brut.strip())
    return nettoye


def _trouver_utilisateur_par_identifiant(identifiant: str) -> Utilisateur | None:
    ident_propre = identifiant.strip()
    if not ident_propre:
        return None
    par_courriel = Utilisateur.objects.filter(courriel__iexact=ident_propre.lower()).first()
    if par_courriel:
        return par_courriel

    if "@" not in ident_propre:
        par_username = Utilisateur.objects.filter(nom_utilisateur__iexact=ident_propre.lower()).first()
        if par_username:
            return par_username

    tel_norm = _normaliser_telephone_recherche(ident_propre)
    if len(tel_norm) >= 6:
        correspondances = list(
            Utilisateur.objects.filter(telephone__in=[ident_propre, tel_norm])[:2]
        )
        if len(correspondances) == 1:
            return correspondances[0]
    return None


def _masquer_identifiant(valeur: str) -> str:
    brut = valeur.strip()
    if "@" in brut:
        local, domaine = brut.split("@", 1)
        prefixe = local[:2] if len(local) >= 2 else local[:1]
        return f"{prefixe}***@{domaine}"
    if len(brut) >= 4:
        return f"{brut[:2]}***{brut[-2:]}"
    return "***"


def _attacher_cookies_jwt(
    reponse: Response,
    refresh: RefreshToken,
    request=None,
) -> None:
    secure = bool(
        settings.SECURE_COOKIES
        or (
            request
            and (
                request.is_secure()
                or "https" in str(request.META.get("HTTP_X_FORWARDED_PROTO") or "").lower()
            )
        )
    )
    samesite = getattr(settings, "JWT_COOKIE_SAMESITE", "Lax")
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


def revoquer_jeton_rafraichissement(request) -> None:
    refresh_raw = request.COOKIES.get(settings.JWT_COOKIE_REFRESH)
    if not refresh_raw and hasattr(request, "data"):
        refresh_raw = request.data.get("refresh")
    if refresh_raw:
        try:
            RefreshToken(refresh_raw).blacklist()
        except Exception:
            pass


def supprimer_cookies_jwt(reponse) -> None:
    secure = settings.SECURE_COOKIES
    samesite = getattr(settings, "JWT_COOKIE_SAMESITE", "Lax")
    for cle_cookie in (settings.JWT_COOKIE_ACCESS, settings.JWT_COOKIE_REFRESH):
        reponse.set_cookie(
            key=cle_cookie,
            value="",
            max_age=0,
            expires="Thu, 01 Jan 1970 00:00:00 GMT",
            path="/",
            httponly=True,
            secure=secure,
            samesite=samesite,
        )


def _ip_client_requete(request) -> str | None:
    transmis = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if transmis:
        return transmis.split(",")[0].strip()[:45] or None
    ip = str(request.META.get("REMOTE_ADDR") or "").strip()
    return ip[:45] if ip else None


def _ua_requete(request) -> str:
    return str(request.META.get("HTTP_USER_AGENT") or "")[:255]


def _creer_session_et_jetons(
    request,
    utilisateur: Utilisateur,
    methode: str = "MOT_DE_PASSE",
) -> tuple[RefreshToken, SessionActiveUtilisateur]:
    id_session = f"sess-{int(time.time() * 1000)}-{secrets.token_hex(4)}"
    refresh = RefreshToken.for_user(utilisateur)
    refresh["id_session"] = id_session
    refresh.access_token["id_session"] = id_session
    jti = str(refresh.get("jti") or "")
    session = SessionActiveUtilisateur.objects.create(
        id=id_session,
        utilisateur=utilisateur,
        jti_refresh=jti,
        adresse_ip=_ip_client_requete(request),
        agent_utilisateur=_ua_requete(request),
        methode_connexion=methode,
    )
    utilisateur.derniere_activite_le = timezone.now()
    utilisateur.save(update_fields=["derniere_activite_le"])
    return refresh, session


def _synchroniser_session_admin_si_staff(request, utilisateur: Utilisateur) -> None:
    if not (
        utilisateur.is_active
        and getattr(utilisateur, "est_actif", True)
        and (utilisateur.is_staff or utilisateur.is_superuser)
    ):
        return
    http_request = getattr(request, "_request", request)
    login(
        http_request,
        utilisateur,
        backend="django.contrib.auth.backends.ModelBackend",
    )


def _charge_utilisateur_etablissements(utilisateur: Utilisateur) -> dict:
    etabs_affilies = Etablissement.objects.filter(
        affiliations_utilisateurs__utilisateur=utilisateur,
        est_supprime=False,
    ).distinct()
    return {
        "utilisateur": UtilisateurSerializer(utilisateur).data,
        "etablissements": EtablissementSerializer(etabs_affilies, many=True).data,
        "besoin_etablissement": (
            not utilisateur.est_super_admin_plateforme and etabs_affilies.count() == 0
        ),
    }


def _valider_ids_apprenants_tenant(ids_candidats: list, etab_id: str) -> list[str]:
    if not ids_candidats:
        return []
    ids_propres = [str(x).strip() for x in ids_candidats if str(x).strip()]
    trouves = set(
        Apprenant.objects.filter(id_etablissement_id=etab_id, id__in=ids_propres).values_list("id", flat=True)
    )
    invalides = [x for x in ids_propres if x not in trouves]
    if invalides:
        raise ValidationError(
            {"ids_apprenants_lies": "Certains apprenants liés n'appartiennent pas à cet établissement."}
        )
    return ids_propres


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleConnexion])
@ensure_csrf_cookie
def connexion_token_vue(request):
    identifiant = str(request.data.get("courriel") or request.data.get("identifiant") or "").strip().lower()
    mot_de_passe = str(request.data.get("mot_de_passe") or request.data.get("password") or "")
    if not identifiant or not mot_de_passe:
        return Response(
            {"detail": "Courriel et mot de passe requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    maintenant = timezone.now()
    ip_client = _ip_client_requete(request)
    ua_client = _ua_requete(request)
    candidat = _trouver_utilisateur_par_identifiant(identifiant)
    if candidat and candidat.auth_provider == "google" and not candidat.has_usable_password():
        return Response(
            {
                "detail": "Ce compte utilise Google. Connectez-vous avec Google ou définissez un mot de passe dans votre profil.",
                "code": "GOOGLE_ACCOUNT_ONLY",
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    if candidat and candidat.verrouille_jusqua and candidat.verrouille_jusqua > maintenant:
        TentativeConnexion.objects.create(
            identifiant=identifiant[:160],
            utilisateur=candidat,
            succes=False,
            motif_echec="COMPTE_VERROUILLE",
            adresse_ip=ip_client,
            agent_utilisateur=ua_client,
        )
        return Response(
            {"detail": "Compte temporairement verrouillé suite à plusieurs échecs. Réessayez plus tard."},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )

    username_auth = candidat.courriel if candidat else identifiant
    utilisateur = authenticate(request, username=username_auth, password=mot_de_passe)
    if not utilisateur:
        if candidat:
            echec = candidat.tentatives_connexion_echouees + 1
            candidat.tentatives_connexion_echouees = echec
            if echec >= 5:
                candidat.verrouille_jusqua = maintenant + timedelta(minutes=15)
            candidat.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])
        TentativeConnexion.objects.create(
            identifiant=identifiant[:160],
            utilisateur=candidat,
            succes=False,
            motif_echec="IDENTIFIANTS_INVALIDES",
            adresse_ip=ip_client,
            agent_utilisateur=ua_client,
        )
        return Response(
            {"detail": "Identifiants invalides."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if not utilisateur.est_actif:
        TentativeConnexion.objects.create(
            identifiant=identifiant[:160],
            utilisateur=utilisateur,
            succes=False,
            motif_echec="COMPTE_DESACTIVE",
            adresse_ip=ip_client,
            agent_utilisateur=ua_client,
        )
        return Response(
            {"detail": "Ce compte utilisateur est actuellement désactivé."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if utilisateur.tentatives_connexion_echouees > 0 or utilisateur.verrouille_jusqua is not None:
        utilisateur.tentatives_connexion_echouees = 0
        utilisateur.verrouille_jusqua = None
        utilisateur.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])

    if utilisateur.double_facteur_actif and utilisateur.secret_totp_2fa:
        signer = TimestampSigner(salt="klasik-2fa-challenge")
        jeton_2fa = signer.sign(f"{utilisateur.id}:MOT_DE_PASSE")
        return Response(
            {
                "necessite_2fa": True,
                "jeton_2fa_temporaire": jeton_2fa,
                "utilisateur_masque": _masquer_identifiant(utilisateur.courriel),
            },
            status=status.HTTP_200_OK,
        )

    TentativeConnexion.objects.create(
        identifiant=identifiant[:160],
        utilisateur=utilisateur,
        succes=True,
        adresse_ip=ip_client,
        agent_utilisateur=ua_client,
    )

    premiere_aff = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).first()
    if premiere_aff:
        enregistrer_audit(
            etablissement_id=premiere_aff.etablissement_id,
            utilisateur=utilisateur,
            role=premiere_aff.id_role,
            action="Connexion authentifiée par mot de passe",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )

    refresh, _ = _creer_session_et_jetons(request, utilisateur, methode="MOT_DE_PASSE")
    _synchroniser_session_admin_si_staff(request, utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh, request)
    return reponse


_LANGUES_VERS_CODE = {
    "fr": "fr",
    "français": "fr",
    "francais": "fr",
    "en": "en",
    "english": "en",
    "es": "es",
    "español": "es",
    "espanol": "es",
    "ht": "ht",
    "créole haïtien": "ht",
    "creole haitien": "ht",
    "kreyòl ayisyen": "ht",
}


def _normaliser_code_langue(valeur: object) -> str | None:
    if not isinstance(valeur, str):
        return None
    brut = valeur.strip().lower()
    if not brut:
        return None
    if brut in _LANGUES_VERS_CODE:
        return _LANGUES_VERS_CODE[brut]
    racine = brut.split("-")[0].split("_")[0]
    return _LANGUES_VERS_CODE.get(racine)


@api_view(["POST"])
@permission_classes([AllowAny])
def ouvrir_session_admin_vue(request):
    http_request = getattr(request, "_request", request)
    utilisateur = getattr(http_request, "user", None)
    if not getattr(utilisateur, "is_authenticated", False):
        utilisateur = getattr(request, "user", None)
    if not getattr(utilisateur, "is_authenticated", False):
        raise PermissionDenied("Une session administrateur Django est requise.")
    if not (
        utilisateur.is_active
        and utilisateur.is_staff
        and utilisateur.is_superuser
        and utilisateur.est_super_admin_plateforme
    ):
        raise PermissionDenied("L’administration Django est réservée au super-administrateur.")

    login(
        http_request,
        utilisateur,
        backend="django.contrib.auth.backends.ModelBackend",
    )
    refresh, _session = _creer_session_et_jetons(http_request, utilisateur, "DJANGO_ADMIN")

    code_langue = (
        _normaliser_code_langue(request.data.get("langue"))
        or _normaliser_code_langue(request.COOKIES.get("klasik_langue"))
        or _normaliser_code_langue(getattr(utilisateur, "langue_preferee", ""))
        or "fr"
    )
    request._request.session["klasik_langue"] = code_langue
    if code_langue != _normaliser_code_langue(getattr(utilisateur, "langue_preferee", "")):
        libelle_map = {"fr": "Français", "en": "English", "es": "Español", "ht": "Créole haïtien"}
        utilisateur.langue_preferee = libelle_map.get(code_langue, "Français")
        utilisateur.save(update_fields=["langue_preferee"])

    reponse = Response(status=status.HTTP_204_NO_CONTENT)
    _attacher_cookies_jwt(reponse, refresh, request)
    reponse.set_cookie(
        key="klasik_langue",
        value=code_langue,
        httponly=False,
        secure=settings.SECURE_COOKIES,
        samesite=getattr(settings, "JWT_COOKIE_SAMESITE", "Lax"),
        max_age=365 * 86400,
    )
    return reponse


@api_view(["POST"])
@permission_classes([AllowAny])
def rafraichir_token_vue(request):
    refresh_raw = request.COOKIES.get(settings.JWT_COOKIE_REFRESH) or request.data.get("refresh")
    if not refresh_raw:
        return Response({"detail": "Jeton de rafraîchissement absent."}, status=status.HTTP_401_UNAUTHORIZED)
    try:
        refresh = RefreshToken(refresh_raw)
        id_session = refresh.get("id_session")
        if id_session:
            session_courante = SessionActiveUtilisateur.objects.filter(id=id_session).first()
            if session_courante and session_courante.revoquee:
                return Response({"detail": "Session révoquée."}, status=status.HTTP_401_UNAUTHORIZED)
        user_id = refresh.get("user_id")
        utilisateur = Utilisateur.objects.filter(id=user_id, est_actif=True).first()
        if not utilisateur:
            return Response({"detail": "Compte introuvable ou inactif."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            refresh.blacklist()
        except Exception:
            pass
        nouveau_refresh = RefreshToken.for_user(utilisateur)
        if id_session:
            nouveau_refresh["id_session"] = id_session
            nouveau_refresh.access_token["id_session"] = id_session
            SessionActiveUtilisateur.objects.filter(id=id_session).update(
                jti_refresh=str(nouveau_refresh.get("jti") or ""),
                derniere_activite_le=timezone.now(),
            )
        reponse = Response({"ok": True, "access": str(nouveau_refresh.access_token)})
        _attacher_cookies_jwt(reponse, nouveau_refresh, request)
        return reponse
    except TokenError:
        return Response({"detail": "Session expirée."}, status=status.HTTP_401_UNAUTHORIZED)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def deconnexion_vue(request):
    refresh_raw = request.COOKIES.get(settings.JWT_COOKIE_REFRESH) or (
        request.data.get("refresh") if hasattr(request, "data") else None
    )
    if refresh_raw:
        try:
            rt = RefreshToken(refresh_raw)
            id_session = rt.get("id_session")
            if id_session:
                SessionActiveUtilisateur.objects.filter(id=id_session).update(
                    revoquee=True, revoquee_le=timezone.now()
                )
        except Exception:
            pass
    revoquer_jeton_rafraichissement(request)
    django_logout(request._request)
    reponse = Response({"ok": True})
    supprimer_cookies_jwt(reponse)
    return reponse


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
@ensure_csrf_cookie
def profil_courant_vue(request):
    utilisateur: Utilisateur = request.user
    if request.method == "GET":
        return Response(_charge_utilisateur_etablissements(utilisateur))

    champs_autorises = {
        "nom_complet",
        "nom_utilisateur",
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
        "double_facteur_actif",
    }
    donnees = {k: v for k, v in request.data.items() if k in champs_autorises}
    serializer = UtilisateurSerializer(utilisateur, data=donnees, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(_charge_utilisateur_etablissements(utilisateur))


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def changer_mot_de_passe_vue(request):
    utilisateur: Utilisateur = request.user
    serializer = ChangementMotDePasseSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    ancien = str(serializer.validated_data.get("ancien_mot_de_passe") or "")
    nouveau = str(serializer.validated_data["nouveau_mot_de_passe"])

    if not utilisateur.doit_changer_mot_de_passe and utilisateur.has_usable_password():
        if not ancien or not utilisateur.check_password(ancien):
            return Response(
                {"detail": "Mot de passe actuel incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    if ancien and ancien == nouveau:
        return Response(
            {"detail": "Le nouveau mot de passe doit être différent de l'ancien."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_password(nouveau, user=utilisateur)
    except DjangoValidationError as exc:
        return Response({"nouveau_mot_de_passe": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    utilisateur.set_password(nouveau)
    utilisateur.doit_changer_mot_de_passe = False
    utilisateur.mot_de_passe_mis_a_jour_le = timezone.now()
    utilisateur.tentatives_connexion_echouees = 0
    utilisateur.verrouille_jusqua = None
    utilisateur.save(
        update_fields=[
            "password",
            "doit_changer_mot_de_passe",
            "mot_de_passe_mis_a_jour_le",
            "tentatives_connexion_echouees",
            "verrouille_jusqua",
        ]
    )

    premiere_aff = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).first()
    if premiere_aff:
        enregistrer_audit(
            etablissement_id=premiere_aff.etablissement_id,
            utilisateur=utilisateur,
            role=premiere_aff.id_role,
            action="Mise à jour mot de passe personnel",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )
    return Response({"utilisateur": UtilisateurSerializer(utilisateur).data})


def _hash_otp(code: str) -> str:
    return hashlib.sha256(code.strip().encode("utf-8")).hexdigest()


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleReinitDemande])
@transaction.atomic
def demander_reinitialisation_vue(request):
    serializer = DemandeReinitialisationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    identifiant = str(
        serializer.validated_data.get("identifiant")
        or serializer.validated_data.get("courriel")
        or ""
    ).strip()
    if not identifiant:
        return Response(
            {"detail": "Courriel ou numéro de téléphone requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    utilisateur = _trouver_utilisateur_par_identifiant(identifiant)
    if not utilisateur or not utilisateur.est_actif:
        return Response(
            {
                "ok": True,
                "cible_masquee": _masquer_identifiant(identifiant),
            },
            status=status.HTTP_200_OK,
        )

    maintenant = timezone.now()
    JetonReinitialisation.objects.filter(
        utilisateur=utilisateur, utilise_le__isnull=True
    ).update(utilise_le=maintenant)

    code_otp = f"{secrets.randbelow(900000) + 100000}"
    JetonReinitialisation.objects.create(
        utilisateur=utilisateur,
        empreinte=_hash_otp(code_otp),
        expire_le=maintenant + timedelta(minutes=15),
    )

    sujet = "Code de réinitialisation de votre mot de passe — Klasik ERP"
    corps = (
        f"Bonjour {utilisateur.nom_complet},\n\n"
        f"Votre code de vérification à usage unique est : {code_otp}\n"
        f"Ce code expire dans 15 minutes.\n\n"
        f"Si vous n'êtes pas à l'origine de cette demande, ignorez ce message."
    )
    email_backend = str(getattr(settings, "EMAIL_BACKEND", "")).lower()
    envoi_reussi = True
    try:
        send_mail(
            subject=sujet,
            message=corps,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@klasik-erp.org"),
            recipient_list=[utilisateur.courriel],
            fail_silently=False,
        )
    except Exception:
        envoi_reussi = False

    premiere_aff = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).first()
    if premiere_aff:
        enregistrer_audit(
            etablissement_id=premiere_aff.etablissement_id,
            utilisateur=utilisateur,
            role=premiere_aff.id_role,
            action="Demande de réinitialisation mot de passe (OTP)",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )

    reponse_data: dict[str, object] = {
        "ok": True,
        "cible_masquee": _masquer_identifiant(utilisateur.courriel),
    }
    if settings.DEBUG and "console" in email_backend and envoi_reussi:
        reponse_data["otp_demo"] = code_otp
    return Response(reponse_data, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleReinitConfirm])
@transaction.atomic
def confirmer_reinitialisation_vue(request):
    serializer = ConfirmationReinitialisationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    d = serializer.validated_data
    identifiant = str(d.get("identifiant") or d.get("courriel") or "").strip()
    code_saisi = str(d.get("code_otp") or d.get("code") or "").strip()
    nouveau = str(d["nouveau_mot_de_passe"])

    if not identifiant or not code_saisi:
        return Response(
            {"detail": "Identifiant et code de vérification requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    utilisateur = _trouver_utilisateur_par_identifiant(identifiant)
    if not utilisateur or not utilisateur.est_actif:
        return Response(
            {"detail": "Code de vérification invalide ou expiré."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    maintenant = timezone.now()
    jeton = (
        JetonReinitialisation.objects.select_for_update()
        .filter(utilisateur=utilisateur, utilise_le__isnull=True)
        .order_by("-cree_le")
        .first()
    )
    if not jeton or jeton.expire_le <= maintenant or jeton.tentatives_echouees >= 5:
        return Response(
            {"detail": "Code de vérification invalide ou expiré. Demandez un nouveau code."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not hmac.compare_digest(_hash_otp(code_saisi), jeton.empreinte):
        jeton.tentatives_echouees += 1
        champs = ["tentatives_echouees"]
        if jeton.tentatives_echouees >= 5:
            jeton.utilise_le = maintenant
            champs.append("utilise_le")
        jeton.save(update_fields=champs)
        return Response(
            {"detail": "Code de vérification incorrect."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_password(nouveau, user=utilisateur)
    except DjangoValidationError as exc:
        return Response(
            {"nouveau_mot_de_passe": list(exc.messages)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    utilisateur.set_password(nouveau)
    utilisateur.doit_changer_mot_de_passe = False
    utilisateur.mot_de_passe_mis_a_jour_le = maintenant
    utilisateur.tentatives_connexion_echouees = 0
    utilisateur.verrouille_jusqua = None
    utilisateur.save(
        update_fields=[
            "password",
            "doit_changer_mot_de_passe",
            "mot_de_passe_mis_a_jour_le",
            "tentatives_connexion_echouees",
            "verrouille_jusqua",
        ]
    )

    jeton.utilise_le = maintenant
    jeton.save(update_fields=["utilise_le"])

    premiere_aff = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).first()
    if premiere_aff:
        enregistrer_audit(
            etablissement_id=premiere_aff.etablissement_id,
            utilisateur=utilisateur,
            role=premiere_aff.id_role,
            action="Mot de passe réinitialisé via code OTP",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )
    return Response({"ok": True}, status=status.HTTP_200_OK)



def _google_client_id() -> str:
    return str(getattr(settings, "DJANGO_GOOGLE_CLIENT_ID", "")).strip()


def _google_client_secret() -> str:
    return str(getattr(settings, "DJANGO_GOOGLE_CLIENT_SECRET", "")).strip()


def _google_redirect_uri(request) -> str:
    configured = str(getattr(settings, "DJANGO_GOOGLE_REDIRECT_URI", "")).strip()
    if configured:
        return configured
    chemin = request.path.rsplit("/", 2)[0] + "/callback/"
    return request.build_absolute_uri(chemin)


GOOGLE_OAUTH_STATE_SALT = "klasik.google.oauth.state"


@api_view(["GET"])
@permission_classes([AllowAny])
def configuration_google_vue(_request):
    client_id = _google_client_id()
    client_secret_configure = bool(_google_client_secret())
    if not client_id:
        return Response(
            {"detail": "Authentification Google non configurée sur le serveur (DJANGO_GOOGLE_CLIENT_ID manquant)."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({
        "client_id": client_id,
        "google_client_id": client_id,
        "oauth_configured": client_secret_configure,
        "gis_available": True,
    })


def _origine_frontend_google(candidate: str = "") -> str:
    origine_configuree = urllib.parse.urlsplit(settings.FRONTEND_URL)
    origine_defaut = f"{origine_configuree.scheme}://{origine_configuree.netloc}"
    origines_autorisees = {
        origine_defaut,
        *getattr(settings, "CORS_ALLOWED_ORIGINS", []),
    }
    return candidate if candidate in origines_autorisees else origine_defaut


def _reponse_popup_google(
    id_token: str = "",
    erreur: str = "",
    origine_frontend: str | None = None,
) -> HttpResponse:
    origine = _origine_frontend_google(origine_frontend or "")
    nonce = secrets.token_urlsafe(18)
    resultat = json.dumps(
        {
            "type": "klasik-google-oauth",
            "id_token": id_token,
            "erreur": erreur,
        },
        ensure_ascii=False,
    ).replace("<", "\\u003c")
    origine_js = json.dumps(origine)
    reponse = HttpResponse(
        f"""<!doctype html>
<html lang="fr"><meta charset="utf-8"><title>Connexion Google</title>
<p id="etat">Retour à Klasik ERP…</p>
<script nonce="{nonce}">
const resultat = {resultat};
if (window.opener) {{
  window.opener.postMessage(resultat, {origine_js});
  window.close();
}} else {{
  document.getElementById('etat').textContent = resultat.erreur || 'Connexion terminée. Fermez cette fenêtre.';
}}
</script></html>""",
        content_type="text/html; charset=utf-8",
    )
    reponse["Cache-Control"] = "no-store"
    reponse["Content-Security-Policy"] = (
        f"default-src 'none'; script-src 'nonce-{nonce}'; base-uri 'none'; frame-ancestors 'none'"
    )
    return reponse


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleConnexion])
def demarrer_connexion_google_vue(request):
    flow = str(request.query_params.get("flow") or "login").strip().lower()
    invitation_code = str(request.query_params.get("invitation_code") or "").strip()
    if flow not in {"login", "register", "invite"}:
        return _rediriger_erreur_google_frontend("google_invalid_flow")
    if flow == "invite" and not invitation_code:
        return _rediriger_erreur_google_frontend("google_invitation_required")
    client_id = _google_client_id()
    if not client_id or not _google_client_secret():
        return _rediriger_erreur_google_frontend("google_not_configured")

    verifier = secrets.token_urlsafe(64)
    nonce = secrets.token_urlsafe(32)
    etat = signing.dumps(
        {"flow": flow, "invitation_code": invitation_code, "nonce": nonce},
        salt=GOOGLE_OAUTH_STATE_SALT,
        compress=True,
    )
    empreinte_etat = hashlib.sha256(etat.encode("utf-8")).hexdigest()
    cache.set(
        "google-oauth-state:" + empreinte_etat,
        {"verifier": verifier, "nonce": nonce},
        timeout=600,
    )
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode("ascii")).digest()
    ).rstrip(b"=").decode("ascii")
    parametres = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "redirect_uri": _google_redirect_uri(request),
            "response_type": "code",
            "scope": "openid email profile",
            "state": etat,
            "nonce": nonce,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "prompt": "select_account",
            "access_type": "online",
            "include_granted_scopes": "true",
        }
    )
    return HttpResponseRedirect(
        f"https://accounts.google.com/o/oauth2/v2/auth?{parametres}"
    )


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleConnexion])
def retour_connexion_google_vue(request):
    etat = str(request.query_params.get("state") or "").strip()
    try:
        charge_etat = signing.loads(
            etat,
            salt=GOOGLE_OAUTH_STATE_SALT,
            max_age=600,
        )
    except (BadSignature, SignatureExpired, TypeError):
        return _rediriger_erreur_google_frontend("google_state_invalid")
    if not isinstance(charge_etat, dict) or charge_etat.get("flow") not in {
        "login", "register", "invite"
    }:
        return _rediriger_erreur_google_frontend("google_state_invalid")

    empreinte_etat = hashlib.sha256(etat.encode("utf-8")).hexdigest()
    cle_cache = "google-oauth-state:" + empreinte_etat
    if not cache.add("google-oauth-state-used:" + empreinte_etat, True, timeout=600):
        return _rediriger_erreur_google_frontend("google_state_reused")
    donnees_oauth = cache.get(cle_cache)
    cache.delete(cle_cache)
    if not isinstance(donnees_oauth, dict):
        return _rediriger_erreur_google_frontend("google_state_expired")

    if request.query_params.get("error"):
        return _rediriger_erreur_google_frontend("google_cancelled")
    code = str(request.query_params.get("code") or "").strip()
    if not code:
        return _rediriger_erreur_google_frontend("google_code_missing")
    client_id = _google_client_id()
    client_secret = _google_client_secret()
    if not client_id or not client_secret:
        return _rediriger_erreur_google_frontend("google_not_configured")

    corps = urllib.parse.urlencode(
        {
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": _google_redirect_uri(request),
            "grant_type": "authorization_code",
            "code_verifier": donnees_oauth["verifier"],
        }
    ).encode("utf-8")
    requete = urllib.request.Request(
        "https://oauth2.googleapis.com/token",
        data=corps,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(requete, timeout=10) as reponse_google:
            jeton = json.loads(reponse_google.read().decode("utf-8")).get("id_token")
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, UnicodeDecodeError):
        logger.exception("Échec de l’échange du code OAuth Google.")
        return _rediriger_erreur_google_frontend("google_exchange_failed")

    if not isinstance(jeton, str) or not jeton:
        return _rediriger_erreur_google_frontend("google_id_token_missing")

    resultat = _authentifier_google(
        request,
        jeton,
        flow=charge_etat["flow"],
        invitation_code=str(charge_etat.get("invitation_code") or ""),
        nonce_attendu=str(donnees_oauth.get("nonce") or ""),
    )
    if resultat.status_code >= 400:
        code_erreur = str(resultat.data.get("code") or "google_auth_failed")
        return _rediriger_erreur_google_frontend(code_erreur)

    if resultat.data.get("necessite_2fa"):
        cible = _url_frontend_google()
        fragment = urllib.parse.urlencode(
            {
                "google_2fa": resultat.data["jeton_2fa_temporaire"],
                "google_user": resultat.data["utilisateur_masque"],
            }
        )
        redirection = HttpResponseRedirect(f"{cible}/#/?{fragment}")
    else:
        utilisateur = Utilisateur.objects.filter(
            courriel__iexact=str(resultat.data.get("utilisateur", {}).get("courriel") or "")
        ).first()
        source_admin = bool(utilisateur and utilisateur.est_super_admin_plateforme)
        parametres_frontend = {"google_login": "success"}
        next_route = str(resultat.data.get("nextRoute") or "")
        if next_route in {"plateforme", "tableau_de_bord", "creer_etablissement"}:
            parametres_frontend["next_route"] = next_route
        if source_admin:
            parametres_frontend["source"] = "admin"
        redirection = HttpResponseRedirect(
            f"{_url_frontend_google()}/?{urllib.parse.urlencode(parametres_frontend)}"
        )

    _copier_cookies_reponse(resultat, redirection)
    redirection["Cache-Control"] = "no-store"
    redirection["Pragma"] = "no-cache"
    return redirection


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleConnexion])
@ensure_csrf_cookie
def connexion_google_vue(request):
    jeton = str(request.data.get("id_token") or request.data.get("credential") or "").strip()
    if not jeton:
        return Response(
            {"detail": "Jeton Google requis.", "code": "google_id_token_required"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return _authentifier_google(
        request,
        jeton,
        flow=str(request.data.get("flow") or "login").strip().lower(),
        invitation_code=str(request.data.get("invitation_code") or "").strip(),
    )


def _url_frontend_google() -> str:
    url = str(getattr(settings, "FRONTEND_URL", "") or getattr(settings, "PUBLIC_APP_URL", "")).strip().rstrip("/")
    return url or "http://localhost:3000"


def _rediriger_erreur_google_frontend(code: str) -> HttpResponseRedirect:
    fragment = urllib.parse.urlencode({"google_error": code[:80]})
    response = HttpResponseRedirect(f"{_url_frontend_google()}/#/?{fragment}")
    response["Cache-Control"] = "no-store"
    response["Pragma"] = "no-cache"
    return response


def _copier_cookies_reponse(source: Response, destination: HttpResponse) -> None:
    for nom, cookie in source.cookies.items():
        try:
            max_age = int(cookie["max-age"]) if cookie["max-age"] else None
        except (TypeError, ValueError):
            max_age = None
        destination.set_cookie(
            nom,
            cookie.value,
            max_age=max_age,
            expires=cookie["expires"] or None,
            path=cookie["path"] or "/",
            domain=cookie["domain"] or None,
            secure=bool(cookie["secure"]),
            httponly=bool(cookie["httponly"]),
            samesite=cookie["samesite"] or "Lax",
        )


def _authentifier_google(
    request,
    jeton: str,
    *,
    flow: str = "login",
    invitation_code: str = "",
    nonce_attendu: str = "",
) -> Response:
    if flow not in {"login", "register", "invite"}:
        return Response(
            {"detail": "Parcours Google invalide.", "code": "google_invalid_flow"},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if flow == "invite" and not invitation_code:
        return Response(
            {"detail": "Code d’invitation requis.", "code": "google_invitation_required"},
            status=status.HTTP_400_BAD_REQUEST,
        )
    client_id = _google_client_id()
    if not client_id:
        return Response(
            {"detail": "Authentification Google non configurée.", "code": "google_not_configured"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    try:
        info = google_id_token.verify_oauth2_token(
            jeton,
            google_requests.Request(),
            client_id,
        )
    except (ValueError, TypeError):
        return Response(
            {"detail": "Jeton Google invalide ou expiré.", "code": "google_invalid_token"},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    except Exception:
        logger.exception("Échec de validation cryptographique du jeton Google.")
        return Response(
            {"detail": "La validation Google est temporairement indisponible.", "code": "google_verification_failed"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if nonce_attendu and info.get("nonce") != nonce_attendu:
        return Response(
            {"detail": "La vérification de sécurité Google a échoué.", "code": "google_nonce_invalid"},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    if info.get("aud") != client_id:
        return Response(
            {"detail": "Le jeton Google n’est pas destiné à cette application.", "code": "google_audience_invalid"},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    if info.get("email_verified") is not True:
        return Response(
            {"detail": "L'adresse courriel Google doit être vérifiée.", "code": "google_email_unverified"},
            status=status.HTTP_403_FORBIDDEN,
        )

    courriel = str(info.get("email") or "").strip().lower()
    google_sub = str(info.get("sub") or "").strip()
    if not courriel or not google_sub:
        return Response(
            {"detail": "Le jeton Google ne contient pas d’identité complète.", "code": "google_identity_incomplete"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    nom_google_brut = str(info.get("name") or "").strip()
    if not nom_google_brut:
        nom_google_brut = (
            f"{str(info.get('given_name') or '').strip()} "
            f"{str(info.get('family_name') or '').strip()}"
        ).strip()
    nom_affiche = (nom_google_brut or courriel.split("@")[0])[:160]
    url_photo = _normaliser_photo_google(str(info.get("picture") or ""))
    invitation = None
    if invitation_code:
        invitation = (
            InvitationUtilisateur.objects.select_related("etablissement")
            .filter(jeton=invitation_code)
            .first()
        )
    if flow == "invite" and (
        not invitation or invitation.statut_effectif != "EN_ATTENTE"
    ):
        return Response(
            {"detail": "Invitation invalide, expirée ou déjà utilisée.", "code": "google_invitation_invalid"},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if invitation and invitation.courriel.strip().lower() != courriel:
        return Response(
            {
                "detail": "Cette adresse Google ne correspond pas à l’adresse invitée.",
                "code": "google_email_mismatch",
                "invited_email": invitation.courriel,
                "google_email": courriel,
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    if invitation and invitation.id_role == "SUPER_ADMIN":
        return Response(
            {"detail": "Le rôle Super-Administrateur ne peut pas être attribué par invitation."},
            status=status.HTTP_403_FORBIDDEN,
        )

    utilisateur = (
        Utilisateur.objects.filter(google_sub=google_sub).first()
        or Utilisateur.objects.filter(courriel__iexact=courriel).first()
        or Utilisateur.objects.filter(google_email__iexact=courriel).first()
    )
    nouvel_utilisateur = utilisateur is None
    if nouvel_utilisateur and not invitation:
        configuration = ConfigurationPlateforme.objects.filter(pk=1).only(
            "autoriser_creation_autonome"
        ).first()
        if configuration and not configuration.autoriser_creation_autonome:
            return Response(
                {"detail": "Les inscriptions publiques sont actuellement désactivées.", "code": "google_registration_disabled"},
                status=status.HTTP_403_FORBIDDEN,
            )

    with transaction.atomic():
        if utilisateur:
            utilisateur = Utilisateur.objects.select_for_update().get(pk=utilisateur.pk)
            if not utilisateur.est_actif:
                return Response(
                    {"detail": "Ce compte utilisateur est actuellement suspendu.", "code": "google_account_disabled"},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if utilisateur.google_sub and utilisateur.google_sub != google_sub:
                return Response(
                    {"detail": "Un autre compte Google est déjà lié à ce compte.", "code": "google_account_conflict"},
                    status=status.HTTP_409_CONFLICT,
                )
        else:
            initiales = "".join(p[0].upper() for p in nom_affiche.split()[:2]) or "UG"
            utilisateur = Utilisateur.objects.create_user(
                courriel=courriel,
                password=None,
                nom_complet=invitation.nom_complet if invitation else nom_affiche,
                initiales_avatar=initiales,
                url_avatar=url_photo,
            )
            utilisateur.auth_provider = "google"

        utilisateur.google_sub = google_sub
        utilisateur.google_email = courriel
        utilisateur.google_picture_url = url_photo
        utilisateur.email_verified = True
        champs_maj = [
            "google_sub",
            "google_email",
            "google_picture_url",
            "email_verified",
        ]
        if url_photo:
            utilisateur.url_avatar = url_photo
            champs_maj.append("url_avatar")
        if not utilisateur.has_usable_password():
            utilisateur.auth_provider = "google"
            champs_maj.append("auth_provider")
        if nouvel_utilisateur:
            champs_maj.extend(["nom_complet", "initiales_avatar"])
        utilisateur.save(update_fields=champs_maj)

        if invitation:
            AffiliationEtablissement.objects.update_or_create(
                utilisateur=utilisateur,
                etablissement=invitation.etablissement,
                defaults={
                    "id_role": invitation.id_role,
                    "fonction_locale": invitation.fonction_locale,
                },
            )
            if invitation.double_facteur_actif and not utilisateur.double_facteur_actif:
                utilisateur.double_facteur_actif = True
                utilisateur.save(update_fields=["double_facteur_actif"])
            invitation.statut = "ACCEPTEE"
            invitation.acceptee_le = timezone.now()
            invitation.save(update_fields=["statut", "acceptee_le"])
            enregistrer_audit(
                etablissement_id=invitation.etablissement_id,
                utilisateur=utilisateur,
                role=invitation.id_role,
                action=f"Activation invitation Google ({invitation.id_role})",
                cible=courriel,
                categorie="RBAC",
            )

    if utilisateur.double_facteur_actif and utilisateur.secret_totp_2fa:
        signer = TimestampSigner(salt="klasik-2fa-challenge")
        jeton_2fa = signer.sign(f"{utilisateur.id}:GOOGLE")
        return Response(
            {
                "necessite_2fa": True,
                "jeton_2fa_temporaire": jeton_2fa,
                "utilisateur_masque": _masquer_identifiant(utilisateur.courriel),
                "status": "2fa_required",
            },
            status=status.HTTP_200_OK,
        )

    TentativeConnexion.objects.create(
        identifiant=courriel[:160],
        utilisateur=utilisateur,
        succes=True,
        adresse_ip=_ip_client_requete(request),
        agent_utilisateur=_ua_requete(request),
    )
    refresh, _ = _creer_session_et_jetons(request, utilisateur, methode="GOOGLE")
    _synchroniser_session_admin_si_staff(request, utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    donnees["status"] = "onboarding_required" if nouvel_utilisateur and not invitation else "authenticated"
    donnees["nextRoute"] = (
        "plateforme"
        if utilisateur.est_super_admin_plateforme and not donnees["etablissements"]
        else "creer_etablissement"
        if donnees["besoin_etablissement"]
        else "tableau_de_bord"
    )
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh, request)
    return reponse


def _normaliser_photo_google(url: str) -> str:
    url = url.strip()
    if not url or len(url) > 2048:
        return ""
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != "https" or not (parsed.hostname or "").endswith(".googleusercontent.com"):
        return ""
    return url


class _TenantVerificationMixin:
    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        etab_id = self.obtenir_id_etablissement_courant()
        etab = Etablissement.objects.filter(id=etab_id).first()
        if not etab:
            raise PermissionDenied("Établissement introuvable.")
        if etab.statut == "SUSPENDU" and not getattr(request.user, "est_super_admin_plateforme", False):
            raise PermissionDenied("Cet établissement est actuellement suspendu.")
        self._etablissement_courant = etab


class UtilisateursTenantViewSet(_TenantVerificationMixin, viewsets.ModelViewSet):
    """Gestion des comptes utilisateurs affiliés à l'établissement actif (sans impact cross-tenant)."""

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

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        serializer = CreationUtilisateurTenantSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        if d["id_role"] == "SUPER_ADMIN":
            raise PermissionDenied("Impossible d'attribuer SUPER_ADMIN depuis un établissement.")

        try:
            validate_password(d["mot_de_passe"])
        except DjangoValidationError as exc:
            raise ValidationError({"mot_de_passe": list(exc.messages)}) from exc

        ids_lies = _valider_ids_apprenants_tenant(d.get("ids_apprenants_lies", []), etab_id)

        courriel_norm = d["courriel"].strip().lower()
        if Utilisateur.objects.filter(courriel__iexact=courriel_norm).exists():
            return Response(
                {"detail": "Un compte existe déjà avec ce courriel. Utilisez le module d'invitation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        initiales = "".join(p[0].upper() for p in d["nom_complet"].split()[:2]) or "UT"
        utilisateur = Utilisateur.objects.create_user(
            courriel=courriel_norm,
            password=d["mot_de_passe"],
            nom_complet=d["nom_complet"],
            telephone=d.get("telephone", ""),
            initiales_avatar=initiales,
            ids_apprenants_lies=ids_lies,
        )
        AffiliationEtablissement.objects.create(
            utilisateur=utilisateur,
            etablissement_id=etab_id,
            id_role=d["id_role"],
            fonction_locale=d.get("fonction_locale", ""),
        )
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action=f"Création compte utilisateur ({d['id_role']})",
            cible=courriel_norm,
            categorie="RBAC",
        )
        return Response(UtilisateurSerializer(utilisateur).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        utilisateur: Utilisateur = self.get_object()
        serializer = ModificationUtilisateurTenantSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        if utilisateur.est_super_admin_plateforme:
            raise PermissionDenied("Impossible de modifier un Super-administrateur de plateforme depuis un tenant.")

        affiliation = AffiliationEtablissement.objects.filter(
            utilisateur=utilisateur, etablissement_id=etab_id
        ).first()
        if not affiliation:
            raise PermissionDenied("Utilisateur non affilié à cet établissement.")

        if "id_role" in d:
            if d["id_role"] == "SUPER_ADMIN":
                raise PermissionDenied("Impossible d'attribuer SUPER_ADMIN depuis un établissement.")
            affiliation.id_role = d["id_role"]
        if "fonction_locale" in d:
            affiliation.fonction_locale = d["fonction_locale"].strip()
        affiliation.save()

        nb_affiliations = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).count()
        est_multi_tenant = nb_affiliations > 1

        if "ids_apprenants_lies" in d:
            ids_valides = _valider_ids_apprenants_tenant(d["ids_apprenants_lies"], etab_id)
            if est_multi_tenant:
                autres_ids = [
                    x for x in (utilisateur.ids_apprenants_lies or [])
                    if not Apprenant.objects.filter(id=x, id_etablissement_id=etab_id).exists()
                ]
                utilisateur.ids_apprenants_lies = list(dict.fromkeys([*autres_ids, *ids_valides]))
            else:
                utilisateur.ids_apprenants_lies = ids_valides

        if not est_multi_tenant:
            if "est_actif" in d:
                utilisateur.est_actif = bool(d["est_actif"])
            if "nom_complet" in d and d["nom_complet"].strip():
                utilisateur.nom_complet = d["nom_complet"].strip()
            if "telephone" in d:
                utilisateur.telephone = d["telephone"].strip()
        elif "est_actif" in d and d["est_actif"] is False:
            raise ValidationError(
                {"detail": "Ce compte est rattaché à d'autres établissements ; révoquez plutôt son affiliation locale."}
            )

        if "double_facteur_actif" in d:
            utilisateur.double_facteur_actif = bool(d["double_facteur_actif"])

        utilisateur.save()
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action=f"Mise à jour accès utilisateur ({affiliation.id_role})",
            cible=utilisateur.courriel,
            categorie="RBAC",
        )
        return Response(UtilisateurSerializer(utilisateur).data)

    def partial_update(self, request, *args, **kwargs):
        return self.update(request, *args, **kwargs)

    @action(detail=True, methods=["post"])
    def debloquer(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        utilisateur: Utilisateur = self.get_object()
        if utilisateur.est_super_admin_plateforme:
            raise PermissionDenied("Action interdite sur un Super-administrateur de plateforme.")
        utilisateur.tentatives_connexion_echouees = 0
        utilisateur.verrouille_jusqua = None
        utilisateur.save(update_fields=["tentatives_connexion_echouees", "verrouille_jusqua"])
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action="Déblocage compte verrouillé",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )
        return Response(UtilisateurSerializer(utilisateur).data)

    @action(detail=True, methods=["post"], url_path="reinitialiser-mot-de-passe")
    def reinitialiser_mot_de_passe(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        utilisateur: Utilisateur = self.get_object()
        if utilisateur.est_super_admin_plateforme:
            raise PermissionDenied("Action interdite sur un Super-administrateur de plateforme.")

        nb_affiliations = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).count()
        if nb_affiliations > 1 and not getattr(request.user, "est_super_admin_plateforme", False):
            raise ValidationError(
                {
                    "detail": "Compte multi-établissements : seul l'utilisateur ou l'opérateur SaaS peut réinitialiser ce mot de passe."
                }
            )

        nouveau = str(request.data.get("nouveau_mot_de_passe") or "").strip()
        if not nouveau:
            raise ValidationError({"nouveau_mot_de_passe": "Un mot de passe temporaire valide est requis."})
        try:
            validate_password(nouveau, user=utilisateur)
        except DjangoValidationError as exc:
            raise ValidationError({"nouveau_mot_de_passe": list(exc.messages)}) from exc

        doit_changer = bool(request.data.get("doit_changer_mot_de_passe", True))
        utilisateur.set_password(nouveau)
        utilisateur.doit_changer_mot_de_passe = doit_changer
        utilisateur.mot_de_passe_mis_a_jour_le = timezone.now()
        utilisateur.tentatives_connexion_echouees = 0
        utilisateur.verrouille_jusqua = None
        utilisateur.save(
            update_fields=[
                "password",
                "doit_changer_mot_de_passe",
                "mot_de_passe_mis_a_jour_le",
                "tentatives_connexion_echouees",
                "verrouille_jusqua",
            ]
        )
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action="Réinitialisation mot de passe utilisateur",
            cible=utilisateur.courriel,
            categorie="AUTH",
        )
        return Response(UtilisateurSerializer(utilisateur).data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        utilisateur: Utilisateur = self.get_object()
        if utilisateur.id == request.user.id:
            raise PermissionDenied("Vous ne pouvez pas révoquer votre propre accès actif.")
        if utilisateur.est_super_admin_plateforme:
            raise PermissionDenied("Impossible de supprimer l'affiliation d'un Super-administrateur plateforme.")

        AffiliationEtablissement.objects.filter(
            utilisateur=utilisateur, etablissement_id=etab_id
        ).delete()

        # Nettoie uniquement les liens d'apprenants de cet établissement
        if utilisateur.ids_apprenants_lies:
            ids_etab = set(
                Apprenant.objects.filter(
                    id_etablissement_id=etab_id, id__in=utilisateur.ids_apprenants_lies
                ).values_list("id", flat=True)
            )
            utilisateur.ids_apprenants_lies = [x for x in utilisateur.ids_apprenants_lies if x not in ids_etab]
            utilisateur.save(update_fields=["ids_apprenants_lies"])

        restantes = AffiliationEtablissement.objects.filter(utilisateur=utilisateur).count()
        if restantes == 0 and not utilisateur.est_super_admin_plateforme:
            utilisateur.est_actif = False
            utilisateur.save(update_fields=["est_actif", "is_active"])

        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action="Révocation affiliation établissement",
            cible=utilisateur.courriel,
            categorie="RBAC",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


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
    if settings.DEBUG:
        return {"sujet": sujet, "corps": corps, "lien_activation": lien_activation}
    return {"sujet": sujet}


class InvitationsTenantViewSet(_TenantVerificationMixin, viewsets.ModelViewSet):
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
        etablissement = self._etablissement_courant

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
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action=f"Invitation envoyée ({d['id_role']})",
            cible=courriel_norm,
            categorie="RBAC",
        )
        donnees = InvitationUtilisateurSerializer(invitation).data
        if settings.DEBUG:
            donnees["apercu_local"] = apercu
        return Response(donnees, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="groupe")
    def creer_groupe(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        etablissement = self._etablissement_courant

        serializer = CreationInvitationsGroupeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data

        maintenant = timezone.now()
        membres_existants = {
            c.lower()
            for c in Utilisateur.objects.filter(affiliations__etablissement_id=etab_id).values_list(
                "courriel", flat=True
            )
        }

        vus: set[str] = set()
        creees: list[InvitationUtilisateur] = []
        apercus: list[dict] = []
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
            apercu = _envoyer_courriel_invitation(request, invitation)
            creees.append(invitation)
            item_serialise = InvitationUtilisateurSerializer(invitation).data
            if settings.DEBUG:
                item_serialise["apercu_local"] = apercu
            apercus.append(item_serialise)

        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action=f"Invitations groupées ({len(creees)} envoyées, {ignorees} ignorées)",
            cible=d["origine"],
            categorie="RBAC",
        )
        return Response(
            {
                "creees": len(creees),
                "ignorees": ignorees,
                "invitations": apercus,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="renvoyer")
    def renvoyer(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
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
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action="Renvoi invitation (48h)",
            cible=invitation.courriel,
            categorie="RBAC",
        )
        donnees = InvitationUtilisateurSerializer(invitation).data
        if settings.DEBUG:
            donnees["apercu_local"] = apercu
        return Response(donnees)

    @action(detail=True, methods=["post"], url_path="revoquer")
    def revoquer(self, request, *args, **kwargs):
        etab_id = self.obtenir_id_etablissement_courant()
        invitation: InvitationUtilisateur = self.get_object()
        if invitation.statut == "ACCEPTEE":
            return Response({"detail": "Invitation déjà activée."}, status=status.HTTP_400_BAD_REQUEST)
        invitation.statut = "REVOQUEE"
        invitation.revoquee_le = timezone.now()
        invitation.save(update_fields=["statut", "revoquee_le"])
        enregistrer_audit(
            etablissement_id=etab_id,
            utilisateur=request.user,
            role="comptes:gerer",
            action="Révocation invitation",
            cible=invitation.courriel,
            categorie="RBAC",
        )
        return Response(InvitationUtilisateurSerializer(invitation).data)


@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleInvitationPublique])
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
            "etablissement": {
                "id": invitation.etablissement.id,
                "nom": invitation.etablissement.nom,
                "nom_court": invitation.etablissement.nom_court,
                "type": invitation.etablissement.type,
            },
            "utilisateur_existant": Utilisateur.objects.filter(
                courriel__iexact=invitation.courriel
            ).exists(),
        }
    )


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleInvitationPublique])
@transaction.atomic
def activer_invitation_publique_vue(request, jeton: str):
    invitation = (
        InvitationUtilisateur.objects.select_related("etablissement")
        .select_for_update()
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

    if invitation.id_role == "SUPER_ADMIN":
        raise PermissionDenied("Rôle SUPER_ADMIN interdit via invitation.")

    serializer = ActivationInvitationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    mot_de_passe = str(serializer.validated_data.get("mot_de_passe") or "").strip()
    mot_de_passe_actuel = str(serializer.validated_data.get("mot_de_passe_actuel") or "").strip()

    courriel_norm = invitation.courriel.strip().lower()
    utilisateur = Utilisateur.objects.filter(courriel__iexact=courriel_norm).first()
    maintenant = timezone.now()

    if utilisateur:
        if not utilisateur.est_actif:
            return Response(
                {"detail": "Ce compte existant est désactivé. Contactez un administrateur."},
                status=status.HTTP_403_FORBIDDEN,
            )
        session_correspondante = bool(
            request.user and request.user.is_authenticated and request.user.id == utilisateur.id
        )
        if not session_correspondante:
            if not mot_de_passe_actuel or not utilisateur.check_password(mot_de_passe_actuel):
                return Response(
                    {
                        "detail": "Ce courriel possède déjà un compte : saisissez votre mot de passe actuel pour rattacher cet établissement."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
        if invitation.double_facteur_actif and not utilisateur.double_facteur_actif:
            utilisateur.double_facteur_actif = True
            utilisateur.save(update_fields=["double_facteur_actif"])
    else:
        if len(mot_de_passe) < 8:
            return Response(
                {"mot_de_passe": ["Un mot de passe d'au moins 8 caractères est requis."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(mot_de_passe)
        except DjangoValidationError as exc:
            return Response({"mot_de_passe": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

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

    enregistrer_audit(
        etablissement_id=invitation.etablissement_id,
        utilisateur=utilisateur,
        role=invitation.id_role,
        action=f"Activation invitation ({invitation.id_role})",
        cible=courriel_norm,
        categorie="RBAC",
    )

    refresh, _ = _creer_session_et_jetons(request, utilisateur, methode="INVITATION")
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh, request)
    return reponse


@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ThrottleConnexion])
@ensure_csrf_cookie
def verifier_connexion_2fa_vue(request):
    jeton_brut = str(request.data.get("jeton_2fa_temporaire") or "").strip()
    code_saisi = str(request.data.get("code") or "").strip()
    if not jeton_brut or not code_saisi:
        return Response(
            {"detail": "Jeton 2FA temporaire et code de vérification requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    signer = TimestampSigner(salt="klasik-2fa-challenge")
    try:
        charge = signer.unsign(jeton_brut, max_age=300)
    except (BadSignature, SignatureExpired):
        return Response(
            {"detail": "Défi 2FA expiré ou invalide. Veuillez vous reconnecter."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    user_id, _, methode = charge.partition(":")
    utilisateur = Utilisateur.objects.filter(id=user_id, est_actif=True).first()
    if not utilisateur or not utilisateur.secret_totp_2fa:
        return Response({"detail": "Compte invalide ou 2FA non configurée."}, status=status.HTTP_401_UNAUTHORIZED)

    valide = verifier_code_totp(utilisateur.secret_totp_2fa, code_saisi)
    if not valide:
        ok_secours, restants = verifier_et_consommer_code_secours(
            code_saisi, list(utilisateur.codes_secours_2fa_hashes or [])
        )
        if not ok_secours:
            TentativeConnexion.objects.create(
                identifiant=utilisateur.courriel[:160],
                utilisateur=utilisateur,
                succes=False,
                motif_echec="CODE_2FA_INVALIDE",
                adresse_ip=_ip_client_requete(request),
                agent_utilisateur=_ua_requete(request),
            )
            return Response({"detail": "Code 2FA invalide."}, status=status.HTTP_401_UNAUTHORIZED)
        utilisateur.codes_secours_2fa_hashes = restants
        utilisateur.save(update_fields=["codes_secours_2fa_hashes"])

    TentativeConnexion.objects.create(
        identifiant=utilisateur.courriel[:160],
        utilisateur=utilisateur,
        succes=True,
        adresse_ip=_ip_client_requete(request),
        agent_utilisateur=_ua_requete(request),
    )
    refresh, _ = _creer_session_et_jetons(request, utilisateur, methode=methode or "MOT_DE_PASSE")
    _synchroniser_session_admin_si_staff(request, utilisateur)
    donnees = _charge_utilisateur_etablissements(utilisateur)
    donnees["access"] = str(refresh.access_token)
    reponse = Response(donnees, status=status.HTTP_200_OK)
    _attacher_cookies_jwt(reponse, refresh, request)
    return reponse


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def configurer_2fa_vue(request):
    utilisateur: Utilisateur = request.user
    renouveler = bool(request.data.get("renouveler", False))
    if not utilisateur.secret_totp_2fa or not utilisateur.double_facteur_actif or renouveler:
        utilisateur.secret_totp_2fa = generer_secret_totp()
        utilisateur.save(update_fields=["secret_totp_2fa"])

    config = ConfigurationPlateforme.objects.filter(pk=1).only("nom_plateforme").first()
    emetteur = config.nom_plateforme if config and config.nom_plateforme else "Klasik ERP"
    uri = construire_uri_otpauth(utilisateur.secret_totp_2fa, utilisateur.courriel, emetteur=emetteur)
    return Response(
        {
            "secret": utilisateur.secret_totp_2fa,
            "otpauth_uri": uri,
            "double_facteur_actif": utilisateur.double_facteur_actif,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def activer_2fa_vue(request):
    utilisateur: Utilisateur = request.user
    code = str(request.data.get("code") or "").strip()
    if not utilisateur.secret_totp_2fa:
        return Response(
            {"detail": "Initialisez d'abord la configuration 2FA avant validation."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not verifier_code_totp(utilisateur.secret_totp_2fa, code):
        return Response({"detail": "Code TOTP à 6 chiffres invalide."}, status=status.HTTP_400_BAD_REQUEST)

    codes_clair, hashes = generer_codes_secours(8)
    utilisateur.double_facteur_actif = True
    utilisateur.codes_secours_2fa_hashes = hashes
    utilisateur.double_facteur_configure_le = timezone.now()
    utilisateur.save(
        update_fields=[
            "double_facteur_actif",
            "codes_secours_2fa_hashes",
            "double_facteur_configure_le",
        ]
    )
    return Response(
        {
            "ok": True,
            "codes_secours": codes_clair,
            "utilisateur": UtilisateurSerializer(utilisateur).data,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def desactiver_2fa_vue(request):
    utilisateur: Utilisateur = request.user
    mot_de_passe = str(request.data.get("mot_de_passe") or "")
    code = str(request.data.get("code") or "").strip()

    autorise = False
    if utilisateur.has_usable_password() and mot_de_passe and utilisateur.check_password(mot_de_passe):
        autorise = True
    elif utilisateur.secret_totp_2fa and code and verifier_code_totp(utilisateur.secret_totp_2fa, code):
        autorise = True
    elif not utilisateur.has_usable_password() and not utilisateur.secret_totp_2fa:
        autorise = True

    if not autorise:
        return Response(
            {"detail": "Mot de passe ou code 2FA requis pour désactiver la double authentification."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    utilisateur.double_facteur_actif = False
    utilisateur.secret_totp_2fa = ""
    utilisateur.codes_secours_2fa_hashes = []
    utilisateur.double_facteur_configure_le = None
    utilisateur.save(
        update_fields=[
            "double_facteur_actif",
            "secret_totp_2fa",
            "codes_secours_2fa_hashes",
            "double_facteur_configure_le",
        ]
    )
    return Response({"ok": True, "utilisateur": UtilisateurSerializer(utilisateur).data})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def regenerer_codes_secours_2fa_vue(request):
    utilisateur: Utilisateur = request.user
    if not utilisateur.double_facteur_actif or not utilisateur.secret_totp_2fa:
        return Response({"detail": "La 2FA TOTP doit être active."}, status=status.HTTP_400_BAD_REQUEST)
    code = str(request.data.get("code") or "").strip()
    mot_de_passe = str(request.data.get("mot_de_passe") or "")
    ok = verifier_code_totp(utilisateur.secret_totp_2fa, code) or (
        utilisateur.has_usable_password() and mot_de_passe and utilisateur.check_password(mot_de_passe)
    )
    if not ok:
        return Response(
            {"detail": "Confirmez avec un code TOTP ou votre mot de passe actuel."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    codes_clair, hashes = generer_codes_secours(8)
    utilisateur.codes_secours_2fa_hashes = hashes
    utilisateur.save(update_fields=["codes_secours_2fa_hashes"])
    return Response({"ok": True, "codes_secours": codes_clair})


def _revoquer_session_objet(session: SessionActiveUtilisateur) -> None:
    session.revoquee = True
    session.revoquee_le = timezone.now()
    session.save(update_fields=["revoquee", "revoquee_le"])
    try:
        cache.set(f"session_revoked:{session.id}", True, timeout=7 * 86400)
    except Exception:
        pass
    if session.jti_refresh:
        for tok in OutstandingToken.objects.filter(jti=session.jti_refresh):
            BlacklistedToken.objects.get_or_create(token=tok)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def mes_sessions_actives_vue(request):
    sessions = SessionActiveUtilisateur.objects.filter(utilisateur=request.user).order_by("-derniere_activite_le")[:30]
    return Response(SessionActiveUtilisateurSerializer(sessions, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def revoquer_ma_session_vue(request, id_session: str):
    session = SessionActiveUtilisateur.objects.filter(id=id_session, utilisateur=request.user).first()
    if not session:
        return Response({"detail": "Session introuvable."}, status=status.HTTP_404_NOT_FOUND)
    _revoquer_session_objet(session)
    return Response({"ok": True})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def plateforme_sessions_vue(request):
    if not a_permission_plateforme(request.user, "plateforme:securite:voir"):
        raise PermissionDenied("Accès réservé à la supervision sécurité plateforme.")
    qs = SessionActiveUtilisateur.objects.select_related("utilisateur").filter(revoquee=False).order_by(
        "-derniere_activite_le"
    )[:150]
    return Response(SessionActiveUtilisateurSerializer(qs, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def plateforme_revoquer_session_vue(request, id_session: str):
    if not a_permission_plateforme(request.user, "plateforme:securite:gerer"):
        raise PermissionDenied("Action réservée aux administrateurs sécurité plateforme.")
    session = SessionActiveUtilisateur.objects.filter(id=id_session).first()
    if not session:
        return Response({"detail": "Session introuvable."}, status=status.HTTP_404_NOT_FOUND)
    _revoquer_session_objet(session)
    return Response(SessionActiveUtilisateurSerializer(session).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def plateforme_tentatives_connexion_vue(request):
    if not a_permission_plateforme(request.user, "plateforme:securite:voir"):
        raise PermissionDenied("Accès réservé à la supervision sécurité plateforme.")
    filtre = str(request.query_params.get("succes") or "").strip().lower()
    qs = TentativeConnexion.objects.all()
    if filtre == "false":
        qs = qs.filter(succes=False)
    elif filtre == "true":
        qs = qs.filter(succes=True)
    return Response(TentativeConnexionSerializer(qs[:150], many=True).data)


@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def plateforme_role_utilisateur_vue(request, id_utilisateur: str):
    if not a_permission_plateforme(request.user, "plateforme:utilisateurs:gerer"):
        raise PermissionDenied("Seul un Super-Admin plateforme complet peut modifier les rôles plateforme.")
    cible = Utilisateur.objects.filter(id=id_utilisateur).first()
    if not cible:
        return Response({"detail": "Utilisateur introuvable."}, status=status.HTTP_404_NOT_FOUND)
    role_plateforme = str(request.data.get("role_plateforme") or "").strip()
    roles_valides = {r for r, _ in Utilisateur.ROLES_PLATEFORME}
    if role_plateforme not in roles_valides:
        return Response({"detail": "Rôle plateforme invalide."}, status=status.HTTP_400_BAD_REQUEST)
    if cible.id == request.user.id and role_plateforme != "SUPER_ADMIN":
        return Response(
            {"detail": "Vous ne pouvez pas rétrograder votre propre rôle SUPER_ADMIN."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    cible.role_plateforme = role_plateforme
    cible.est_super_admin_plateforme = bool(role_plateforme)
    cible.is_staff = role_plateforme == "SUPER_ADMIN"
    cible.is_superuser = role_plateforme == "SUPER_ADMIN"
    cible.save(
        update_fields=[
            "role_plateforme",
            "est_super_admin_plateforme",
            "is_staff",
            "is_superuser",
        ]
    )
    return Response(UtilisateurPlateformeSerializer(cible).data)
