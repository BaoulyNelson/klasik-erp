import { LangueSupportee, obtenir_langue_globale, obtenir_locale_langue, traduire_ui } from './internationalisation';

export type IdentifiantMoyenPaiementInstantane =
  | 'CARTE_BANCAIRE'
  | 'PAYPAL'
  | 'APPLE_PAY'
  | 'GOOGLE_PAY';

export type IdentifiantMoyenPaiementLocal =
  | 'MONCASH'
  | 'NATCASH_AGENT'
  | 'SOGEBANK_GDS'
  | 'SOGEBANK_US'
  | 'UNIBANK_USD'
  | 'UNIBANK_GDS'
  | 'ZELLE_USD';

export type IdentifiantMoyenPaiementSaas =
  | IdentifiantMoyenPaiementInstantane
  | IdentifiantMoyenPaiementLocal;

export type CategorieMoyenPaiement = 'INSTANTANE' | 'LOCAL';

export type DeviseMoyenPaiement = 'HTG' | 'USD';

export interface CoordonneePaiementOfficielle {
  id: 'SOGEBANK_HTG' | 'SOGEBANK_USD' | 'UNIBANK_USD' | 'ZELLE_USD' | 'MOBILE_MONEY';
  libelle: string;
  valeur_principale: string;
  valeur_copier: string;
  titulaire: string;
  localisation?: string;
  telephone?: string;
  ligne_complete: string;
  moyens_lies: IdentifiantMoyenPaiementSaas[];
}

export interface DefinitionMoyenPaiementSaas {
  id: IdentifiantMoyenPaiementSaas;
  nom: string;
  sous_titre?: string;
  categorie: CategorieMoyenPaiement;
  devise: DeviseMoyenPaiement;
  taux_usd: number;
  type_operation:
    | 'Paiement'
    | "Approbation de l'agent"
    | 'Paiement instantané'
    | 'Paiement instantané par carte'
    | 'Compte PayPal ou carte';
  fichier_logo: string;
  fichiers_repli?: string[];
  monogramme: string;
  couleur_badge: string;
  id_coordonnee_principale?: CoordonneePaiementOfficielle['id'];
  coordonnees_resume: string;
  instructions: string;
}

export const COORDONNEES_PAIEMENT_OFFICIELLES: CoordonneePaiementOfficielle[] = [
  {
    id: 'SOGEBANK_HTG',
    libelle: 'Sogebank (HTG)',
    valeur_principale: '210-129-05-97',
    valeur_copier: '210-129-05-97',
    titulaire: 'Baouly NELSON',
    localisation: 'Port-au-Prince',
    telephone: '509 44521822',
    ligne_complete: 'Sogebank (HTG) : 210-129-05-97 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    moyens_lies: ['SOGEBANK_GDS'],
  },
  {
    id: 'SOGEBANK_USD',
    libelle: 'Sogebank (USD)',
    valeur_principale: '211-1151-565',
    valeur_copier: '211-1151-565',
    titulaire: 'Baouly NELSON',
    localisation: 'Port-au-Prince',
    telephone: '509 44521822',
    ligne_complete: 'Sogebank (USD) : 211-1151-565 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    moyens_lies: ['SOGEBANK_US'],
  },
  {
    id: 'UNIBANK_USD',
    libelle: 'Unibank USD',
    valeur_principale: '000-2316-2648-5345',
    valeur_copier: '000-2316-2648-5345',
    titulaire: 'Baouly NELSON',
    localisation: 'Port-au-Prince',
    telephone: '509 44521822',
    ligne_complete: 'Unibank USD : 000-2316-2648-5345 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    moyens_lies: ['UNIBANK_USD', 'UNIBANK_GDS'],
  },
  {
    id: 'ZELLE_USD',
    libelle: 'ZELLE USD',
    valeur_principale: 'elconquistadorbaoulyn@gmail.com',
    valeur_copier: 'elconquistadorbaoulyn@gmail.com',
    titulaire: 'Baouly',
    ligne_complete: 'ZELLE USD : elconquistadorbaoulyn@gmail.com — Titulaire : Baouly',
    moyens_lies: ['ZELLE_USD'],
  },
  {
    id: 'MOBILE_MONEY',
    libelle: 'Moncash / Natcash',
    valeur_principale: '509 44521822',
    valeur_copier: '509 44521822',
    titulaire: 'Baouly NELSON',
    telephone: '509 44521822',
    ligne_complete: 'Moncash / Natcash : numéro 509 44521822 — Titulaire : Baouly NELSON',
    moyens_lies: ['MONCASH', 'NATCASH_AGENT'],
  },
];

export const CATALOGUE_MOYENS_INSTANTANES_DON: DefinitionMoyenPaiementSaas[] = [
  {
    id: 'CARTE_BANCAIRE',
    nom: 'Carte bancaire',
    sous_titre: 'Visa & Mastercard',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement instantané',
    fichier_logo: 'visa.svg',
    fichiers_repli: ['mastercard.svg'],
    monogramme: 'CB',
    couleur_badge: '#0F172A',
    coordonnees_resume: 'Paiement sécurisé par carte (Visa & Mastercard)',
    instructions:
      'Vous serez redirigé vers la page de paiement sécurisée pour finaliser votre don par carte Visa ou Mastercard en USD.',
  },
  {
    id: 'PAYPAL',
    nom: 'PayPal',
    sous_titre: 'Compte PayPal ou carte',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement instantané',
    fichier_logo: 'paypal.svg',
    fichiers_repli: ['paypal.png'],
    monogramme: 'PP',
    couleur_badge: '#003087',
    coordonnees_resume: 'Passerelle officielle PayPal (USD)',
    instructions:
      'Vous serez redirigé vers PayPal pour approuver votre contribution en USD en quelques secondes.',
  },
  {
    id: 'APPLE_PAY',
    nom: 'Apple Pay',
    sous_titre: 'Paiement express iOS / Safari',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement instantané',
    fichier_logo: 'apple-pay.svg',
    monogramme: 'AP',
    couleur_badge: '#111827',
    coordonnees_resume: 'Passerelle express Apple Pay (USD)',
    instructions:
      'Finalisez votre don rapidement via Apple Pay (requiert un appareil et navigateur compatible).',
  },
  {
    id: 'GOOGLE_PAY',
    nom: 'Google Pay',
    sous_titre: 'Paiement express Google',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement instantané',
    fichier_logo: 'google-pay.svg',
    monogramme: 'GP',
    couleur_badge: '#1F2937',
    coordonnees_resume: 'Passerelle express Google Pay (USD)',
    instructions:
      'Finalisez votre don en USD avec votre portefeuille Google Pay en toute sécurité.',
  },
];

export const CATALOGUE_MOYENS_PAIEMENT_SAAS: DefinitionMoyenPaiementSaas[] = [
  {
    id: 'MONCASH',
    nom: 'Moncash',
    categorie: 'LOCAL',
    devise: 'HTG',
    taux_usd: 133.5,
    type_operation: 'Paiement',
    fichier_logo: 'moncash.png',
    monogramme: 'MC',
    couleur_badge: '#E11D48',
    id_coordonnee_principale: 'MOBILE_MONEY',
    coordonnees_resume: 'Moncash : numéro 509 44521822 — Titulaire : Baouly NELSON',
    instructions:
      'Envoyez le montant exact en HTG sur Moncash au numéro 509 44521822 (Titulaire : Baouly NELSON), puis saisissez votre référence de transaction (PAY-...).',
  },
  {
    id: 'NATCASH_AGENT',
    nom: 'Agent Natcash',
    categorie: 'LOCAL',
    devise: 'HTG',
    taux_usd: 135.0,
    type_operation: "Approbation de l'agent",
    fichier_logo: 'natcash.png',
    monogramme: 'NC',
    couleur_badge: '#2563EB',
    id_coordonnee_principale: 'MOBILE_MONEY',
    coordonnees_resume: 'Natcash : numéro 509 44521822 — Titulaire : Baouly NELSON',
    instructions:
      "Effectuez le dépôt auprès d'un Agent Natcash vers le numéro 509 44521822 (Titulaire : Baouly NELSON). Le règlement passe par l'approbation de l'agent.",
  },
  {
    id: 'SOGEBANK_GDS',
    nom: 'Sogebank GDS',
    categorie: 'LOCAL',
    devise: 'HTG',
    taux_usd: 133.0,
    type_operation: 'Paiement',
    fichier_logo: 'sogebank.png',
    fichiers_repli: ['sogebank-gds.png'],
    monogramme: 'SG',
    couleur_badge: '#0284C7',
    id_coordonnee_principale: 'SOGEBANK_HTG',
    coordonnees_resume:
      'Sogebank (HTG) : 210-129-05-97 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    instructions:
      'Effectuez un dépôt ou virement en Gourdes sur Sogebank (HTG) n° 210-129-05-97 au nom de Baouly NELSON (Port-au-Prince, Tél : 509 44521822).',
  },
  {
    id: 'SOGEBANK_US',
    nom: 'Sogebank US',
    categorie: 'LOCAL',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement',
    fichier_logo: 'sogebank.png',
    fichiers_repli: ['sogebank-usd.png'],
    monogramme: 'SU',
    couleur_badge: '#0F766E',
    id_coordonnee_principale: 'SOGEBANK_USD',
    coordonnees_resume:
      'Sogebank (USD) : 211-1151-565 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    instructions:
      'Effectuez un dépôt ou virement en USD sur Sogebank (USD) n° 211-1151-565 au nom de Baouly NELSON (Port-au-Prince, Tél : 509 44521822).',
  },
  {
    id: 'UNIBANK_USD',
    nom: 'Unibank USD',
    categorie: 'LOCAL',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement',
    fichier_logo: 'unibank.png',
    fichiers_repli: ['unibank-usd.png'],
    monogramme: 'UU',
    couleur_badge: '#1D4ED8',
    id_coordonnee_principale: 'UNIBANK_USD',
    coordonnees_resume:
      'Unibank USD : 000-2316-2648-5345 — Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822',
    instructions:
      'Effectuez un dépôt ou virement en USD sur Unibank USD n° 000-2316-2648-5345 au nom de Baouly NELSON (Port-au-Prince, Tél : 509 44521822).',
  },
  {
    id: 'UNIBANK_GDS',
    nom: 'Unibank GDS',
    categorie: 'LOCAL',
    devise: 'HTG',
    taux_usd: 133.0,
    type_operation: 'Paiement',
    fichier_logo: 'unibank.png',
    fichiers_repli: ['unibank-gds.png'],
    monogramme: 'UG',
    couleur_badge: '#4338CA',
    id_coordonnee_principale: 'UNIBANK_USD',
    coordonnees_resume:
      'Titulaire : Baouly NELSON, Port-au-Prince — Tél : 509 44521822 (Unibank USD : 000-2316-2648-5345)',
    instructions:
      'Règlement Unibank en Gourdes (1 USD = 133,00 HTG) — Titulaire : Baouly NELSON, Port-au-Prince, Tél : 509 44521822. Confirmez la référence de bordereau avant soumission.',
  },
  {
    id: 'ZELLE_USD',
    nom: 'ZELLE USD',
    categorie: 'LOCAL',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement',
    fichier_logo: 'zelle.svg',
    fichiers_repli: ['zelle.png', 'zelle-usd.png'],
    monogramme: 'ZL',
    couleur_badge: '#6D28D9',
    id_coordonnee_principale: 'ZELLE_USD',
    coordonnees_resume: 'ZELLE USD : elconquistadorbaoulyn@gmail.com — Titulaire : Baouly',
    instructions:
      'Envoyez le transfert ZELLE USD vers elconquistadorbaoulyn@gmail.com (Titulaire : Baouly), puis saisissez votre référence (PAY-...).',
  },
];

export const CATALOGUE_MOYENS_EN_LIGNE_SAAS: DefinitionMoyenPaiementSaas[] = [
  {
    id: 'CARTE_BANCAIRE',
    nom: 'Carte bancaire',
    sous_titre: 'Stripe — Visa / Mastercard',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Paiement instantané par carte',
    fichier_logo: 'visa.svg',
    fichiers_repli: ['mastercard.svg'],
    monogramme: 'CB',
    couleur_badge: '#0F172A',
    coordonnees_resume: 'Stripe Checkout — Visa / Mastercard (USD)',
    instructions:
      'Redirection vers la session sécurisée Stripe Checkout. Votre abonnement est activé automatiquement dès la confirmation du webhook Stripe.',
  },
  {
    id: 'PAYPAL',
    nom: 'PayPal',
    sous_titre: 'Compte PayPal ou carte',
    categorie: 'INSTANTANE',
    devise: 'USD',
    taux_usd: 1.0,
    type_operation: 'Compte PayPal ou carte',
    fichier_logo: 'paypal.svg',
    fichiers_repli: ['paypal.png'],
    monogramme: 'PP',
    couleur_badge: '#003087',
    coordonnees_resume: 'PayPal Checkout (USD)',
    instructions:
      'Lancez le flux sécurisé PayPal Checkout. Votre abonnement est activé automatiquement dès la validation du paiement PayPal.',
  },
];

export const CATALOGUE_MOYENS_ABONNEMENT_SAAS: DefinitionMoyenPaiementSaas[] = [
  ...CATALOGUE_MOYENS_EN_LIGNE_SAAS,
  ...CATALOGUE_MOYENS_PAIEMENT_SAAS,
];

export const CATALOGUE_TOUS_MOYENS_DON: DefinitionMoyenPaiementSaas[] = [
  ...CATALOGUE_MOYENS_INSTANTANES_DON,
  ...CATALOGUE_MOYENS_PAIEMENT_SAAS,
];

export const FICHIERS_LOGOS_PAIEMENT_STATIQUES: readonly string[] = CATALOGUE_TOUS_MOYENS_DON.map(
  (m) => `images/payments/${m.fichier_logo}`
);

export function obtenir_moyen_paiement_saas(
  id_ou_nom?: string | null
): DefinitionMoyenPaiementSaas {
  const propre = (id_ou_nom ?? '').trim().toUpperCase();
  return (
    CATALOGUE_TOUS_MOYENS_DON.find(
      (m) => m.id === propre || m.nom.toUpperCase() === propre
    ) ?? CATALOGUE_MOYENS_PAIEMENT_SAAS[0]
  );
}

export function formater_taux_change_moyen(
  moyen: DefinitionMoyenPaiementSaas,
  langue: LangueSupportee = obtenir_langue_globale()
): string {
  const locale = obtenir_locale_langue(langue);
  const taux_formate = moyen.taux_usd.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `1 USD = ${taux_formate} ${moyen.devise}`;
}

export function calculer_conversion_moyen_paiement(
  montant_usd: number,
  moyen: DefinitionMoyenPaiementSaas,
  langue: LangueSupportee = obtenir_langue_globale()
): {
  montant_usd: number;
  montant_converti: number;
  montant_formate: string;
  taux_formate: string;
} {
  const locale = obtenir_locale_langue(langue);
  const base_usd = Math.max(0, Number(montant_usd) || 0);
  const brut = base_usd * moyen.taux_usd;
  const montant_converti = Number(brut.toFixed(2));
  const montant_formate = `${montant_converti.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${moyen.devise}`;
  return {
    montant_usd: Number(base_usd.toFixed(2)),
    montant_converti,
    montant_formate,
    taux_formate: formater_taux_change_moyen(moyen, langue),
  };
}

export function generer_reference_pay(): string {
  const maintenant = new Date();
  const aaaa = maintenant.getFullYear();
  const mm = String(maintenant.getMonth() + 1).padStart(2, '0');
  const jj = String(maintenant.getDate()).padStart(2, '0');
  const alea = Math.floor(100000 + Math.random() * 900000);
  return `PAY-${aaaa}${mm}${jj}-${alea}`;
}

export interface DonneesRecuPaiementSaas {
  type_recu: 'ABONNEMENT' | 'DON';
  reference_transaction: string;
  moyen: DefinitionMoyenPaiementSaas;
  montant_usd: number;
  montant_converti: number;
  montant_formate: string;
  taux_formate: string;
  coordonnees_utilisees: string;
  libelle_objet: string;
  payeur_nom: string;
  payeur_detail?: string;
  statut_libelle: string;
  date_iso: string;
  nom_plateforme?: string;
}

function echapper_html(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function construire_html_recu_paiement(donnees: DonneesRecuPaiementSaas): string {
  if (donnees.type_recu === 'DON') {
    throw new Error('Les reçus de don doivent être générés au format PDF.');
  }

  const origine =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const url_logo_static = `${origine}/images/payments/${donnees.moyen.fichier_logo}`;
  const fichier_repli = donnees.moyen.fichiers_repli?.[0] ?? donnees.moyen.fichier_logo;
  const url_logo_public = `${origine}/${fichier_repli}`;
  const date_lisible = new Date(donnees.date_iso).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const titre_doc = `Reçu d'abonnement SaaS — ${donnees.reference_transaction}`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>${echapper_html(titre_doc)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px; }
    .card { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    .header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 24px 28px; border-bottom: 1px solid #e2e8f0; background: #0f172a; color: #ffffff; }
    .brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
    .sub { font-size: 12px; color: #cbd5e1; margin-top: 4px; }
    .ref { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 13px; background: rgba(255,255,255,0.12); padding: 6px 12px; border-radius: 8px; }
    .body { padding: 24px 28px; }
    .method-box { display: flex; align-items: center; gap: 16px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; margin-bottom: 20px; }
    .method-logo { width: 52px; height: 52px; object-fit: contain; border-radius: 10px; background: #ffffff; border: 1px solid #e2e8f0; padding: 4px; }
    .grid { width: 100%; border-collapse: collapse; font-size: 13px; }
    .grid td { padding: 10px 0; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    .grid td.label { color: #64748b; width: 42%; }
    .grid td.val { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; }
    .total { margin-top: 18px; padding: 16px 18px; border-radius: 12px; background: #ecfdf5; border: 1px solid #a7f3d0; display: flex; justify-content: space-between; align-items: center; }
    .total-label { font-size: 13px; color: #065f46; font-weight: 600; }
    .total-amount { font-family: ui-monospace, monospace; font-size: 22px; font-weight: 800; color: #047857; font-variant-numeric: tabular-nums; }
    .footer { padding: 16px 28px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; align-items: center; }
    @media print { body { background: #ffffff; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">${echapper_html(donnees.nom_plateforme || 'Klasik ERP')}</div>
        <div class="sub">${echapper_html('Reçu officiel de règlement SaaS')}</div>
      </div>
      <div class="ref">${echapper_html(donnees.reference_transaction)}</div>
    </div>
    <div class="body">
      <div class="method-box">
        <img
          src="${echapper_html(url_logo_static)}"
          alt="${echapper_html(donnees.moyen.nom)}"
          class="method-logo"
          onerror="if(!this.dataset.retry){this.dataset.retry='1';this.src='${echapper_html(url_logo_public)}';}else{this.style.display='none';}"
        />
        <div>
          <div style="font-size:15px;font-weight:700;">${echapper_html(donnees.moyen.nom)}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">
            ${echapper_html(donnees.moyen.type_operation)} · ${echapper_html(donnees.taux_formate)}
          </div>
        </div>
      </div>

      <table class="grid">
        <tr>
          <td class="label">${echapper_html(tradi('Objet'))}</td>
          <td class="val">${echapper_html(donnees.libelle_objet)}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Payeur / Institution'))}</td>
          <td class="val">${echapper_html(donnees.payeur_nom)}${donnees.payeur_detail ? ` · ${echapper_html(donnees.payeur_detail)}` : ''}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Référence de transaction'))}</td>
          <td class="val" style="font-family:ui-monospace,monospace;">${echapper_html(donnees.reference_transaction)}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Moyen de paiement'))}</td>
          <td class="val">${echapper_html(donnees.moyen.nom)} (${echapper_html(donnees.moyen.type_operation)})</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Taux de change appliqué'))}</td>
          <td class="val" style="font-family:ui-monospace,monospace;">${echapper_html(donnees.taux_formate)}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Montant de référence (USD)'))}</td>
          <td class="val" style="font-family:ui-monospace,monospace;">${donnees.montant_usd.toFixed(2)} USD</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Coordonnées utilisées'))}</td>
          <td class="val">${echapper_html(donnees.coordonnees_utilisees)}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Statut'))}</td>
          <td class="val">${echapper_html(donnees.statut_libelle)}</td>
        </tr>
        <tr>
          <td class="label">${echapper_html(tradi('Date et heure'))}</td>
          <td class="val">${echapper_html(date_lisible)}</td>
        </tr>
      </table>

      <div class="total">
        <span class="total-label">${echapper_html(tradi('Montant converti réglé'))}</span>
        <span class="total-amount">${echapper_html(donnees.montant_formate)}</span>
      </div>
    </div>
    <div class="footer">
      <span>${echapper_html(donnees.nom_plateforme || 'Klasik ERP')} · Baouly NELSON</span>
      <button class="no-print" onclick="window.print()" style="padding:6px 12px;border-radius:6px;border:1px solid #cbd5e1;background:#ffffff;cursor:pointer;font-weight:600;">Imprimer</button>
    </div>
  </div>
</body>
</html>`;
}

function tradi(libelle: string): string {
  return traduire_ui(libelle);
}

export async function construire_pdf_recu_don(
  donnees: DonneesRecuPaiementSaas
): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const largeur_page = pdf.internal.pageSize.getWidth();
  const marge = 18;
  const largeur_contenu = largeur_page - marge * 2;
  const date_lisible = new Date(donnees.date_iso).toLocaleString('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  pdf.setProperties({
    title: `Recu de don - ${donnees.reference_transaction}`,
    subject: donnees.libelle_objet,
    author: donnees.nom_plateforme || 'Klasik ERP',
    creator: 'Klasik ERP',
  });

  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, largeur_page, 43, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(pdf.splitTextToSize(donnees.nom_plateforme || 'Klasik ERP', 112), marge, 17);
  pdf.setFontSize(10);
  pdf.text(tradi('Justificatif de don'), marge, 31);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(donnees.reference_transaction, largeur_page - marge, 20, { align: 'right' });

  let position_y = 57;
  const ajouter_champ = (libelle: string, valeur: string) => {
    const lignes = pdf.splitTextToSize(valeur.trim() || '-', largeur_contenu);
    const hauteur = Math.max(14, lignes.length * 5 + 8);
    if (position_y + hauteur > 270) {
      pdf.addPage();
      position_y = 20;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text(tradi(libelle), marge, position_y);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(lignes, marge, position_y + 6);
    position_y += hauteur;
    pdf.setDrawColor(226, 232, 240);
    pdf.line(marge, position_y - 2, largeur_page - marge, position_y - 2);
  };

  ajouter_champ('Payeur / Institution', donnees.payeur_detail
    ? `${donnees.payeur_nom} · ${donnees.payeur_detail}`
    : donnees.payeur_nom);
  ajouter_champ('Objet', donnees.libelle_objet);
  ajouter_champ('Moyen de paiement', `${donnees.moyen.nom} · ${donnees.moyen.type_operation}`);
  ajouter_champ('Référence de transaction', donnees.reference_transaction);
  ajouter_champ('Taux de change appliqué', donnees.taux_formate);
  ajouter_champ('Coordonnées utilisées', donnees.coordonnees_utilisees);
  ajouter_champ('Statut', donnees.statut_libelle);
  ajouter_champ('Date et heure', date_lisible);
  ajouter_champ('Montant de référence (USD)', `${donnees.montant_usd.toFixed(2)} USD`);

  if (position_y + 25 > 280) {
    pdf.addPage();
    position_y = 20;
  }
  pdf.setFillColor(236, 253, 245);
  pdf.setDrawColor(167, 243, 208);
  pdf.roundedRect(marge, position_y + 2, largeur_contenu, 22, 3, 3, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(6, 95, 70);
  pdf.setFontSize(10);
  pdf.text(tradi('Montant converti réglé'), marge + 5, position_y + 11);
  pdf.setTextColor(4, 120, 87);
  pdf.setFontSize(15);
  pdf.text(donnees.montant_formate, largeur_page - marge - 5, position_y + 16, {
    align: 'right',
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    `${donnees.nom_plateforme || 'Klasik ERP'} · ${donnees.reference_transaction}`,
    marge,
    287
  );

  return pdf.output('blob');
}

export async function telecharger_recu_paiement(
  donnees: DonneesRecuPaiementSaas
): Promise<void> {
  const ref_propre = donnees.reference_transaction.replace(/[^A-Za-z0-9_-]/g, '_');
  if (donnees.type_recu === 'DON') {
    const blob = await construire_pdf_recu_don(donnees);
    const url = URL.createObjectURL(blob);
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = `recu-don-${ref_propre}.pdf`;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const html = construire_html_recu_paiement(donnees);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `recu-${ref_propre}.html`;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
