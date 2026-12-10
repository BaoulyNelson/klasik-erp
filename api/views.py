"""Vues utilitaires de santé, métadonnées et assistant IA multi-tenant de l'API."""
import json
import logging
import os
import urllib.error
import urllib.request

from django.db import connection
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from api.permissions import utilisateur_a_permission_etablissement


LIBELLES_LANGUES_ASSISTANT = {
    "fr": "français",
    "ht": "créole haïtien (Kreyòl ayisyen)",
    "en": "anglais (English)",
    "es": "espagnol (Español)",
}
logger = logging.getLogger(__name__)


def _nettoyer_str(val, limite: int = 1800) -> str:
    if not isinstance(val, str):
        return ""
    return val.replace("\x00", "").strip()[:limite]


def _construire_system_instruction_globale(langue: str, contexte: dict) -> str:
    nom_plateforme = _nettoyer_str(contexte.get("nom_plateforme"), 120) or "Klasik ERP"
    devise_active = _nettoyer_str(contexte.get("devise_active"), 8) or "USD"
    nb_etabs = contexte.get("nombre_etablissements_reseau")
    tarifs = contexte.get("tarifs_forfaits")
    lignes_tarifs = []
    if isinstance(tarifs, list):
        for t in tarifs[:6]:
            if isinstance(t, dict):
                nom = _nettoyer_str(t.get("nom"), 40)
                prix = _nettoyer_str(t.get("libelle_prix"), 40)
                quota = _nettoyer_str(t.get("libelle_quota"), 60)
                if nom:
                    lignes_tarifs.append(f"- {nom} : {prix or '—'} ({quota or '—'})")

    parties = [
        f"Tu es l’Assistant Global officiel de {nom_plateforme}, flottant exclusivement sur la page d’accueil publique.",
        f"Langue de réponse obligatoire : réponds en {LIBELLES_LANGUES_ASSISTANT.get(langue, 'français')}.",
        f"Confidentialité absolue : tu n’as AUCUN accès aux dossiers d’apprenants, notes, paiements ou salaires privés d’un établissement.",
        f"Modes : Scolaire, École Professionnelle / Formation, Université LMD. Multi-pays, multi-devises ({devise_active}), caisse QR, PWA hors-ligne et dons.",
    ]
    if isinstance(nb_etabs, int):
        parties.append(f"Établissements actifs sur le réseau vitrine : {nb_etabs}.")
    if lignes_tarifs:
        parties.append("Tarifs SaaS affichés :\n" + "\n".join(lignes_tarifs))
    parties.append("Réponds de façon claire, structurée et concise (3 à 6 phrases).")
    return "\n".join(parties)


def _construire_system_instruction_etablissement(langue: str, etab, role: str, route_active: str, stats: dict) -> str:
    lignes_stats = [
        f"- {k} : {v}"
        for k, v in (stats or {}).items()
        if isinstance(v, (int, float, str)) and str(v).strip()
    ]
    parties = [
        f"Tu es l’Assistant exclusif de l’établissement « {etab.nom} » ({etab.nom_court}, code {etab.code}, ID {etab.id}).",
        f"Langue de réponse obligatoire : réponds en {LIBELLES_LANGUES_ASSISTANT.get(langue, 'français')}.",
        f"Isolation stricte : tu travailles EXCLUSIVEMENT pour « {etab.nom} ». Ne mentionne jamais un autre établissement.",
        f"Rôle actif de l’utilisateur : {role}. Respecte strictement ses droits d’accès et n’invente aucun chiffre absent.",
        f"Mode : {etab.type} · Pays : {etab.nom_pays} · Devise : {etab.devise_defaut} · Année : {etab.annee_academique} · Période : {etab.libelle_periode_courante}.",
    ]
    if route_active:
        parties.append(f"Écran ouvert : {route_active}.")
    if lignes_stats:
        parties.append("Indicateurs autorisés pour ce rôle :\n" + "\n".join(lignes_stats))
    parties.append("Réponds avec précision, concision et bienveillance professionnelle.")
    return "\n".join(parties)


@api_view(["GET"])
@permission_classes([AllowAny])
def sante_api(request):
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()
    return Response({"statut": "ok", "service": "klasik-erp-django"})


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf_cookie_api(request):
    return Response({"ok": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def assistant_discuter_api(request):
    donnees = request.data if isinstance(request.data, dict) else {}
    mode = donnees.get("mode")
    if mode not in ("global", "etablissement"):
        return Response(
            {"detail": "Mode d’assistant invalide (attendu : global ou etablissement)."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    langue_brute = _nettoyer_str(donnees.get("langue"), 8).lower()
    langue = langue_brute if langue_brute in ("fr", "ht", "en", "es") else "fr"

    messages_bruts = donnees.get("messages")
    if not isinstance(messages_bruts, list):
        return Response({"detail": "Liste de messages requise."}, status=status.HTTP_400_BAD_REQUEST)

    messages_propres = []
    for m in messages_bruts[-18:]:
        if not isinstance(m, dict):
            continue
        texte = _nettoyer_str(m.get("texte"), 1800)
        if texte:
            messages_propres.append(
                {
                    "role": "model" if m.get("role") == "model" else "user",
                    "parts": [{"text": texte}],
                }
            )

    if not messages_propres or messages_propres[-1]["role"] != "user":
        return Response(
            {"detail": "Veuillez saisir un message avant d’envoyer."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    contexte = donnees.get("contexte") if isinstance(donnees.get("contexte"), dict) else {}

    if mode == "global":
        system_instruction = _construire_system_instruction_globale(langue, contexte)
    else:
        if not request.user or not request.user.is_authenticated:
            return Response(
                {"detail": "Authentification requise pour l’assistant d’établissement."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        etab_ctx = contexte.get("etablissement") if isinstance(contexte.get("etablissement"), dict) else {}
        etab_id = _nettoyer_str(
            etab_ctx.get("id") or request.headers.get("X-Etablissement-Id"),
            64,
        )
        if not etab_id:
            return Response(
                {"detail": "Identifiant d’établissement requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from comptes.models import AffiliationEtablissement
        from etablissements.models import Etablissement

        etab = Etablissement.objects.filter(id=etab_id).first()
        if etab is None:
            return Response({"detail": "Établissement introuvable."}, status=status.HTTP_404_NOT_FOUND)

        affiliation = AffiliationEtablissement.objects.filter(
            utilisateur=request.user,
            etablissement_id=etab_id,
        ).first()
        est_super = bool(getattr(request.user, "est_super_admin_plateforme", False) or request.user.is_superuser)
        if affiliation is None and not est_super:
            return Response(
                {"detail": "Accès refusé : vous n’êtes pas rattaché à cet établissement."},
                status=status.HTTP_403_FORBIDDEN,
            )

        role_actif = affiliation.id_role if affiliation is not None else "SUPER_ADMIN"
        stats_entree = (
            contexte.get("indicateurs_autorises")
            if isinstance(contexte.get("indicateurs_autorises"), dict)
            else {}
        )
        stats_filtrees = {}
        if utilisateur_a_permission_etablissement(request.user, etab_id, "apprenants:voir"):
            for k in ("nombre_apprenants", "nombre_unites", "nombre_elements", "nombre_enseignants", "nombre_inscriptions"):
                if k in stats_entree:
                    stats_filtrees[k] = stats_entree[k]
        if utilisateur_a_permission_etablissement(request.user, etab_id, "finances:voir"):
            for k in ("nombre_paiements", "total_encaisse_formate", "nombre_impayes_ou_retard"):
                if k in stats_entree:
                    stats_filtrees[k] = stats_entree[k]
        if utilisateur_a_permission_etablissement(request.user, etab_id, "documents:voir"):
            if "nombre_documents_emis" in stats_entree:
                stats_filtrees["nombre_documents_emis"] = stats_entree["nombre_documents_emis"]

        route_active = _nettoyer_str(contexte.get("route_active"), 64)
        system_instruction = _construire_system_instruction_etablissement(
            langue, etab, role_actif, route_active, stats_filtrees
        )

    cle_api = os.environ.get("GEMINI_API_KEY", "").strip()
    if not cle_api:
        return Response(
            {"detail": "Le service d’assistant IA n’est pas encore configuré côté serveur (GEMINI_API_KEY manquante)."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent"
    corps_requete = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": system_instruction}]},
            "contents": messages_propres,
        }
    ).encode("utf-8")

    req_gemini = urllib.request.Request(
        url,
        data=corps_requete,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": cle_api,
            "User-Agent": "aistudio-build",
        },
    )

    try:
        with urllib.request.urlopen(req_gemini, timeout=30) as resp:
            charge = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as erreur:
        corps_erreur = erreur.read().decode("utf-8", errors="replace")
        try:
            detail_fournisseur = json.loads(corps_erreur).get("error", {}).get("message", "")
        except (AttributeError, json.JSONDecodeError):
            detail_fournisseur = ""
        logger.error(
            "Gemini API a répondu HTTP %s : %s",
            erreur.code,
            _nettoyer_str(detail_fournisseur, 500) or erreur.reason,
        )
        return Response(
            {"detail": "Impossible de joindre l’assistant IA pour le moment. Réessayez."},
            status=status.HTTP_502_BAD_GATEWAY,
        )
    except (urllib.error.URLError, TimeoutError, ValueError) as erreur:
        logger.warning("Échec de la requête Gemini API : %s", _nettoyer_str(str(erreur), 500))
        return Response(
            {"detail": "Impossible de joindre l’assistant IA pour le moment. Réessayez."},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    candidats = charge.get("candidates") or []
    parties = (
        candidats[0].get("content", {}).get("parts", [])
        if candidats and isinstance(candidats[0], dict)
        else []
    )
    texte = "".join(p.get("text", "") for p in parties if isinstance(p, dict)).strip()
    if not texte:
        return Response(
            {"detail": "L’assistant n’a renvoyé aucune réponse exploitable."},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    return Response({"reponse": texte, "mode": mode})
