"""Validateurs métier internationaux (alignés sur src/utilitaires/validation_metier.ts)."""
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import phonenumbers
import pycountry
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email as django_validate_email


def valider_courriel(courriel: str) -> str:
    propre = (courriel or "").strip()
    if not propre or len(propre) > 180:
        raise ValueError("Adresse courriel invalide ou trop longue.")
    try:
        django_validate_email(propre)
    except DjangoValidationError as exc:
        raise ValueError("Format d'adresse courriel invalide.") from exc
    return propre


def valider_code_pays_iso(code_pays: str) -> str:
    propre = (code_pays or "").strip().upper()
    if propre == "INTL":
        return "INTL"
    if len(propre) != 2 or not pycountry.countries.get(alpha_2=propre):
        raise ValueError(f"Code pays ISO 3166-1 invalide : {code_pays}")
    return propre


def valider_code_devise_iso(code_devise: str) -> str:
    propre = (code_devise or "").strip().upper()
    if len(propre) != 3 or not pycountry.currencies.get(alpha_3=propre):
        raise ValueError(f"Code devise ISO 4217 invalide : {code_devise}")
    return propre


def valider_fuseau_iana(fuseau: str) -> str:
    propre = (fuseau or "").strip()
    if not propre:
        raise ValueError("Le fuseau horaire IANA est requis.")
    if propre.upper() == "UTC":
        return "UTC"
    # Accepte un libellé contenant un fuseau IANA préfixé ex. "Europe/Paris (UTC+1)" -> "Europe/Paris"
    candidat = propre.split(" ", 1)[0].strip()
    try:
        ZoneInfo(candidat)
    except ZoneInfoNotFoundError as exc:
        raise ValueError(f"Fuseau horaire IANA invalide : {fuseau}") from exc
    return candidat


def valider_telephone_pays(numero: str, code_pays: str) -> str:
    propre = (numero or "").strip()
    code_propre = valider_code_pays_iso(code_pays)
    region = None if code_propre == "INTL" else code_propre
    try:
        parsed = phonenumbers.parse(propre, region)
    except phonenumbers.NumberParseException as exc:
        raise ValueError("Numéro de téléphone invalide pour le pays sélectionné.") from exc

    if not phonenumbers.is_possible_number(parsed) or not phonenumbers.is_valid_number(parsed):
        raise ValueError(
            f"Le numéro '{propre}' n'est pas valide pour le pays {code_propre}."
        )

    if region:
        attendu_indicatif = phonenumbers.country_code_for_region(region)
        if attendu_indicatif and parsed.country_code != attendu_indicatif:
            raise ValueError(
                f"L'indicatif téléphonique doit correspondre au pays {code_propre} (+{attendu_indicatif})."
            )

    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


def obtenir_modes_paiement_pays(code_pays: str) -> list[str]:
    universels = [
        "Carte bancaire (Stripe/Visa)",
        "Virement bancaire (SEPA/SWIFT)",
        "Mobile Money (Orange/Wave/M-Pesa)",
        "Chèque",
        "Espèces",
    ]
    if (code_pays or "").strip().upper() == "HT":
        return ["MonCash", "NatCash", *universels]
    return universels


def calculer_bulletin_paie(
    salaire_base_htg: float,
    primes_htg: float = 0.0,
    retenues_htg: float = 0.0,
) -> dict[str, float]:
    base = max(0.0, round(float(salaire_base_htg or 0), 2))
    primes = max(0.0, round(float(primes_htg or 0), 2))
    retenues = max(0.0, round(float(retenues_htg or 0), 2))
    brut = round(base + primes, 2)
    net = round(max(0.0, brut - retenues), 2)
    return {
        "salaire_base_htg": base,
        "primes_htg": primes,
        "montant_brut_htg": brut,
        "retenues_htg": retenues,
        "montant_net_htg": net,
    }
