"""Services transverses de sécurité et journalisation d'audit multi-tenant."""
import secrets
import time

from securite.models import EntreeJournalAudit


def enregistrer_audit(
    *,
    etablissement_id: str,
    utilisateur=None,
    role: str = "",
    action: str,
    cible: str,
    categorie: str = "CONFIG",
) -> None:
    """Enregistre une entrée d'audit immuable scopée sur l'établissement."""
    if not etablissement_id:
        return
    nom_acteur = getattr(utilisateur, "nom_complet", None) or getattr(utilisateur, "courriel", None) or "Système"
    EntreeJournalAudit.objects.create(
        id=f"aud-{int(time.time() * 1000)}-{secrets.token_hex(3)}",
        id_etablissement_id=etablissement_id,
        nom_acteur=str(nom_acteur)[:160],
        role_acteur=str(role or "UTILISATEUR")[:80],
        action=str(action)[:240],
        cible=str(cible)[:200],
        categorie=categorie,
    )
