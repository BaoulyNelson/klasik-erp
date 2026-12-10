"""Marque dynamique pour les métadonnées et les icônes PWA."""
import base64
import binascii
import hashlib
import html
import re
import urllib.parse
from typing import Any

from etablissements.models import ConfigurationPlateforme

COULEURS_MARQUE_HEX = {
    "slate": "#0f172a",
    "indigo": "#4f46e5",
    "blue": "#1d4ed8",
    "emerald": "#059669",
    "amber": "#d97706",
    "violet": "#7c3aed",
}

_MIMES_IMAGE_ACCEPTES = {"image/png", "image/jpeg", "image/webp", "image/svg+xml"}
_TAILLE_MAX_LOGO = 1_000_000


def obtenir_configuration_plateforme() -> ConfigurationPlateforme | None:
    return (
        ConfigurationPlateforme.objects.filter(pk=1)
        .only("nom_plateforme", "accroche_courte", "slogan", "couleur_marque", "url_logo")
        .first()
    )


def empreinte_logo_plateforme(config: ConfigurationPlateforme | None) -> str:
    if not config:
        return "defaut"
    cle = "|".join(
        [
            (config.nom_plateforme or "").strip(),
            (config.accroche_courte or "").strip(),
            (config.couleur_marque or "").strip(),
            (config.url_logo or "").strip(),
        ]
    )
    return hashlib.sha256(cle.encode("utf-8")).hexdigest()[:12]


def extraire_logo_plateforme(url_logo: str) -> tuple[bytes, str] | None:
    brut = (url_logo or "").strip()
    if len(brut) > _TAILLE_MAX_LOGO or not brut.startswith("data:image/") or "," not in brut:
        return None

    entete, corps = brut.split(",", 1)
    mime = entete[5:].split(";", 1)[0].strip().lower()
    if mime not in _MIMES_IMAGE_ACCEPTES:
        return None

    try:
        octets = (
            base64.b64decode(corps, validate=True)
            if ";base64" in entete.lower()
            else urllib.parse.unquote_to_bytes(corps)
        )
    except (binascii.Error, ValueError):
        return None

    if not octets or (mime == "image/png" and not octets.startswith(b"\x89PNG\r\n\x1a\n")):
        return None
    return octets, mime


def construire_manifeste_plateforme(
    manifeste_base: dict[str, Any],
    config: ConfigurationPlateforme | None,
) -> dict[str, Any]:
    manifeste = dict(manifeste_base)
    if not config:
        return manifeste

    nom = (config.nom_plateforme or "").strip() or manifeste.get("name") or "Klasik ERP"
    accroche = (
        (config.accroche_courte or "").strip()
        or (config.slogan or "").strip()
        or manifeste.get("description")
        or ""
    )
    manifeste["name"] = nom
    manifeste["short_name"] = nom[:12].strip() or "Klasik ERP"
    if accroche:
        manifeste["description"] = accroche
    manifeste["theme_color"] = COULEURS_MARQUE_HEX.get(config.couleur_marque or "", "#0f172a")

    url_logo = (config.url_logo or "").strip()
    extrait = extraire_logo_plateforme(url_logo)
    if extrait:
        if extrait[1] == "image/png":
            icones_maskables = [
                {**icone, "purpose": "maskable"}
                for icone in manifeste.get("icons", [])
                if "maskable" in str(icone.get("purpose", "any")).split()
            ]
            manifeste["icons"] = [
                {
                    "src": "/pwa-icon.svg",
                    "sizes": "any",
                    "type": "image/svg+xml",
                    "purpose": "any",
                },
                *icones_maskables,
            ]
        else:
            manifeste["icons"] = [
                {
                    "src": f"/site-logo?v={empreinte_logo_plateforme(config)}",
                    "sizes": "any",
                    "type": extrait[1],
                    "purpose": "any",
                }
            ]
    elif url_logo.startswith(("http://", "https://", "/")):
        manifeste["icons"] = [
            {
                "src": url_logo,
                "sizes": "any",
                "purpose": "any",
            }
        ]
    return manifeste


def injecter_marque_dans_html_frontend(
    html_brut: str,
    config: ConfigurationPlateforme | None,
) -> str:
    if not config:
        return html_brut

    nom = (config.nom_plateforme or "").strip() or "Klasik ERP"
    accroche = (config.accroche_courte or "").strip() or "Gestion éducative multi-établissements"
    couleur = COULEURS_MARQUE_HEX.get(config.couleur_marque or "", "#0f172a")
    url_logo = (config.url_logo or "").strip()
    empreinte = empreinte_logo_plateforme(config)
    resultat = re.sub(
        r"<title>.*?</title>",
        f"<title>{html.escape(f'{nom} — {accroche}')}</title>",
        html_brut,
        count=1,
        flags=re.IGNORECASE | re.DOTALL,
    )
    resultat = re.sub(
        r'(<meta\s+[^>]*name=["\']theme-color["\'][^>]*content=["\'])[^"\']*(["\'])',
        lambda match: f"{match.group(1)}{html.escape(couleur)}{match.group(2)}",
        resultat,
        flags=re.IGNORECASE,
    )
    resultat = re.sub(
        r'(<meta\s+[^>]*name=["\']apple-mobile-web-app-title["\'][^>]*content=["\'])[^"\']*(["\'])',
        lambda match: f"{match.group(1)}{html.escape(nom)}{match.group(2)}",
        resultat,
        flags=re.IGNORECASE,
    )
    resultat = re.sub(
        r'(<link\s+[^>]*rel=["\']manifest["\'][^>]*href=["\'])[^"\']*(["\'])',
        lambda match: f"{match.group(1)}/manifest.webmanifest?v={empreinte}{match.group(2)}",
        resultat,
        flags=re.IGNORECASE,
    )

    if url_logo:
        logo_valide = extraire_logo_plateforme(url_logo) is not None or url_logo.startswith(
            ("http://", "https://", "/")
        )
        if logo_valide:
            resultat = re.sub(
                r'<link\b[^>]*rel=["\'](?:icon|shortcut icon|apple-touch-icon)["\'][^>]*>\s*',
                "",
                resultat,
                flags=re.IGNORECASE,
            )
            href_logo = f"/site-logo?v={empreinte}" if url_logo.startswith("data:image/") else url_logo
            href = html.escape(href_logo)
            icones = (
                f'<link rel="apple-touch-icon" href="{href}" />\n'
                f'<link rel="icon" href="{href}" />\n'
            )
            resultat = re.sub(
                r"</head>",
                lambda match: f"{icones}{match.group(0)}",
                resultat,
                count=1,
                flags=re.IGNORECASE,
            )

    return resultat
