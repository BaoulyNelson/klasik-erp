import {
  IdentifiantPermission,
  IdentifiantRoute,
  SectionPlateforme,
  TypeEtablissement,
} from '../modeles/erp';
import {
  DICTIONNAIRE_I18N,
  LangueSupportee,
  obtenir_langue_globale,
  traduire_ui,
} from './internationalisation';
import { obtenir_terminologie } from './terminologie';

export interface ElementNavigation {
  id: IdentifiantRoute;
  libelle: string;
  groupe: 'SOCLE' | 'SCOLARITE_PEDAGOGIE' | 'GESTION' | 'PORTAILS';
  permission_requise: IdentifiantPermission;
  types_autorises: TypeEtablissement[] | 'TOUS';
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  nom_icone:
    | 'TableauDeBord'
    | 'Utilisateurs'
    | 'Couches'
    | 'Langues'
    | 'BouclierValidation'
    | 'AjoutUtilisateur'
    | 'ChapeauDiplome'
    | 'Calendrier'
    | 'Mallette'
    | 'Portefeuille'
    | 'PaieBadge'
    | 'DocumentTexte'
    | 'BulleMessage'
    | 'Colis'
    | 'GraphiqueBarres'
    | 'Parametres'
    | 'CoeurPartenaire'
    | 'ValidationUtilisateur'
    | 'LivreOuvert'
    | 'OrdinateurPortable'
    | 'Globe'
    | 'JournalActualites'
    | 'Discussion'
    | 'CarteIdentite'
    | 'ImportFichier'
    | 'GestionUtilisateur'
    | 'Bouclier'
    | 'CercleUtilisateur'
    | 'Bibliotheque';
}

function libelle_pedagogie(type: TypeEtablissement, langue: LangueSupportee): string {
  const tr = (fr: string) => traduire_ui(fr, langue);
  if (type === 'PRO') {
    if (langue === 'en') return 'Modules & Grades';
    if (langue === 'es') return 'Módulos y Notas';
    if (langue === 'ht') return 'Modil & Nòt';
    return tr('Modules & Notes');
  }
  if (type === 'SCOLAIRE') {
    if (langue === 'en') return 'Grades, Report Cards & Roll';
    if (langue === 'es') return 'Notas, Boletines y Asistencia';
    if (langue === 'ht') return 'Nòt, Kanè & Prezans';
    return tr('Notes, Bulletins & Appel');
  }
  if (langue === 'en') return 'Course Units, Credits & Grades';
  if (langue === 'es') return 'Asignaturas, Créditos y Notas';
  if (langue === 'ht') return 'Kou, Kredi & Nòt';
  return tr('UE, Crédits & Notes');
}

function libelle_stages(type: TypeEtablissement, langue: LangueSupportee): string {
  if (type === 'UNIVERSITE') {
    if (langue === 'en') return 'Internships & Theses';
    if (langue === 'es') return 'Prácticas y Tesis';
    if (langue === 'ht') return 'Estaj & Memwa';
    return 'Stages & Mémoires';
  }
  if (langue === 'en') return 'Internships & Placement';
  if (langue === 'es') return 'Prácticas y Colocación';
  if (langue === 'ht') return 'Estaj & Plasman';
  return 'Stages & Placement';
}

function libelle_rh(term_enseignant_pluriel: string, langue: LangueSupportee): string {
  const court = term_enseignant_pluriel.split(' ')[0];
  if (langue === 'en') return `HR & Payroll (${court})`;
  if (langue === 'es') return `RR.HH. y Nómina (${court})`;
  if (langue === 'ht') return `RH & Pèy (${court})`;
  return `RH & Paie (${court})`;
}

function libelle_portail(role_label: string, langue: LangueSupportee): string {
  if (langue === 'en') return `${role_label} Portal`;
  if (langue === 'es') return `Portal ${role_label}`;
  if (langue === 'ht') return `Pòtay ${role_label}`;
  return `Portail ${role_label}`;
}

export function obtenir_elements_navigation(
  type: TypeEtablissement,
  langue: LangueSupportee = obtenir_langue_globale()
): ElementNavigation[] {
  const term = obtenir_terminologie(type, langue);
  const routes_i18n = DICTIONNAIRE_I18N[langue]?.routes ?? {};
  const r = (id: IdentifiantRoute, defaut_fr: string) => routes_i18n[id] ?? defaut_fr;

  const elements: ElementNavigation[] = [
    // Groupe SOCLE
    {
      id: 'tableau_de_bord',
      libelle: r('tableau_de_bord', 'Tableau de bord'),
      groupe: 'SOCLE',
      permission_requise: 'tableau_de_bord:voir',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'TableauDeBord',
    },
    {
      id: 'apprenants',
      libelle: term.apprenant_pluriel,
      groupe: 'SOCLE',
      permission_requise: 'apprenants:voir',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'Utilisateurs',
    },
    {
      id: 'structure',
      libelle: term.unite_pluriel,
      groupe: 'SOCLE',
      permission_requise: 'parametres:voir',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'Couches',
    },
    {
      id: 'terminologie',
      libelle: r('terminologie', 'Moteur contextuel'),
      groupe: 'SOCLE',
      permission_requise: 'parametres:voir',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'Langues',
    },
    {
      id: 'roles_audit',
      libelle: r('roles_audit', 'Rôles & Audit'),
      groupe: 'SOCLE',
      permission_requise: 'roles:gerer',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'BouclierValidation',
    },
    {
      id: 'comptes',
      libelle: r('comptes', 'Comptes & Sécurité 2FA'),
      groupe: 'SOCLE',
      permission_requise: 'comptes:gerer',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'GestionUtilisateur',
    },
    {
      id: 'rgpd',
      libelle: r('rgpd', 'Conformité RGPD'),
      groupe: 'SOCLE',
      permission_requise: 'rgpd:gerer',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'Bouclier',
    },
    {
      id: 'profil',
      libelle: r('profil', 'Mon profil'),
      groupe: 'SOCLE',
      permission_requise: 'profil:voir',
      types_autorises: 'TOUS',
      phase: 1,
      nom_icone: 'CercleUtilisateur',
    },

    // Groupe SCOLARITE & PEDAGOGIE
    {
      id: 'admissions',
      libelle: r('admissions', 'Admissions & Inscriptions'),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'admissions:voir',
      types_autorises: 'TOUS',
      phase: 2,
      nom_icone: 'AjoutUtilisateur',
    },
    {
      id: 'pedagogie',
      libelle: libelle_pedagogie(type, langue),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'pedagogie:voir',
      types_autorises: 'TOUS',
      phase: 3,
      nom_icone: 'ChapeauDiplome',
    },
    {
      id: 'emplois_du_temps',
      libelle: r('emplois_du_temps', 'Emplois du temps'),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'emplois_du_temps:voir',
      types_autorises: 'TOUS',
      phase: 3,
      nom_icone: 'Calendrier',
    },
    {
      id: 'stages',
      libelle: libelle_stages(type, langue),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'stages:voir',
      types_autorises: ['PRO', 'UNIVERSITE'],
      phase: 3,
      nom_icone: 'Mallette',
    },
    {
      id: 'campus_numerique',
      libelle: r('campus_numerique', 'Campus Numérique & LMS'),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'campus_numerique:voir',
      types_autorises: 'TOUS',
      phase: 3,
      nom_icone: 'OrdinateurPortable',
    },
    {
      id: 'badges',
      libelle: r('badges', 'Cartes & Badges QR'),
      groupe: 'SCOLARITE_PEDAGOGIE',
      permission_requise: 'badges:voir',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'CarteIdentite',
    },

    // Groupe GESTION & SERVICES
    {
      id: 'finances',
      libelle: r('finances', 'Finances & Caisse'),
      groupe: 'GESTION',
      permission_requise: 'finances:voir',
      types_autorises: 'TOUS',
      phase: 4,
      nom_icone: 'Portefeuille',
    },
    {
      id: 'ressources_humaines',
      libelle: libelle_rh(term.enseignant_pluriel, langue),
      groupe: 'GESTION',
      permission_requise: 'rh:voir',
      types_autorises: 'TOUS',
      phase: 4,
      nom_icone: 'PaieBadge',
    },
    {
      id: 'documents',
      libelle: r('documents', 'Documents officiels'),
      groupe: 'GESTION',
      permission_requise: 'documents:voir',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'DocumentTexte',
    },
    {
      id: 'communication',
      libelle: r('communication', 'Diffusions & Annonces'),
      groupe: 'GESTION',
      permission_requise: 'communication:voir',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'BulleMessage',
    },
    {
      id: 'messagerie',
      libelle: r('messagerie', 'Messagerie directe'),
      groupe: 'GESTION',
      permission_requise: 'messagerie:utiliser',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'Discussion',
    },
    {
      id: 'actualites',
      libelle: r('actualites', 'Actualités & Événements'),
      groupe: 'GESTION',
      permission_requise: 'actualites:voir',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'JournalActualites',
    },
    {
      id: 'bibliotheque_materiels',
      libelle: r('bibliotheque_materiels', 'Bibliothèque & Matériels'),
      groupe: 'GESTION',
      permission_requise: 'bibliotheque_materiels:voir',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'Bibliotheque',
    },
    {
      id: 'services',
      libelle: r('services', 'Services annexes'),
      groupe: 'GESTION',
      permission_requise: 'services:voir',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'Colis',
    },
    {
      id: 'rapports',
      libelle: r('rapports', 'Rapports & Autorités'),
      groupe: 'GESTION',
      permission_requise: 'rapports:voir',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'GraphiqueBarres',
    },
    {
      id: 'importations',
      libelle: r('importations', 'Centre d’importation'),
      groupe: 'GESTION',
      permission_requise: 'importations:gerer',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'ImportFichier',
    },
    {
      id: 'parametres',
      libelle: r('parametres', 'Paramètres établissement'),
      groupe: 'GESTION',
      permission_requise: 'parametres:voir',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'Parametres',
    },
    {
      id: 'plateforme',
      libelle: r('plateforme', 'Console SaaS Multi-Pays'),
      groupe: 'GESTION',
      permission_requise: 'plateforme:gerer',
      types_autorises: 'TOUS',
      phase: 6,
      nom_icone: 'Globe',
    },

    // Groupe PORTAILS
    {
      id: 'portail_parent',
      libelle: r('portail_parent', 'Portail Parent / Tuteur'),
      groupe: 'PORTAILS',
      permission_requise: 'portail:parent',
      types_autorises: ['SCOLAIRE'],
      phase: 5,
      nom_icone: 'CoeurPartenaire',
    },
    {
      id: 'portail_apprenant',
      libelle: libelle_portail(term.apprenant_singulier, langue),
      groupe: 'PORTAILS',
      permission_requise: 'portail:apprenant',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'ValidationUtilisateur',
    },
    {
      id: 'portail_enseignant',
      libelle: libelle_portail(term.enseignant_singulier, langue),
      groupe: 'PORTAILS',
      permission_requise: 'portail:enseignant',
      types_autorises: 'TOUS',
      phase: 5,
      nom_icone: 'LivreOuvert',
    },
  ];

  return elements.filter(
    (element) => element.types_autorises === 'TOUS' || element.types_autorises.includes(type)
  );
}

export const LIBELLES_GROUPES_NAVIGATION: Record<ElementNavigation['groupe'], string> = {
  SOCLE: 'Socle & Référentiel',
  SCOLARITE_PEDAGOGIE: 'Scolarité & Pédagogie',
  GESTION: 'Finances, RH & Administration',
  PORTAILS: 'Portails dédiés',
};

export function obtenir_libelles_groupes_navigation(
  langue: LangueSupportee = obtenir_langue_globale()
): Record<ElementNavigation['groupe'], string> {
  return DICTIONNAIRE_I18N[langue]?.groupes ?? LIBELLES_GROUPES_NAVIGATION;
}

export type GroupePlateforme = 'PILOTAGE' | 'MONETISATION' | 'SUPPORT' | 'SYSTEME';

export interface ElementNavigationPlateforme {
  id: SectionPlateforme;
  libelle: string;
  description: string;
  groupe: GroupePlateforme;
  nom_icone:
    | 'TableauDeBord'
    | 'Batiment'
    | 'Utilisateurs'
    | 'CreditCard'
    | 'Etiquette'
    | 'TicketPromo'
    | 'Support'
    | 'Megaphone'
    | 'Coeur'
    | 'Audit'
    | 'Sante'
    | 'Configuration';
  badge?: 'paiements' | 'tickets';
  indicateur_sante?: boolean;
}

export const SECTIONS_PLATEFORME_VALIDES: ReadonlySet<SectionPlateforme> = new Set<SectionPlateforme>([
  'apercu',
  'etablissements',
  'utilisateurs',
  'paiements',
  'forfaits',
  'coupons',
  'tickets',
  'annonces',
  'dons',
  'audit',
  'sante',
  'configuration',
]);

export const LIBELLES_GROUPES_PLATEFORME: Record<GroupePlateforme, string> = {
  PILOTAGE: 'Pilotage',
  MONETISATION: 'Monétisation',
  SUPPORT: 'Support & Communication',
  SYSTEME: 'Système',
};

export const ELEMENTS_NAVIGATION_PLATEFORME: ElementNavigationPlateforme[] = [
  // Pilotage
  {
    id: 'apercu',
    libelle: "Vue d'ensemble (KPIs)",
    description: 'Indicateurs clés, revenus consolidés, répartition par pays et activité récente du réseau.',
    groupe: 'PILOTAGE',
    nom_icone: 'TableauDeBord',
  },
  {
    id: 'etablissements',
    libelle: 'Établissements & abonnements',
    description: 'Gestion du parc multi-pays, statuts d’abonnement, suspension, corbeille et vérification QR.',
    groupe: 'PILOTAGE',
    nom_icone: 'Batiment',
  },
  {
    id: 'utilisateurs',
    libelle: 'Utilisateurs globaux',
    description: 'Annuaire global des comptes, sécurité 2FA, équipe plateforme, sessions et tentatives de connexion.',
    groupe: 'PILOTAGE',
    nom_icone: 'Utilisateurs',
  },
  // Monétisation
  {
    id: 'paiements',
    libelle: 'Validation paiements',
    description: 'Validation des paiements MonCash, NatCash et virements en attente, historique et factures émises.',
    groupe: 'MONETISATION',
    nom_icone: 'CreditCard',
    badge: 'paiements',
  },
  {
    id: 'forfaits',
    libelle: 'Forfaits & tarifs',
    description: 'Catalogue officiel des formules SaaS, quotas, fonctionnalités incluses et grille multi-devises.',
    groupe: 'MONETISATION',
    nom_icone: 'Etiquette',
  },
  {
    id: 'coupons',
    libelle: 'Coupons & promotions',
    description: 'Création, activation et suivi des codes promotionnels et remises applicables aux abonnements.',
    groupe: 'MONETISATION',
    nom_icone: 'TicketPromo',
  },
  // Support & Communication
  {
    id: 'tickets',
    libelle: 'Tickets & demandes',
    description: 'Traitement des tickets d’assistance envoyés par les établissements et suivi des statuts.',
    groupe: 'SUPPORT',
    nom_icone: 'Support',
    badge: 'tickets',
  },
  {
    id: 'annonces',
    libelle: 'Annonces globales',
    description: 'Publication de bannières et communications ciblées vers l’ensemble du réseau ou certains forfaits.',
    groupe: 'SUPPORT',
    nom_icone: 'Megaphone',
  },
  {
    id: 'dons',
    libelle: 'Dons',
    description: 'Soutien communautaire à la plateforme et accès direct au module officiel de contribution.',
    groupe: 'SUPPORT',
    nom_icone: 'Coeur',
  },
  // Système
  {
    id: 'audit',
    libelle: "Journal d'audit",
    description: 'Traçabilité complète des actions critiques, exports CSV, sessions actives et conformité sécurité.',
    groupe: 'SYSTEME',
    nom_icone: 'Audit',
  },
  {
    id: 'sante',
    libelle: 'Santé technique',
    description: 'Supervision en direct de la base de données, stockage médias, trafic API 24h, erreurs 5xx et sauvegardes.',
    groupe: 'SYSTEME',
    nom_icone: 'Sante',
    indicateur_sante: true,
  },
  {
    id: 'configuration',
    libelle: 'Configuration globale & Feature flags',
    description: 'Identité marque blanche, feature flags, paramètres système, organisations multi-campus et référentiels.',
    groupe: 'SYSTEME',
    nom_icone: 'Configuration',
  },
];

export function obtenir_element_plateforme(
  section: SectionPlateforme
): ElementNavigationPlateforme {
  return (
    ELEMENTS_NAVIGATION_PLATEFORME.find((el) => el.id === section) ??
    ELEMENTS_NAVIGATION_PLATEFORME[0]
  );
}

