"""Catalogue officiel des 9 moyens de paiement SaaS (2 en ligne USD + 7 locaux), taux de change et coordonnées."""

MOYENS_PAIEMENT_SAAS: dict[str, dict] = {
    "CARTE_BANCAIRE": {
        "id": "CARTE_BANCAIRE",
        "nom": "Carte bancaire (Stripe)",
        "devise": "USD",
        "taux_usd": 1.00,
        "type_operation": "Paiement instantané par carte",
        "coordonnees": "Stripe Checkout — Visa / Mastercard (USD)",
        "categorie": "INSTANTANE",
    },
    "PAYPAL": {
        "id": "PAYPAL",
        "nom": "PayPal",
        "devise": "USD",
        "taux_usd": 1.00,
        "type_operation": "Compte PayPal ou carte",
        "coordonnees": "PayPal Checkout (USD)",
        "categorie": "INSTANTANE",
    },
    "MONCASH": {
        "id": "MONCASH",
        "nom": "Moncash",
        "devise": "HTG",
        "taux_usd": 133.50,
        "type_operation": "Paiement",
        "coordonnees": "Numéro 509 44521822 — Titulaire : Baouly NELSON",
        "categorie": "LOCAL",
    },
    "NATCASH_AGENT": {
        "id": "NATCASH_AGENT",
        "nom": "Agent Natcash",
        "devise": "HTG",
        "taux_usd": 135.00,
        "type_operation": "Approbation de l'agent",
        "coordonnees": "Numéro 509 44521822 — Titulaire : Baouly NELSON",
        "categorie": "LOCAL",
    },
    "SOGEBANK_GDS": {
        "id": "SOGEBANK_GDS",
        "nom": "Sogebank GDS",
        "devise": "HTG",
        "taux_usd": 133.00,
        "type_operation": "Paiement",
        "coordonnees": "Sogebank (HTG) : 210-129-05-97 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822",
        "categorie": "LOCAL",
    },
    "SOGEBANK_US": {
        "id": "SOGEBANK_US",
        "nom": "Sogebank US",
        "devise": "USD",
        "taux_usd": 1.00,
        "type_operation": "Paiement",
        "coordonnees": "Sogebank (USD) : 211-1151-565 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822",
        "categorie": "LOCAL",
    },
    "UNIBANK_USD": {
        "id": "UNIBANK_USD",
        "nom": "Unibank USD",
        "devise": "USD",
        "taux_usd": 1.00,
        "type_operation": "Paiement",
        "coordonnees": "Unibank USD : 000-2316-2648-5345 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822",
        "categorie": "LOCAL",
    },
    "UNIBANK_GDS": {
        "id": "UNIBANK_GDS",
        "nom": "Unibank GDS",
        "devise": "HTG",
        "taux_usd": 133.00,
        "type_operation": "Paiement",
        "coordonnees": "Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822",
        "categorie": "LOCAL",
    },
    "ZELLE_USD": {
        "id": "ZELLE_USD",
        "nom": "ZELLE USD",
        "devise": "USD",
        "taux_usd": 1.00,
        "type_operation": "Paiement",
        "coordonnees": "ZELLE USD : elconquistadorbaoulyn@gmail.com — Titulaire : Baouly",
        "categorie": "LOCAL",
    },
}


def resoudre_moyen_paiement_saas(code: str | None) -> dict | None:
    if not code:
        return None
    cle = str(code).strip().upper()
    return MOYENS_PAIEMENT_SAAS.get(cle)


def calculer_montant_paiement_saas(prix_mensuel_usd: float, code_moyen: str) -> dict:
    moyen = resoudre_moyen_paiement_saas(code_moyen)
    if not moyen:
        raise ValueError("Moyen de paiement SaaS non pris en charge.")
    montant_converti = round(float(prix_mensuel_usd) * float(moyen["taux_usd"]), 2)
    return {
        "moyen_paiement_saas": moyen["id"],
        "devise_paiement_saas": moyen["devise"],
        "taux_change_paiement_saas": moyen["taux_usd"],
        "montant_paiement_saas": montant_converti,
        "coordonnees_paiement_saas": moyen["coordonnees"],
    }
