"""Utilitaires TOTP (RFC 6238) et codes de secours 2FA sans dépendance externe."""
import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote

from django.contrib.auth.hashers import check_password, make_password


def generer_secret_totp(taille_octets: int = 20) -> str:
    """Génère un secret Base32 compatible Google Authenticator / Authy / 1Password."""
    brut = secrets.token_bytes(taille_octets)
    return base64.b32encode(brut).decode("ascii").rstrip("=")


def construire_uri_otpauth(secret: str, courriel: str, emetteur: str = "Klasik ERP") -> str:
    label = quote(f"{emetteur}:{courriel.strip().lower()}")
    emetteur_q = quote(emetteur)
    return f"otpauth://totp/{label}?secret={secret}&issuer={emetteur_q}&algorithm=SHA1&digits=6&period=30"


def _decoder_secret_base32(secret: str) -> bytes:
    propre = secret.strip().upper().replace(" ", "")
    manque = (-len(propre)) % 8
    return base64.b32decode(propre + ("=" * manque), casefold=True)


def code_totp_pour_instant(
    secret: str, timestamp: int | None = None, periode: int = 30, chiffres: int = 6
) -> str:
    instant = int(time.time() if timestamp is None else timestamp)
    compteur = instant // periode
    cle = _decoder_secret_base32(secret)
    msg = struct.pack(">Q", compteur)
    condensat = hmac.new(cle, msg, hashlib.sha1).digest()
    decalage = condensat[-1] & 0x0F
    code_int = struct.unpack(">I", condensat[decalage : decalage + 4])[0] & 0x7FFFFFFF
    return str(code_int % (10**chiffres)).zfill(chiffres)


def verifier_code_totp(secret: str, code: str, fenetre: int = 1, periode: int = 30) -> bool:
    """Vérifie un code TOTP à 6 chiffres avec tolérance de +/- `fenetre` créneaux (30s)."""
    if not secret:
        return False
    code_propre = "".join(ch for ch in str(code or "") if ch.isdigit())
    if len(code_propre) != 6:
        return False
    maintenant = int(time.time())
    try:
        for dec in range(-fenetre, fenetre + 1):
            attendu = code_totp_pour_instant(secret, timestamp=maintenant + dec * periode, periode=periode)
            if hmac.compare_digest(code_propre, attendu):
                return True
    except Exception:
        return False
    return False


def generer_codes_secours(nombre: int = 8) -> tuple[list[str], list[str]]:
    """Retourne (codes_en_clair, empreintes_hachees)."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    codes_clair: list[str] = []
    empreintes: list[str] = []
    for _ in range(nombre):
        gauche = "".join(secrets.choice(alphabet) for _ in range(4))
        droite = "".join(secrets.choice(alphabet) for _ in range(4))
        code = f"{gauche}-{droite}"
        codes_clair.append(code)
        empreintes.append(make_password(f"{gauche}{droite}"))
    return codes_clair, empreintes


def verifier_et_consommer_code_secours(code: str, hashes: list[str]) -> tuple[bool, list[str]]:
    """Vérifie un code de secours à usage unique et renvoie la liste restante."""
    normalise = "".join(ch for ch in str(code or "").upper() if ch.isalnum())
    if len(normalise) < 6 or not hashes:
        return False, list(hashes or [])
    for idx, h in enumerate(hashes):
        if check_password(normalise, h):
            restants = [item for i, item in enumerate(hashes) if i != idx]
            return True, restants
    return False, list(hashes)
