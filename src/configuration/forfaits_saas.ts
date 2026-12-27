import {
  CodeDevise,
  ConfigurationEtablissement,
  ConfigurationTarifsForfaits,
} from '../modeles/erp';
import { CATALOGUE_DEVISES } from './regions_devises';
import {
  LangueSupportee,
  obtenir_langue_globale,
  obtenir_locale_langue,
  traduire_ui,
} from './internationalisation';

export type OffreSaas = ConfigurationEtablissement['offre_saas'];
export type StatutAbonnementSaas = NonNullable<
  ConfigurationEtablissement['statut_abonnement_saas']
>;

export const TARIFS_FORFAITS_SAAS_PAR_DEFAUT: ConfigurationTarifsForfaits = {
  Gratuit: { prix_mensuel_usd: 0, quota_apprenants: 30 },
  Essentiel: { prix_mensuel_usd: 79, quota_apprenants: 300 },
  Croissance: { prix_mensuel_usd: 199, quota_apprenants: 2000 },
  Institutionnel: { prix_mensuel_usd: 449, quota_apprenants: null },
};

export function obtenir_duree_essai_gratuit(
  parametres?: Record<string, unknown>,
  defaut = 14
): number {
  const valeur = Number(parametres?.duree_essai_jours);
  if (!Number.isFinite(valeur) || valeur < 1) return defaut;
  return Math.min(90, Math.floor(valeur));
}

export interface DefinitionForfaitSaas {
  nom: OffreSaas;
  prix_mensuel_usd: number;
  libelle_prix: string;
  quota_apprenants: number | null;
  libelle_quota: string;
  badge?: string;
  recommande: boolean;
  description: string;
  sous_titre_court: string;
  inclus: string[];
}

export const CATALOGUE_FORFAITS_SAAS: DefinitionForfaitSaas[] = [
  {
    nom: 'Gratuit',
    prix_mensuel_usd: 0,
    libelle_prix: '0 $',
    quota_apprenants: 30,
    libelle_quota: 'Jusqu’à 30 apprenants',
    badge: 'Sans carte requise',
    recommande: false,
    description:
      'Pour démarrer librement sans engagement, tester la plateforme et gérer une petite cohorte.',
    sous_titre_court: '0 $/mois · Jusqu’à 30 apprenants',
    inclus: [
      'Tableau de bord, annuaire & Dossier 360°',
      'Notes, assiduité & bulletins de base',
      '100% isolé, passage aux offres pro à tout moment',
    ],
  },
  {
    nom: 'Essentiel',
    prix_mensuel_usd: 79,
    libelle_prix: '79 $',
    quota_apprenants: 300,
    libelle_quota: 'Jusqu’à 300 apprenants',
    recommande: false,
    description: 'Pour centres de formation et petites écoles (jusqu’à 300 apprenants).',
    sous_titre_court: '79 $/mois · Jusqu’à 300 apprenants',
    inclus: [
      'Tout Gratuit + Admissions complètes & cartes QR',
      'Assiduité hors-ligne, bulletins & relevés officiels',
      'Caisse, reçus QR & relances de scolarité',
    ],
  },
  {
    nom: 'Croissance',
    prix_mensuel_usd: 199,
    libelle_prix: '199 $',
    quota_apprenants: 2000,
    libelle_quota: 'Jusqu’à 2 000 apprenants',
    badge: 'Recommandé',
    recommande: true,
    description: 'Pour établissements scolaires complets et centres techniques multi-filières.',
    sous_titre_court: '199 $/mois · LMS, portails & multi-devises',
    inclus: [
      'Tout Essentiel + Portails Parents & Enseignants',
      'Campus Numérique (LMS), bibliothèque & stages',
      'Multi-devises & paiements Mobile Money / Stripe',
    ],
  },
  {
    nom: 'Institutionnel',
    prix_mensuel_usd: 449,
    libelle_prix: '449 $',
    quota_apprenants: null,
    libelle_quota: 'Apprenants illimités',
    recommande: false,
    description: 'Pour universités LMD, lycées internationaux et réseaux multi-campus.',
    sous_titre_court: '449 $/mois · LMD, multi-campus & tutelles',
    inclus: [
      'Crédits ECTS, GPA 4.0 & jurys de soutenance',
      'Mobilité internationale (visas) & Anciens',
      'Console Super-Admin & exports tutelles (MENFP, CAMES, IB)',
    ],
  },
];

export const TARIFS_MENSUELS_USD_SAAS: Record<OffreSaas, number> = {
  Gratuit: TARIFS_FORFAITS_SAAS_PAR_DEFAUT.Gratuit.prix_mensuel_usd,
  Essentiel: TARIFS_FORFAITS_SAAS_PAR_DEFAUT.Essentiel.prix_mensuel_usd,
  Croissance: TARIFS_FORFAITS_SAAS_PAR_DEFAUT.Croissance.prix_mensuel_usd,
  Institutionnel: TARIFS_FORFAITS_SAAS_PAR_DEFAUT.Institutionnel.prix_mensuel_usd,
};

function obtenir_facteur_pivot(devise: CodeDevise, taux_change_usd: number): number {
  if (devise === 'USD') return taux_change_usd > 0 ? taux_change_usd : 132;
  return CATALOGUE_DEVISES[devise].pivot_htg_par_unite;
}

export function convertir_prix_forfait_usd_vers_devise(
  montant_usd: number,
  devise: CodeDevise,
  taux_change_usd = 132
): number {
  const montant_converti =
    (montant_usd * obtenir_facteur_pivot('USD', taux_change_usd)) /
    obtenir_facteur_pivot(devise, taux_change_usd);
  return Number(montant_converti.toFixed(CATALOGUE_DEVISES[devise].decimales));
}

export function convertir_prix_forfait_devise_vers_usd(
  montant: number,
  devise: CodeDevise,
  taux_change_usd = 132
): number {
  return (
    (montant * obtenir_facteur_pivot(devise, taux_change_usd)) /
    obtenir_facteur_pivot('USD', taux_change_usd)
  );
}

export function obtenir_catalogue_forfaits_localise(
  langue: LangueSupportee = obtenir_langue_globale(),
  tarifs?: ConfigurationTarifsForfaits,
  devise: CodeDevise = 'USD',
  taux_change_usd = 132
): DefinitionForfaitSaas[] {
  const locale = obtenir_locale_langue(langue);
  return CATALOGUE_FORFAITS_SAAS.map((forfait) => {
    const tarif = tarifs?.[forfait.nom] ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT[forfait.nom];
    const prix_devise_active = convertir_prix_forfait_usd_vers_devise(
      tarif.prix_mensuel_usd,
      devise,
      taux_change_usd
    );
    const libelle_prix = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: devise,
    }).format(prix_devise_active);
    const libelle_quota =
      tarif.quota_apprenants === null
        ? traduire_ui('Apprenants illimités', langue)
        : traduire_ui('Jusqu’à {p0} apprenants', langue, {
            p0: tarif.quota_apprenants.toLocaleString(locale),
          });
    const localise = langue === 'fr' ? forfait : {
      ...forfait,
      badge: forfait.badge ? traduire_ui(forfait.badge, langue) : undefined,
      description: traduire_ui(forfait.description, langue),
      inclus: forfait.inclus.map((item) => traduire_ui(item, langue)),
    };

    return {
      ...localise,
      prix_mensuel_usd: tarif.prix_mensuel_usd,
      libelle_prix,
      quota_apprenants: tarif.quota_apprenants,
      libelle_quota,
      sous_titre_court: `${libelle_prix} · ${libelle_quota}`,
    };
  });
}

export function obtenir_definition_forfait(
  offre: OffreSaas,
  langue: LangueSupportee = obtenir_langue_globale(),
  tarifs?: ConfigurationTarifsForfaits,
  devise: CodeDevise = 'USD',
  taux_change_usd = 132
): DefinitionForfaitSaas {
  const catalogue = obtenir_catalogue_forfaits_localise(langue, tarifs, devise, taux_change_usd);
  return catalogue.find((f) => f.nom === offre) ?? catalogue[0];
}

export function traduire_nom_offre_saas(
  offre: OffreSaas,
  langue: LangueSupportee = obtenir_langue_globale()
): string {
  return traduire_ui(offre, langue);
}

export function resoudre_statut_abonnement_saas(
  etablissement: Pick<ConfigurationEtablissement, 'offre_saas' | 'statut_abonnement_saas'>
): StatutAbonnementSaas {
  if (etablissement.offre_saas === 'Gratuit') return 'GRATUIT';
  return etablissement.statut_abonnement_saas ?? 'PAYE';
}

export function formater_statut_abonnement_saas(
  statut: StatutAbonnementSaas,
  langue: LangueSupportee = obtenir_langue_globale()
): { libelle: string; classe_badge: string } {
  switch (statut) {
    case 'GRATUIT':
      return {
        libelle: traduire_ui('Forfait Gratuit (0 $/mois)', langue),
        classe_badge:
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      };
    case 'ESSAI_14J':
      return {
        libelle: traduire_ui('Essai gratuit 14 j (non payé)', langue),
        classe_badge:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
      };
    case 'EN_ATTENTE_PAIEMENT':
      return {
        libelle: traduire_ui('Paiement en attente', langue),
        classe_badge:
          'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
      };
    case 'PAYE':
    default:
      return {
        libelle: traduire_ui('Abonnement réglé & actif', langue),
        classe_badge:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
      };
  }
}
