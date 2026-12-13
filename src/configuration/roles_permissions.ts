import {
  DefinitionRole,
  IdentifiantPermission,
  IdentifiantRole,
  IdentifiantRoute,
  TypeEtablissement,
} from '../modeles/erp';
import { obtenir_langue_globale, traduire_ui } from './internationalisation';

export const CATALOGUE_PERMISSIONS: {
  id: IdentifiantPermission;
  libelle: string;
  module: string;
}[] = [
  { id: 'tableau_de_bord:voir', libelle: 'Consulter le tableau de bord', module: 'Socle' },
  { id: 'admissions:voir', libelle: 'Consulter les dossiers d’admission', module: 'Admissions' },
  { id: 'admissions:gerer', libelle: 'Valider et créer des inscriptions', module: 'Admissions' },
  { id: 'apprenants:voir', libelle: 'Consulter l’annuaire et dossiers 360°', module: 'Apprenants' },
  { id: 'apprenants:gerer', libelle: 'Modifier les fiches apprenants', module: 'Apprenants' },
  { id: 'pedagogie:voir', libelle: 'Consulter notes et assiduité', module: 'Pédagogie' },
  { id: 'pedagogie:noter', libelle: 'Saisir les notes et évaluations', module: 'Pédagogie' },
  { id: 'pedagogie:appel', libelle: 'Effectuer l’appel numérique', module: 'Pédagogie' },
  { id: 'pedagogie:verrouiller', libelle: 'Verrouiller les périodes académiques', module: 'Pédagogie' },
  { id: 'campus_numerique:voir', libelle: 'Accéder au Campus Numérique & LMS', module: 'Pédagogie' },
  { id: 'emplois_du_temps:voir', libelle: 'Consulter les emplois du temps', module: 'Planification' },
  { id: 'emplois_du_temps:gerer', libelle: 'Gérer salles et emplois du temps', module: 'Planification' },
  { id: 'stages:voir', libelle: 'Consulter les stages et entreprises', module: 'Stages' },
  { id: 'stages:gerer', libelle: 'Attribuer et évaluer les stages', module: 'Stages' },
  { id: 'finances:voir', libelle: 'Consulter les soldes et recettes', module: 'Finances' },
  { id: 'finances:encaisser', libelle: 'Encaisser des versements', module: 'Finances' },
  { id: 'finances:gerer', libelle: 'Gérer tarifs, bourses et clôtures', module: 'Finances' },
  { id: 'rh:voir', libelle: 'Consulter le personnel', module: 'Ressources humaines' },
  { id: 'rh:gerer', libelle: 'Gérer contrats et paie', module: 'Ressources humaines' },
  { id: 'documents:voir', libelle: 'Consulter le registre des documents', module: 'Documents' },
  { id: 'documents:emettre', libelle: 'Émettre des documents officiels', module: 'Documents' },
  { id: 'communication:voir', libelle: 'Consulter les annonces et messages', module: 'Communication' },
  { id: 'communication:envoyer', libelle: 'Envoyer des communications ciblées', module: 'Communication' },
  { id: 'services:voir', libelle: 'Consulter bibliothèque, santé, cantine', module: 'Services' },
  { id: 'services:gerer', libelle: 'Administrer les services annexes', module: 'Services' },
  {
    id: 'bibliotheque_materiels:voir',
    libelle: 'Consulter le catalogue bibliothèque & matériels',
    module: 'Bibliothèque & Matériels',
  },
  {
    id: 'bibliotheque_materiels:gerer',
    libelle: 'Gérer ouvrages, inventaire matériel et prêts',
    module: 'Bibliothèque & Matériels',
  },
  { id: 'rapports:voir', libelle: 'Générer et exporter les rapports', module: 'Rapports' },
  { id: 'parametres:voir', libelle: 'Consulter les paramètres', module: 'Administration' },
  { id: 'parametres:gerer', libelle: 'Modifier la configuration de l’établissement', module: 'Administration' },
  { id: 'roles:gerer', libelle: 'Gérer les rôles et permissions', module: 'Sécurité' },
  { id: 'audit:voir', libelle: 'Consulter le journal d’audit', module: 'Sécurité' },
  { id: 'plateforme:gerer', libelle: 'Créer des établissements (Super-admin)', module: 'Plateforme' },
  { id: 'portail:parent', libelle: 'Accéder au portail Parent / Tuteur', module: 'Portails' },
  { id: 'portail:apprenant', libelle: 'Accéder au portail Apprenant / Étudiant', module: 'Portails' },
  { id: 'portail:enseignant', libelle: 'Accéder au portail Enseignant', module: 'Portails' },
  { id: 'actualites:voir', libelle: 'Consulter les actualités & événements', module: 'Communication' },
  { id: 'actualites:gerer', libelle: 'Publier et gérer les actualités', module: 'Communication' },
  { id: 'messagerie:utiliser', libelle: 'Utiliser la messagerie directe', module: 'Communication' },
  { id: 'badges:voir', libelle: 'Consulter les cartes & badges QR', module: 'Scolarité' },
  { id: 'badges:gerer', libelle: 'Émettre badges & scanner les accès', module: 'Scolarité' },
  { id: 'importations:gerer', libelle: 'Importer des données en masse (CSV)', module: 'Administration' },
  { id: 'comptes:gerer', libelle: 'Gérer les comptes utilisateurs & 2FA', module: 'Sécurité' },
  { id: 'rgpd:gerer', libelle: 'Administrer la conformité RGPD', module: 'Sécurité' },
  { id: 'profil:voir', libelle: 'Gérer son profil personnel & photo', module: 'Compte' },
];

/**
 * Permissions d'exécution métier quotidienne strictement réservées aux rôles
 * opérationnels de chaque établissement (séparation des privilèges SaaS / locataire).
 * Le Super-administrateur Plateforme pilote l'infrastructure, la sécurité, le RBAC
 * et l'audit en lecture seule, sans jamais saisir de notes, faire l'appel,
 * valider un bulletin ou encaisser de frais pour un établissement.
 */
export const PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN: IdentifiantPermission[] = [
  'admissions:gerer',
  'apprenants:gerer',
  'pedagogie:noter',
  'pedagogie:appel',
  'pedagogie:verrouiller',
  'emplois_du_temps:gerer',
  'stages:gerer',
  'finances:encaisser',
  'finances:gerer',
  'rh:gerer',
  'documents:emettre',
  'communication:envoyer',
  'services:gerer',
  'bibliotheque_materiels:gerer',
  'actualites:gerer',
  'badges:gerer',
  'importations:gerer',
  'messagerie:utiliser',
];

/**
 * Permissions temporaires strictement en lecture seule accordées uniquement
 * lors d'une SessionSupportExceptionnel approuvée par l'établissement.
 */
export const PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE: IdentifiantPermission[] = [
  'tableau_de_bord:voir',
  'admissions:voir',
  'apprenants:voir',
  'pedagogie:voir',
  'campus_numerique:voir',
  'emplois_du_temps:voir',
  'stages:voir',
  'finances:voir',
  'rh:voir',
  'documents:voir',
  'communication:voir',
  'services:voir',
  'bibliotheque_materiels:voir',
  'actualites:voir',
  'badges:voir',
  'rapports:voir',
  'parametres:voir',
  'audit:voir',
  'profil:voir',
];

export const ROLES: Record<IdentifiantRole, DefinitionRole> = {
  SUPER_ADMIN: {
    id: 'SUPER_ADMIN',
    libelle: 'Super-administrateur Plateforme',
    libelle_court: 'Super-admin',
    description:
      'Gouvernance SaaS, provisionnement, facturation et supervision sans accès aux données personnelles des établissements (sauf session support approuvée en lecture seule).',
    types_applicables: 'TOUS',
    permissions_defaut: ['plateforme:gerer', 'profil:voir'],
  },
  DIRECTEUR: {
    id: 'DIRECTEUR',
    libelle: 'Directeur / Recteur / Doyen',
    libelle_court: 'Direction',
    description: 'Supervise l’établissement, valide les résultats, les finances et les documents officiels.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'admissions:voir',
      'admissions:gerer',
      'apprenants:voir',
      'apprenants:gerer',
      'pedagogie:voir',
      'pedagogie:verrouiller',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'stages:voir',
      'finances:voir',
      'finances:gerer',
      'rh:voir',
      'rh:gerer',
      'documents:voir',
      'documents:emettre',
      'communication:voir',
      'communication:envoyer',
      'services:voir',
      'bibliotheque_materiels:voir',
      'bibliotheque_materiels:gerer',
      'rapports:voir',
      'parametres:voir',
      'parametres:gerer',
      'roles:gerer',
      'audit:voir',
      'actualites:voir',
      'actualites:gerer',
      'messagerie:utiliser',
      'badges:voir',
      'badges:gerer',
      'importations:gerer',
      'comptes:gerer',
      'rgpd:gerer',
      'profil:voir',
    ],
  },
  ADMIN_ETAB: {
    id: 'ADMIN_ETAB',
    libelle: 'Administrateur de l’établissement',
    libelle_court: 'Admin étab.',
    description: 'Configure les structures académiques, comptes utilisateurs, modèles et paramètres.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'admissions:voir',
      'admissions:gerer',
      'apprenants:voir',
      'apprenants:gerer',
      'pedagogie:voir',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'emplois_du_temps:gerer',
      'stages:voir',
      'finances:voir',
      'rh:voir',
      'documents:voir',
      'documents:emettre',
      'communication:voir',
      'communication:envoyer',
      'services:voir',
      'services:gerer',
      'bibliotheque_materiels:voir',
      'bibliotheque_materiels:gerer',
      'rapports:voir',
      'parametres:voir',
      'parametres:gerer',
      'roles:gerer',
      'audit:voir',
      'actualites:voir',
      'actualites:gerer',
      'messagerie:utiliser',
      'badges:voir',
      'badges:gerer',
      'importations:gerer',
      'comptes:gerer',
      'rgpd:gerer',
      'profil:voir',
    ],
  },
  SCOLARITE: {
    id: 'SCOLARITE',
    libelle: 'Agent d’inscription / Scolarité',
    libelle_court: 'Scolarité',
    description: 'Gère les admissions, pièces justificatives, matricules et délivrance d’attestations.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'admissions:voir',
      'admissions:gerer',
      'apprenants:voir',
      'apprenants:gerer',
      'pedagogie:voir',
      'emplois_du_temps:voir',
      'documents:voir',
      'documents:emettre',
      'communication:voir',
      'communication:envoyer',
      'bibliotheque_materiels:voir',
      'rapports:voir',
      'actualites:voir',
      'actualites:gerer',
      'messagerie:utiliser',
      'badges:voir',
      'badges:gerer',
      'importations:gerer',
      'profil:voir',
    ],
  },
  ECONOME: {
    id: 'ECONOME',
    libelle: 'Économe / Caissier / Comptable',
    libelle_court: 'Économat',
    description:
      'Encaisse les paiements multi-devises, gère les échéanciers, relances et clôture de caisse.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'finances:voir',
      'finances:encaisser',
      'finances:gerer',
      'rh:voir',
      'rh:gerer',
      'documents:voir',
      'communication:voir',
      'communication:envoyer',
      'rapports:voir',
      'actualites:voir',
      'messagerie:utiliser',
      'importations:gerer',
      'profil:voir',
    ],
  },
  DIR_ETUDES: {
    id: 'DIR_ETUDES',
    libelle: 'Directeur des études / Préfet',
    libelle_court: 'Dir. Études',
    description: 'Organise les emplois du temps, contrôle les notes, conseils de classe et assiduité.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'pedagogie:voir',
      'pedagogie:noter',
      'pedagogie:appel',
      'pedagogie:verrouiller',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'emplois_du_temps:gerer',
      'stages:voir',
      'documents:voir',
      'documents:emettre',
      'communication:voir',
      'communication:envoyer',
      'services:voir',
      'bibliotheque_materiels:voir',
      'bibliotheque_materiels:gerer',
      'rapports:voir',
      'actualites:voir',
      'actualites:gerer',
      'messagerie:utiliser',
      'badges:voir',
      'badges:gerer',
      'profil:voir',
    ],
  },
  ENSEIGNANT: {
    id: 'ENSEIGNANT',
    libelle: 'Enseignant / Formateur / Chargé de cours',
    libelle_court: 'Enseignant',
    description: 'Effectue l’appel numérique, saisit les notes et tient le cahier de textes.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'pedagogie:voir',
      'pedagogie:noter',
      'pedagogie:appel',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'bibliotheque_materiels:voir',
      'communication:voir',
      'portail:enseignant',
      'actualites:voir',
      'messagerie:utiliser',
      'badges:voir',
      'profil:voir',
    ],
  },
  RESP_STAGES: {
    id: 'RESP_STAGES',
    libelle: 'Responsable des stages',
    libelle_court: 'Stages',
    description: 'Pilote les entreprises partenaires, conventions et évaluations de stage.',
    types_applicables: ['PRO', 'UNIVERSITE'],
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'stages:voir',
      'stages:gerer',
      'documents:voir',
      'documents:emettre',
      'communication:voir',
      'communication:envoyer',
      'rapports:voir',
      'profil:voir',
    ],
  },
  SERVICES_ANNEXES: {
    id: 'SERVICES_ANNEXES',
    libelle: 'Bibliothécaire / Infirmier / Cantine',
    libelle_court: 'Services',
    description: 'Administre la bibliothèque, l’infirmerie, les abonnements cantine et transport.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'services:voir',
      'services:gerer',
      'bibliotheque_materiels:voir',
      'bibliotheque_materiels:gerer',
      'communication:voir',
      'profil:voir',
    ],
  },
  PARENT: {
    id: 'PARENT',
    libelle: 'Parent / Tuteur',
    libelle_court: 'Parent',
    description: 'Consulte les notes, absences, paiements et messages de ses enfants.',
    types_applicables: ['SCOLAIRE'],
    permissions_defaut: [
      'portail:parent',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'communication:voir',
      'documents:voir',
      'actualites:voir',
      'messagerie:utiliser',
      'badges:voir',
      'profil:voir',
    ],
  },
  APPRENANT: {
    id: 'APPRENANT',
    libelle: 'Apprenant / Élève / Étudiant',
    libelle_court: 'Apprenant',
    description: 'Accède à son emploi du temps, ses notes, son solde et ses documents.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'portail:apprenant',
      'campus_numerique:voir',
      'emplois_du_temps:voir',
      'bibliotheque_materiels:voir',
      'communication:voir',
      'documents:voir',
      'actualites:voir',
      'messagerie:utiliser',
      'badges:voir',
      'profil:voir',
    ],
  },
  AUDITEUR: {
    id: 'AUDITEUR',
    libelle: 'Auditeur / Lecture seule',
    libelle_court: 'Auditeur',
    description: 'Consulte l’ensemble des indicateurs, rapports et journaux d’audit sans modification.',
    types_applicables: 'TOUS',
    permissions_defaut: [
      'tableau_de_bord:voir',
      'apprenants:voir',
      'pedagogie:voir',
      'emplois_du_temps:voir',
      'stages:voir',
      'finances:voir',
      'rh:voir',
      'documents:voir',
      'bibliotheque_materiels:voir',
      'rapports:voir',
      'audit:voir',
      'profil:voir',
    ],
  },
};

export const PERMISSIONS_PAR_ROUTE: Record<IdentifiantRoute, IdentifiantPermission> = {
  tableau_de_bord: 'tableau_de_bord:voir',
  apprenants: 'apprenants:voir',
  structure: 'parametres:voir',
  terminologie: 'parametres:voir',
  roles_audit: 'roles:gerer',
  admissions: 'admissions:voir',
  pedagogie: 'pedagogie:voir',
  emplois_du_temps: 'emplois_du_temps:voir',
  stages: 'stages:voir',
  finances: 'finances:voir',
  ressources_humaines: 'rh:voir',
  documents: 'documents:voir',
  communication: 'communication:voir',
  services: 'services:voir',
  bibliotheque_materiels: 'bibliotheque_materiels:voir',
  rapports: 'rapports:voir',
  parametres: 'parametres:voir',
  portail_parent: 'portail:parent',
  portail_apprenant: 'portail:apprenant',
  portail_enseignant: 'portail:enseignant',
  campus_numerique: 'campus_numerique:voir',
  plateforme: 'plateforme:gerer',
  actualites: 'actualites:voir',
  messagerie: 'messagerie:utiliser',
  badges: 'badges:voir',
  importations: 'importations:gerer',
  comptes: 'comptes:gerer',
  rgpd: 'rgpd:gerer',
  profil: 'profil:voir',
};

export function obtenir_libelle_role_etablissement(
  id_role: IdentifiantRole,
  type: TypeEtablissement,
  langue: 'fr' | 'en' | 'es' | 'ht' = obtenir_langue_globale()
): string {
  if (id_role === 'DIRECTEUR') {
    if (langue === 'en') {
      if (type === 'PRO') return 'Center Director';
      if (type === 'SCOLAIRE') return 'School Principal';
      return 'Rector / Dean';
    }
    if (langue === 'es') {
      if (type === 'PRO') return 'Director del centro';
      if (type === 'SCOLAIRE') return 'Director escolar';
      return 'Rector / Decano';
    }
    if (langue === 'ht') {
      if (type === 'PRO') return 'Direktè sant lan';
      if (type === 'SCOLAIRE') return 'Direktè lekòl la';
      return 'Rektè / Dwayen';
    }
    if (type === 'PRO') return 'Directeur du centre';
    if (type === 'SCOLAIRE') return 'Directeur d’établissement';
    return 'Recteur / Doyen';
  }
  if (id_role === 'ENSEIGNANT') {
    if (langue === 'en') {
      if (type === 'PRO') return 'Instructor';
      if (type === 'SCOLAIRE') return 'Teacher';
      return 'Professor / Lecturer';
    }
    if (langue === 'es') {
      if (type === 'PRO') return 'Formador';
      if (type === 'SCOLAIRE') return 'Profesor';
      return 'Docente investigador';
    }
    if (langue === 'ht') {
      if (type === 'PRO') return 'Fòmatè';
      if (type === 'SCOLAIRE') return 'Pwofesè';
      return 'Pwofesè-chèchè';
    }
    if (type === 'PRO') return 'Formateur';
    if (type === 'SCOLAIRE') return 'Professeur';
    return 'Enseignant-chercheur';
  }
  if (id_role === 'APPRENANT') {
    if (langue === 'en') {
      if (type === 'PRO') return 'Trainee / Intern';
      if (type === 'SCOLAIRE') return 'Student';
      return 'University Student';
    }
    if (langue === 'es') {
      if (type === 'PRO') return 'Aprendiz / Pasante';
      if (type === 'SCOLAIRE') return 'Alumno';
      return 'Estudiante';
    }
    if (langue === 'ht') {
      if (type === 'PRO') return 'Apran / Estajyè';
      if (type === 'SCOLAIRE') return 'Elèv';
      return 'Etidyan';
    }
    if (type === 'PRO') return 'Apprenant / Stagiaire';
    if (type === 'SCOLAIRE') return 'Élève';
    return 'Étudiant';
  }
  if (id_role === 'DIR_ETUDES') {
    if (langue === 'en') {
      if (type === 'SCOLAIRE') return 'Dean of Discipline / Academic Dir.';
      if (type === 'UNIVERSITE') return 'Vice-Rector of Academics';
      return 'Academic Coordinator';
    }
    if (langue === 'es') {
      if (type === 'SCOLAIRE') return 'Prefecto / Dir. Académico';
      if (type === 'UNIVERSITE') return 'Vicerrector Académico';
      return 'Coordinador Pedagógico';
    }
    if (langue === 'ht') {
      if (type === 'SCOLAIRE') return 'Prefè disiplin / Dir. Etid';
      if (type === 'UNIVERSITE') return 'Vis-rektè akademik';
      return 'Responsab pedagojik';
    }
    if (type === 'SCOLAIRE') return 'Préfet de discipline / Dir. Études';
    if (type === 'UNIVERSITE') return 'Vice-recteur académique';
    return 'Responsable pédagogique';
  }
  const role = ROLES[id_role] ?? ROLES.DIRECTEUR;
  return traduire_ui(role.libelle, langue);
}

export function obtenir_role_localise(
  id_role: IdentifiantRole,
  langue: 'fr' | 'en' | 'es' | 'ht' = obtenir_langue_globale()
): DefinitionRole {
  const base = ROLES[id_role] ?? ROLES.DIRECTEUR;
  if (langue === 'fr') return base;
  return {
    ...base,
    libelle: traduire_ui(base.libelle, langue),
    libelle_court: traduire_ui(base.libelle_court, langue),
    description: traduire_ui(base.description, langue),
  };
}

export function obtenir_catalogue_permissions_localise(
  langue: 'fr' | 'en' | 'es' | 'ht' = obtenir_langue_globale()
) {
  if (langue === 'fr') return CATALOGUE_PERMISSIONS;
  return CATALOGUE_PERMISSIONS.map((perm) => ({
    ...perm,
    libelle: traduire_ui(perm.libelle, langue),
    module: traduire_ui(perm.module, langue),
  }));
}
