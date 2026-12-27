import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  obtenir_role_localise,
  PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN,
  PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE,
  ROLES,
} from '../configuration/roles_permissions';
import {
  CONVERSION_CODE_VERS_LIBELLE_LANGUE,
  definir_langue_globale,
  detecter_langue_navigateur,
  LangueSupportee,
  obtenir_langue_globale,
  obtenir_langue_stockee,
  resoudre_code_langue,
  t_ui,
  traduire_ui,
} from '../configuration/internationalisation';
import { traduire_mode_paiement, TOUTES_LES_DEVISES } from '../configuration/regions_devises';
import {
  obtenir_definition_forfait,
  obtenir_duree_essai_gratuit,
  TARIFS_FORFAITS_SAAS_PAR_DEFAUT,
} from '../configuration/forfaits_saas';
import {
  calculer_conversion_moyen_paiement,
  IdentifiantMoyenPaiementSaas,
  obtenir_moyen_paiement_saas,
} from '../configuration/paiements_saas';
import { EST_MODE_DEMO } from '../configuration/mode_demo';
import { DictionnaireTerminologie, obtenir_terminologie } from '../configuration/terminologie';
import {
  generer_code_otp,
  masquer_courriel_ou_telephone,
  valider_politique_mot_de_passe,
} from '../services/service_mots_de_passe';
import {
  calculer_expiration_48h_iso,
  calculer_statut_effectif_invitation,
  construire_contenu_courriel_invitation,
  generer_jeton_invitation_securise,
  lire_jeton_invitation_url,
  PARAMETRE_URL_INVITATION,
} from '../services/service_invitations';
import { formater_montant } from '../services/service_donnees';
import {
  construire_echeancier_defaut,
  recalculer_repartition_echeancier,
} from '../utilitaires/echeancier';
import {
  activer_invitation_api,
  changer_mot_de_passe_api,
  charger_etablissements_plateforme_api,
  charger_profil_api,
  charger_sante_plateforme_api,
  confirmer_reinitialisation_api,
  connexion_api,
  connexion_google_api,
  deconnexion_api,
  demander_reinitialisation_api,
  ErreurApiDjango,
  est_defi_2fa_reponse,
  est_mode_backend_actif,
  generer_cle_idempotence,
  garantir_csrf_api,
  hydrater_donnees_etablissement_api,
  lister_paiements_saas_api,
  lister_tickets_support_plateforme_api,
  lister_tout_api,
  normaliser_utilisateur_api,
  ReponseSessionApi,
  requete_api,
  restaurer_etablissement_plateforme_api,
  supprimer_etablissement_plateforme_api,
  synchroniser_session_admin_api,
  verifier_connexion_2fa_api,
  verifier_invitation_api,
} from '../services/client_api_django';
import {
  APPRENANTS_INITIAUX,
  DOCUMENTS_INITIAUX,
  ELEMENTS_PEDAGOGIQUES_INITIAUX,
  EMPLOIS_DU_TEMPS_INITIAUX,
  ENSEIGNANTS_INITIAUX,
  ETABLISSEMENTS_INITIAUX,
  JOURNAUX_AUDIT_INITIAUX,
  NOTES_INITIALES,
  NOTIFICATIONS_INITIALES,
  PAIEMENTS_INITIAUX,
  PARTENAIRES_INITIAUX,
  PRESENCES_INITIALES,
  UNITES_INITIALES,
  UTILISATEURS_INITIAUX,
} from '../donnees/donnees_initiales';
import {
  calculer_bulletin_paie,
  construire_inscriptions_initiales,
  valider_courriel,
  valider_fuseau_iana,
  valider_telephone_pays,
} from '../utilitaires/validation_metier';
import {
  ABONNEMENTS_SERVICES_INITIAUX,
  ANCIENS_ETUDIANTS_INITIAUX,
  CAHIERS_TEXTES_INITIAUX,
  DEMANDES_CONGE_INITIALES,
  DEPENSES_INITIALES,
  DEVOIRS_LMS_INITIAUX,
  EMPRUNTS_BIBLIOTHEQUE_INITIAUX,
  EVENEMENTS_CALENDRIER_INITIAUX,
  INCIDENTS_DISCIPLINE_INITIAUX,
  INVENTAIRE_INITIAL,
  LIVRES_BIBLIOTHEQUE_INITIAUX,
  PAIE_INITIALE,
  PRETS_MATERIELS_INITIAUX,
  REMISES_DEVOIRS_LMS_INITIALES,
  RESSOURCES_LMS_INITIALES,
  SOUTENANCES_INITIALES,
  VISITES_INFIRMERIE_INITIALES,
  COMMUNICATIONS_INITIALES,
} from '../donnees/donnees_modules_avances';
import {
  ARTICLES_ACTUALITES_INITIAUX,
  BADGES_INITIAUX,
  CONSENTEMENTS_RGPD_INITIAUX,
  DEMANDES_RGPD_INITIALES,
  FILS_DISCUSSION_INITIAUX,
  LOTS_IMPORTATIONS_INITIAUX,
} from '../donnees/donnees_modules_complementaires';
import {
  AbonnementService,
  Apprenant,
  ArticleActualite,
  ArticleInventaire,
  AttributionBadge,
  BulletinPaie,
  CodeDevise,
  CompteUtilisateur,
  ConfigurationEtablissement,
  ConfigurationPlateforme,
  ConsentementRgpd,
  CreneauEmploiDuTemps,
  DemandeConge,
  DemandeRgpd,
  DepenseEnregistree,
  DevoirLms,
  DocumentOfficielEmis,
  ElementPedagogique,
  ElementSynchroHorsLigne,
  EmpruntBibliotheque,
  EntreeCahierTextes,
  EntreeJournalAudit,
  EvenementCalendrierAcademique,
  FicheAncienEtudiant,
  FilDiscussionDirecte,
  IdentifiantPermission,
  IdentifiantRole,
  IdentifiantRoute,
  IncidentDiscipline,
  InscriptionApprenant,
  InvitationUtilisateur,
  LivreBibliotheque,
  LotImportation,
  MessageCommunication,
  MessageDirect,
  MessageToast,
  NoteEvaluation,
  NotificationSysteme,
  OrigineInvitation,
  PaiementEnregistre,
  PartenaireStage,
  PersonnelEnseignant,
  PieceJointeDevoirLms,
  PresenceEnregistree,
  PretMateriel,
  RemiseDevoirLms,
  RessourcePedagogiqueLms,
  ResumePlateformeNav,
  SectionPlateforme,
  SessionSupportExceptionnel,
  SoutenanceMemoire,
  StatutInscription,
  StatutInvitation,
  TypeDevoirLms,
  CritereGrilleDevoir,
  UniteAcademique,
  VisiteInfirmerie,
  EtatMateriel,
} from '../modeles/erp';

const CLE_STOCKAGE_ETAT = 'klasik_etat_erp_v4';
const CLE_STOCKAGE_SESSION = 'klasik_session_v4';
const EST_MODE_BACKEND = est_mode_backend_actif();
const EST_MODE_DEMO_ACTIF = EST_MODE_DEMO && !EST_MODE_BACKEND;
const CONVERSION_LANGUE_PREFEREE: Record<string, LangueSupportee> = {
  Français: 'fr',
  'Créole haïtien': 'ht',
  English: 'en',
  Español: 'es',
  fr: 'fr',
  ht: 'ht',
  en: 'en',
  es: 'es',
};

const ROUTES_VALIDES = new Set<IdentifiantRoute>([
  'tableau_de_bord',
  'apprenants',
  'structure',
  'terminologie',
  'roles_audit',
  'comptes',
  'admissions',
  'pedagogie',
  'emplois_du_temps',
  'stages',
  'badges',
  'finances',
  'ressources_humaines',
  'documents',
  'communication',
  'messagerie',
  'actualites',
  'services',
  'bibliotheque_materiels',
  'importations',
  'rgpd',
  'rapports',
  'parametres',
  'portail_parent',
  'portail_apprenant',
  'portail_enseignant',
  'campus_numerique',
  'plateforme',
  'profil',
]);

const SECTIONS_PLATEFORME_URL_VALIDES = new Set<SectionPlateforme>([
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

const CORRESPONDANCE_ONGLET_PLATEFORME: Record<string, SectionPlateforme> = {
  reseau: 'etablissements',
  forfaits: 'forfaits',
  utilisateurs: 'utilisateurs',
  marque: 'configuration',
};

interface ContexteUrlInitial {
  route_url: IdentifiantRoute | null;
  section_plateforme_url: SectionPlateforme | null;
  id_etab_url: string | null;
  id_apprenant_url: string | null;
  depuis_admin: boolean;
  langue_url: LangueSupportee | null;
  verification_url: boolean;
  empreinte_url: string;
}

function lire_contexte_url_initial(): ContexteUrlInitial {
  if (typeof window === 'undefined') {
    return {
      route_url: null,
      section_plateforme_url: null,
      id_etab_url: null,
      id_apprenant_url: null,
      depuis_admin: false,
      langue_url: null,
      verification_url: false,
      empreinte_url: '',
    };
  }
  const chemin_nettoye = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const segments = chemin_nettoye ? chemin_nettoye.split('/') : [];
  const premier_segment = segments[0] ?? '';
  const second_segment = segments[1] ?? '';
  const params = new URLSearchParams(window.location.search);
  const verification_url = premier_segment === 'verifier' || params.has('verifier');

  let route_url: IdentifiantRoute | null = null;
  let section_plateforme_url: SectionPlateforme | null = null;

  if (!verification_url) {
    if (premier_segment === 'plateforme') {
      route_url = 'plateforme';
      if (SECTIONS_PLATEFORME_URL_VALIDES.has(second_segment as SectionPlateforme)) {
        section_plateforme_url = second_segment as SectionPlateforme;
      } else {
        const onglet_legacy = params.get('onglet')?.trim().toLowerCase() ?? '';
        section_plateforme_url = CORRESPONDANCE_ONGLET_PLATEFORME[onglet_legacy] ?? 'apercu';
      }
    } else if (ROUTES_VALIDES.has(premier_segment as IdentifiantRoute)) {
      route_url = premier_segment as IdentifiantRoute;
    }
  }

  return {
    route_url,
    section_plateforme_url,
    id_etab_url: params.get('etab')?.trim() || null,
    id_apprenant_url: params.get('apprenant')?.trim() || null,
    depuis_admin: params.get('source') === 'admin',
    langue_url: resoudre_code_langue(params.get('lang')),
    verification_url,
    empreinte_url: (params.get('empreinte') ?? params.get('verifier') ?? '').trim(),
  };
}

function est_session_support_valide_pour(
  session: SessionSupportExceptionnel | null,
  id_etablissement: string
): boolean {
  if (!session || session.id_etablissement !== id_etablissement || session.statut !== 'ACTIVE') {
    return false;
  }
  if (session.expire_le && new Date(session.expire_le).getTime() <= Date.now()) {
    return false;
  }
  return true;
}

function extraire_surcharges_permissions_etablissements(
  etablissements: ConfigurationEtablissement[],
  precedent?: Record<string, IdentifiantPermission[]>
): Record<string, IdentifiantPermission[]> {
  const resultat: Record<string, IdentifiantPermission[]> = { ...(precedent ?? {}) };
  for (const etab of etablissements) {
    for (const cle of Object.keys(resultat)) {
      if (cle.startsWith(`${etab.id}:`)) {
        delete resultat[cle];
      }
    }
    if (etab.surcharges_permissions && typeof etab.surcharges_permissions === 'object') {
      for (const [role, perms] of Object.entries(etab.surcharges_permissions)) {
        if (role !== 'SUPER_ADMIN' && Array.isArray(perms)) {
          resultat[`${etab.id}:${role}`] = perms as IdentifiantPermission[];
        }
      }
    }
  }
  return resultat;
}

const UTILISATEUR_INVITE_VIDE: CompteUtilisateur = {
  id: '__invite__',
  nom_complet: '',
  courriel: '',
  telephone: '',
  mot_de_passe_demo: '',
  initiales_avatar: '?',
  affiliations: [],
  est_super_admin_plateforme: false,
  est_actif: true,
};

const ETABLISSEMENT_NEUTRE_VIDE: ConfigurationEtablissement = {
  id: '__aucun__',
  code: '',
  nom: 'Aucun établissement',
  nom_court: 'Plateforme',
  type: 'PRO',
  code_pays: 'INTL',
  nom_pays: '',
  fuseau_horaire: 'UTC',
  autorite_tutelle: '',
  ville: '',
  adresse: '',
  telephone: '',
  courriel: '',
  site_web: '',
  annee_academique: '',
  libelle_periode_courante: '',
  devise_defaut: 'USD',
  taux_change_usd: 132,
  format_matricule: '',
  echelle_notation: 100,
  note_passage: 0,
  couleur_accent: 'blue',
  devise_etablissement: '',
  titre_direction: '',
  nom_direction: '',
  code_sceau: '',
  services_actifs: {
    bibliotheque: false,
    cantine: false,
    transport: false,
    infirmerie: false,
    anciens: false,
  },
  offre_saas: 'Gratuit',
  bloquer_documents_si_impaye: false,
  statut: 'ACTIF',
  comptes_bancaires: [],
};

export interface SaisieFondateurEtablissement {
  nom_complet: string;
  courriel: string;
  telephone: string;
  mot_de_passe: string;
}

interface SessionPersistee {
  mode_affichage: 'accueil' | 'espace_travail';
  est_authentifie?: boolean;
  id_utilisateur_actif: string;
  id_etablissement_actif: string;
  route_active: IdentifiantRoute;
  langue_active?: LangueSupportee;
  devise_active?: CodeDevise;
  surcharge_role?: IdentifiantRole | null;
  theme?: 'clair' | 'sombre';
  barre_laterale_reduite?: boolean;
  id_apprenant_selectionne?: string | null;
}

export const CONFIGURATION_PLATEFORME_DEFAUT: ConfigurationPlateforme = {
  nom_plateforme: 'Klasik ERP',
  accroche_courte: 'SaaS Éducatif Multi-Établissements',
  slogan: 'Plateforme SaaS Multi-Tenant · Déploiement Mondial · 10 Devises',
  titre_banniere: 'L’ERP éducatif mondial qui s’adapte automatiquement à votre institution.',
  resume_pied_page:
    'Infrastructure SaaS multi-établissements internationale dédiée aux écoles professionnelles, établissements scolaires et universités LMD. Multi-pays, multi-devises, caisse QR et résilience hors-ligne.',
  horaires_support: 'Lun–Sam · Support multi-fuseaux (Amériques · Europe · Afrique)',
  initiales_logo: 'K',
  couleur_marque: 'slate',
  courriel_support: 'support@klasik-erp.org',
  telephone_support: '+33 1 86 95 20 10 · +1 (514) 555-0190',
  site_web: 'https://klasik-erp.org',
  adresse_siege: 'Paris · Montréal · Dakar · Londres · Port-au-Prince',
  entite_legale: 'Klasik Technologies Éducatives SAS',
  autoriser_creation_autonome: true,
  tarifs_forfaits_usd: TARIFS_FORFAITS_SAAS_PAR_DEFAUT,
  parametres_systeme: { duree_essai_jours: 14 },
};

interface EtatPersiste {
  configuration_plateforme: ConfigurationPlateforme;
  etablissements: ConfigurationEtablissement[];
  utilisateurs: CompteUtilisateur[];
  invitations_utilisateurs: InvitationUtilisateur[];
  unites: UniteAcademique[];
  elements: ElementPedagogique[];
  enseignants: PersonnelEnseignant[];
  apprenants: Apprenant[];
  inscriptions: InscriptionApprenant[];
  paiements: PaiementEnregistre[];
  notes: NoteEvaluation[];
  presences: PresenceEnregistree[];
  emplois_du_temps: CreneauEmploiDuTemps[];
  evenements_calendrier: EvenementCalendrierAcademique[];
  documents: DocumentOfficielEmis[];
  partenaires: PartenaireStage[];
  depenses: DepenseEnregistree[];
  paie: BulletinPaie[];
  communications: MessageCommunication[];
  cahiers_textes: EntreeCahierTextes[];
  soutenances: SoutenanceMemoire[];
  livres_bibliotheque: LivreBibliotheque[];
  emprunts_bibliotheque: EmpruntBibliotheque[];
  visites_infirmerie: VisiteInfirmerie[];
  incidents_discipline: IncidentDiscipline[];
  abonnements: AbonnementService[];
  inventaire: ArticleInventaire[];
  prets_materiels: PretMateriel[];
  anciens: FicheAncienEtudiant[];
  ressources_lms: RessourcePedagogiqueLms[];
  devoirs_lms: DevoirLms[];
  remises_devoirs_lms: RemiseDevoirLms[];
  articles_actualites: ArticleActualite[];
  consentements_rgpd: ConsentementRgpd[];
  demandes_rgpd: DemandeRgpd[];
  fils_discussion: FilDiscussionDirecte[];
  badges_attribues: AttributionBadge[];
  journaux_importations: LotImportation[];
  demandes_conge: DemandeConge[];
  journaux_audit: EntreeJournalAudit[];
  file_hors_ligne: ElementSynchroHorsLigne[];
  surcharges_permissions: Record<string, IdentifiantPermission[]>;
}

function obtenir_etat_persiste_defaut(): EtatPersiste {
  return {
    configuration_plateforme: CONFIGURATION_PLATEFORME_DEFAUT,
    etablissements: ETABLISSEMENTS_INITIAUX,
    utilisateurs: UTILISATEURS_INITIAUX,
    invitations_utilisateurs: [],
    unites: UNITES_INITIALES,
    elements: ELEMENTS_PEDAGOGIQUES_INITIAUX,
    enseignants: ENSEIGNANTS_INITIAUX,
    apprenants: APPRENANTS_INITIAUX,
    inscriptions: construire_inscriptions_initiales(
      APPRENANTS_INITIAUX,
      UNITES_INITIALES,
      ETABLISSEMENTS_INITIAUX
    ),
    paiements: PAIEMENTS_INITIAUX,
    notes: NOTES_INITIALES,
    presences: PRESENCES_INITIALES,
    emplois_du_temps: EMPLOIS_DU_TEMPS_INITIAUX,
    evenements_calendrier: EVENEMENTS_CALENDRIER_INITIAUX,
    documents: DOCUMENTS_INITIAUX,
    partenaires: PARTENAIRES_INITIAUX,
    depenses: DEPENSES_INITIALES,
    paie: PAIE_INITIALE,
    communications: COMMUNICATIONS_INITIALES,
    cahiers_textes: CAHIERS_TEXTES_INITIAUX,
    soutenances: SOUTENANCES_INITIALES,
    livres_bibliotheque: LIVRES_BIBLIOTHEQUE_INITIAUX,
    emprunts_bibliotheque: EMPRUNTS_BIBLIOTHEQUE_INITIAUX,
    visites_infirmerie: VISITES_INFIRMERIE_INITIALES,
    incidents_discipline: INCIDENTS_DISCIPLINE_INITIAUX,
    abonnements: ABONNEMENTS_SERVICES_INITIAUX,
    inventaire: INVENTAIRE_INITIAL,
    prets_materiels: PRETS_MATERIELS_INITIAUX,
    anciens: ANCIENS_ETUDIANTS_INITIAUX,
    ressources_lms: RESSOURCES_LMS_INITIALES,
    devoirs_lms: DEVOIRS_LMS_INITIAUX,
    remises_devoirs_lms: REMISES_DEVOIRS_LMS_INITIALES,
    articles_actualites: ARTICLES_ACTUALITES_INITIAUX,
    consentements_rgpd: CONSENTEMENTS_RGPD_INITIAUX,
    demandes_rgpd: DEMANDES_RGPD_INITIALES,
    fils_discussion: FILS_DISCUSSION_INITIAUX,
    badges_attribues: BADGES_INITIAUX,
    journaux_importations: LOTS_IMPORTATIONS_INITIAUX,
    demandes_conge: DEMANDES_CONGE_INITIALES,
    journaux_audit: JOURNAUX_AUDIT_INITIAUX,
    file_hors_ligne: [],
    surcharges_permissions: {},
  };
}

function obtenir_etat_backend_vide(): EtatPersiste {
  return {
    configuration_plateforme: CONFIGURATION_PLATEFORME_DEFAUT,
    etablissements: [],
    utilisateurs: [],
    invitations_utilisateurs: [],
    unites: [],
    elements: [],
    enseignants: [],
    apprenants: [],
    inscriptions: [],
    paiements: [],
    notes: [],
    presences: [],
    emplois_du_temps: [],
    evenements_calendrier: [],
    documents: [],
    partenaires: [],
    depenses: [],
    paie: [],
    communications: [],
    cahiers_textes: [],
    soutenances: [],
    livres_bibliotheque: [],
    emprunts_bibliotheque: [],
    visites_infirmerie: [],
    incidents_discipline: [],
    abonnements: [],
    inventaire: [],
    prets_materiels: [],
    anciens: [],
    ressources_lms: [],
    devoirs_lms: [],
    remises_devoirs_lms: [],
    articles_actualites: [],
    consentements_rgpd: [],
    demandes_rgpd: [],
    fils_discussion: [],
    badges_attribues: [],
    journaux_importations: [],
    demandes_conge: [],
    journaux_audit: [],
    file_hors_ligne: [],
    surcharges_permissions: {},
  };
}

function charger_etat_initial(): EtatPersiste {
  if (EST_MODE_BACKEND) {
    return obtenir_etat_backend_vide();
  }
  const defaut = obtenir_etat_persiste_defaut();
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE_ETAT);
    if (!brut) return defaut;
    const analyse = JSON.parse(brut) as Partial<EtatPersiste>;

    const utilisateurs_fusionnes =
      Array.isArray(analyse.utilisateurs) && analyse.utilisateurs.length > 0
        ? [
            ...UTILISATEURS_INITIAUX.map(
              (su) => analyse.utilisateurs?.find((pu) => pu.id === su.id) ?? su
            ),
            ...analyse.utilisateurs.filter(
              (pu) => !UTILISATEURS_INITIAUX.some((su) => su.id === pu.id)
            ),
          ]
        : defaut.utilisateurs;

    const etablissements_fusionnes =
      Array.isArray(analyse.etablissements) && analyse.etablissements.length > 0
        ? analyse.etablissements.map((etab) => ({
            ...ETABLISSEMENTS_INITIAUX[0],
            ...etab,
          }))
        : defaut.etablissements;

    return {
      configuration_plateforme:
        analyse.configuration_plateforme && typeof analyse.configuration_plateforme === 'object'
          ? { ...CONFIGURATION_PLATEFORME_DEFAUT, ...analyse.configuration_plateforme }
          : CONFIGURATION_PLATEFORME_DEFAUT,
      etablissements: etablissements_fusionnes,
      utilisateurs: utilisateurs_fusionnes,
      invitations_utilisateurs: Array.isArray(analyse.invitations_utilisateurs)
        ? analyse.invitations_utilisateurs
        : defaut.invitations_utilisateurs,
      unites: Array.isArray(analyse.unites) ? analyse.unites : defaut.unites,
      elements: Array.isArray(analyse.elements) ? analyse.elements : defaut.elements,
      enseignants: Array.isArray(analyse.enseignants) ? analyse.enseignants : defaut.enseignants,
      apprenants: Array.isArray(analyse.apprenants) ? analyse.apprenants : defaut.apprenants,
      inscriptions: Array.isArray(analyse.inscriptions)
        ? analyse.inscriptions
        : construire_inscriptions_initiales(
            Array.isArray(analyse.apprenants) ? analyse.apprenants : defaut.apprenants,
            Array.isArray(analyse.unites) ? analyse.unites : defaut.unites,
            etablissements_fusionnes
          ),
      paiements: Array.isArray(analyse.paiements) ? analyse.paiements : defaut.paiements,
      notes: Array.isArray(analyse.notes) ? analyse.notes : defaut.notes,
      presences: Array.isArray(analyse.presences) ? analyse.presences : defaut.presences,
      emplois_du_temps: Array.isArray(analyse.emplois_du_temps)
        ? analyse.emplois_du_temps
        : defaut.emplois_du_temps,
      evenements_calendrier: Array.isArray(analyse.evenements_calendrier)
        ? analyse.evenements_calendrier
        : defaut.evenements_calendrier,
      documents: Array.isArray(analyse.documents) ? analyse.documents : defaut.documents,
      partenaires: Array.isArray(analyse.partenaires) ? analyse.partenaires : defaut.partenaires,
      depenses: Array.isArray(analyse.depenses) ? analyse.depenses : defaut.depenses,
      paie: Array.isArray(analyse.paie) ? analyse.paie : defaut.paie,
      communications: Array.isArray(analyse.communications)
        ? analyse.communications
        : defaut.communications,
      cahiers_textes: Array.isArray(analyse.cahiers_textes)
        ? analyse.cahiers_textes
        : defaut.cahiers_textes,
      soutenances: Array.isArray(analyse.soutenances) ? analyse.soutenances : defaut.soutenances,
      livres_bibliotheque: Array.isArray(analyse.livres_bibliotheque)
        ? analyse.livres_bibliotheque
        : defaut.livres_bibliotheque,
      emprunts_bibliotheque: Array.isArray(analyse.emprunts_bibliotheque)
        ? analyse.emprunts_bibliotheque
        : defaut.emprunts_bibliotheque,
      visites_infirmerie: Array.isArray(analyse.visites_infirmerie)
        ? analyse.visites_infirmerie
        : defaut.visites_infirmerie,
      incidents_discipline: Array.isArray(analyse.incidents_discipline)
        ? analyse.incidents_discipline
        : defaut.incidents_discipline,
      abonnements: Array.isArray(analyse.abonnements) ? analyse.abonnements : defaut.abonnements,
      inventaire: Array.isArray(analyse.inventaire)
        ? analyse.inventaire.map((item) => ({
            ...item,
            quantite_disponible: item.quantite_disponible ?? item.quantite,
          }))
        : defaut.inventaire,
      prets_materiels: Array.isArray(analyse.prets_materiels)
        ? analyse.prets_materiels
        : defaut.prets_materiels,
      anciens: Array.isArray(analyse.anciens) ? analyse.anciens : defaut.anciens,
      ressources_lms: Array.isArray(analyse.ressources_lms)
        ? analyse.ressources_lms
        : defaut.ressources_lms,
      devoirs_lms: Array.isArray(analyse.devoirs_lms)
        ? [
            ...analyse.devoirs_lms.map((d) => {
              const modele = DEVOIRS_LMS_INITIAUX.find((m) => m.id === d.id);
              return modele ? { ...modele, ...d, criteres_grille: d.criteres_grille ?? modele.criteres_grille, pieces_jointes: d.pieces_jointes ?? modele.pieces_jointes, commentaires_classe: d.commentaires_classe ?? modele.commentaires_classe } : d;
            }),
            ...DEVOIRS_LMS_INITIAUX.filter(
              (m) => !analyse.devoirs_lms?.some((d) => d.id === m.id)
            ),
          ]
        : defaut.devoirs_lms,
      remises_devoirs_lms: Array.isArray(analyse.remises_devoirs_lms)
        ? analyse.remises_devoirs_lms
        : defaut.remises_devoirs_lms,
      articles_actualites: Array.isArray(analyse.articles_actualites)
        ? analyse.articles_actualites
        : defaut.articles_actualites,
      consentements_rgpd: Array.isArray(analyse.consentements_rgpd)
        ? analyse.consentements_rgpd
        : defaut.consentements_rgpd,
      demandes_rgpd: Array.isArray(analyse.demandes_rgpd)
        ? analyse.demandes_rgpd
        : defaut.demandes_rgpd,
      fils_discussion: Array.isArray(analyse.fils_discussion)
        ? analyse.fils_discussion
        : defaut.fils_discussion,
      badges_attribues: Array.isArray(analyse.badges_attribues)
        ? analyse.badges_attribues
        : defaut.badges_attribues,
      journaux_importations: Array.isArray(analyse.journaux_importations)
        ? analyse.journaux_importations
        : defaut.journaux_importations,
      demandes_conge: Array.isArray(analyse.demandes_conge)
        ? analyse.demandes_conge
        : defaut.demandes_conge,
      journaux_audit: Array.isArray(analyse.journaux_audit)
        ? analyse.journaux_audit
        : defaut.journaux_audit,
      file_hors_ligne: Array.isArray(analyse.file_hors_ligne)
        ? analyse.file_hors_ligne
        : defaut.file_hors_ligne,
      surcharges_permissions:
        analyse.surcharges_permissions && typeof analyse.surcharges_permissions === 'object'
          ? Object.fromEntries(
              Object.entries(analyse.surcharges_permissions).map(([cle, perms]) => [
                cle,
                cle.endsWith(':SUPER_ADMIN') && Array.isArray(perms)
                  ? perms.filter(
                      (p) => !PERMISSIONS_METIER_QUOTIDIEN_EXCLUES_SUPER_ADMIN.includes(p)
                    )
                  : perms,
              ])
            )
          : defaut.surcharges_permissions,
    };
  } catch {
    return defaut;
  }
}

function charger_session_initiale(): SessionPersistee & {
  session_backend_en_attente: boolean;
} {
  const url_initiale = lire_contexte_url_initial();
  const langue_defaut = url_initiale.langue_url ?? detecter_langue_navigateur();
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE_SESSION);
    const analyse = brut ? (JSON.parse(brut) as Partial<SessionPersistee>) : {};
    const route_stockee =
      analyse.route_active && ROUTES_VALIDES.has(analyse.route_active)
        ? analyse.route_active
        : null;
    const route_resolue: IdentifiantRoute =
      url_initiale.route_url ?? route_stockee ?? 'tableau_de_bord';

    const mode_stocke =
      analyse.mode_affichage === 'espace_travail' ? 'espace_travail' : 'accueil';
    const mode_resolu: 'accueil' | 'espace_travail' = url_initiale.depuis_admin
      ? 'accueil'
      : url_initiale.route_url
        ? 'espace_travail'
        : mode_stocke;

    const id_etab_resolu =
      url_initiale.id_etab_url ||
      analyse.id_etablissement_actif ||
      (EST_MODE_BACKEND ? '' : ETABLISSEMENTS_INITIAUX[0].id);

    const langue_resolue =
      url_initiale.langue_url ??
      resoudre_code_langue(analyse.langue_active) ??
      langue_defaut;

    const est_auth_stocke =
      typeof analyse.est_authentifie === 'boolean'
        ? analyse.est_authentifie
        : mode_resolu === 'espace_travail';

    const surcharge_valide =
      analyse.surcharge_role && analyse.surcharge_role in ROLES
        ? analyse.surcharge_role
        : null;

    return {
      mode_affichage: mode_resolu,
      est_authentifie: EST_MODE_BACKEND ? false : est_auth_stocke,
      session_backend_en_attente: EST_MODE_BACKEND && (est_auth_stocke || Boolean(url_initiale.route_url)),
      id_utilisateur_actif: EST_MODE_BACKEND
        ? analyse.id_utilisateur_actif || ''
        : analyse.id_utilisateur_actif || UTILISATEURS_INITIAUX[1].id,
      id_etablissement_actif: id_etab_resolu,
      route_active: route_resolue,
      langue_active: langue_resolue,
      devise_active:
        analyse.devise_active && TOUTES_LES_DEVISES.includes(analyse.devise_active)
          ? analyse.devise_active
          : undefined,
      surcharge_role: surcharge_valide,
      theme: analyse.theme === 'sombre' ? 'sombre' : 'clair',
      barre_laterale_reduite: Boolean(analyse.barre_laterale_reduite),
      id_apprenant_selectionne:
        url_initiale.id_apprenant_url ?? analyse.id_apprenant_selectionne ?? null,
    };
  } catch {
    const mode_repli =
      !url_initiale.depuis_admin && url_initiale.route_url ? 'espace_travail' : 'accueil';
    return {
      mode_affichage: mode_repli,
      est_authentifie: EST_MODE_BACKEND ? false : mode_repli === 'espace_travail',
      session_backend_en_attente: EST_MODE_BACKEND && Boolean(url_initiale.route_url),
      id_utilisateur_actif: EST_MODE_BACKEND ? '' : UTILISATEURS_INITIAUX[1].id,
      id_etablissement_actif:
        url_initiale.id_etab_url || (EST_MODE_BACKEND ? '' : ETABLISSEMENTS_INITIAUX[0].id),
      route_active: url_initiale.route_url ?? 'tableau_de_bord',
      langue_active: langue_defaut,
      surcharge_role: null,
      theme: 'clair',
      barre_laterale_reduite: false,
      id_apprenant_selectionne: url_initiale.id_apprenant_url ?? null,
    };
  }
}

interface ValeurContexteErp {
  // État multi-établissements & utilisateur
  configuration_plateforme: ConfigurationPlateforme;
  mode_affichage: 'accueil' | 'espace_travail';
  definir_mode_affichage: (mode: 'accueil' | 'espace_travail') => void;
  est_authentifie: boolean;
  chargement_session_backend: boolean;
  etablissements: ConfigurationEtablissement[];
  etablissements_accessibles: ConfigurationEtablissement[];
  utilisateurs: CompteUtilisateur[];
  etablissement_actif: ConfigurationEtablissement;
  terminologie: DictionnaireTerminologie;
  utilisateur_actif: CompteUtilisateur;
  id_role_actif: IdentifiantRole;
  devise_active: CodeDevise;
  langue_active: LangueSupportee;
  definir_langue_active: (langue: LangueSupportee) => void;
  t: (texte_fr: string, parametres?: Record<string, string | number>) => string;
  theme: 'clair' | 'sombre';
  barre_laterale_reduite: boolean;
  route_active: IdentifiantRoute;
  section_plateforme_active: SectionPlateforme;
  resume_plateforme_nav: ResumePlateformeNav;
  definir_resume_plateforme_nav: React.Dispatch<React.SetStateAction<ResumePlateformeNav>>;
  id_apprenant_selectionne: string | null;
  ecran_connexion_ouvert: boolean;
  palette_commandes_ouverte: boolean;
  modale_nouvel_etablissement_ouverte: boolean;
  modale_don_ouverte: boolean;
  modale_aide_ouverte: boolean;
  offre_saas_creation_selectionnee: ConfigurationEtablissement['offre_saas'];
  hors_ligne_simule: boolean;
  navigateur_en_ligne: boolean;
  notifications_toast: MessageToast[];
  notifications: NotificationSysteme[];

  // Données strictement isolées pour l'établissement actif
  unites_etablissement: UniteAcademique[];
  elements_etablissement: ElementPedagogique[];
  enseignants_etablissement: PersonnelEnseignant[];
  apprenants_etablissement: Apprenant[];
  inscriptions_etablissement: InscriptionApprenant[];
  paiements_etablissement: PaiementEnregistre[];
  notes_etablissement: NoteEvaluation[];
  presences_etablissement: PresenceEnregistree[];
  emplois_du_temps_etablissement: CreneauEmploiDuTemps[];
  evenements_calendrier_etablissement: EvenementCalendrierAcademique[];
  documents_etablissement: DocumentOfficielEmis[];
  partenaires_etablissement: PartenaireStage[];
  depenses_etablissement: DepenseEnregistree[];
  paie_etablissement: BulletinPaie[];
  communications_etablissement: MessageCommunication[];
  cahiers_textes_etablissement: EntreeCahierTextes[];
  soutenances_etablissement: SoutenanceMemoire[];
  livres_bibliotheque_etablissement: LivreBibliotheque[];
  emprunts_bibliotheque_etablissement: EmpruntBibliotheque[];
  infirmerie_etablissement: VisiteInfirmerie[];
  discipline_etablissement: IncidentDiscipline[];
  abonnements_etablissement: AbonnementService[];
  inventaire_etablissement: ArticleInventaire[];
  prets_materiels_etablissement: PretMateriel[];
  anciens_etablissement: FicheAncienEtudiant[];
  ressources_lms_etablissement: RessourcePedagogiqueLms[];
  devoirs_lms_etablissement: DevoirLms[];
  remises_devoirs_etablissement: RemiseDevoirLms[];
  utilisateurs_etablissement: CompteUtilisateur[];
  invitations_etablissement: InvitationUtilisateur[];
  invitations_accessibles: InvitationUtilisateur[];
  jeton_invitation_actif: string | null;
  ouvrir_activation_invitation: (jeton: string | null) => void;
  actualites_etablissement: ArticleActualite[];
  consentements_rgpd_etablissement: ConsentementRgpd[];
  demandes_rgpd_etablissement: DemandeRgpd[];
  fils_discussion_etablissement: FilDiscussionDirecte[];
  badges_etablissement: AttributionBadge[];
  journaux_import_etablissement: LotImportation[];
  demandes_conge_etablissement: DemandeConge[];
  tous_les_apprenants: Apprenant[];
  tous_les_paiements: PaiementEnregistre[];
  tous_les_documents: DocumentOfficielEmis[];
  journaux_audit: EntreeJournalAudit[];
  file_hors_ligne: ElementSynchroHorsLigne[];

  // Navigation & Interface
  changer_etablissement: (id_etablissement: string) => void;
  mettre_a_jour_etablissement: (
    id_etablissement: string,
    modifications: Partial<ConfigurationEtablissement>
  ) => boolean;
  confirmer_paiement_saas: (parametres: {
    id_etablissement: string;
    offre_saas: ConfigurationEtablissement['offre_saas'];
    moyen_paiement_saas: IdentifiantMoyenPaiementSaas;
    reference_paiement_saas: string;
    simuler_confirmation?: boolean;
    idempotency_key?: string;
  }) => Promise<ConfigurationEtablissement | null>;
  basculer_statut_etablissement: (id_etablissement: string, motif?: string) => void;
  creer_etablissement_complet: (
    etablissement: ConfigurationEtablissement,
    nouvelles_unites: UniteAcademique[],
    nouveaux_elements: ElementPedagogique[],
    compte_fondateur?: SaisieFondateurEtablissement,
    options?: {
      simuler_confirmation?: boolean;
      rattacher_compte_existant?: boolean;
      idempotency_key?: string;
      sur_etablissement_cree?: (etablissement: ConfigurationEtablissement) => void;
    }
  ) => Promise<boolean>;
  supprimer_etablissement: (
    id_etablissement: string,
    motif?: string,
    confirmation_nom?: string
  ) => Promise<boolean> | boolean;
  restaurer_etablissement: (id_etablissement: string, motif: string) => Promise<boolean>;
  connecter_utilisateur: (id_utilisateur: string, id_etablissement_prefere?: string) => void;
  connecter_avec_google: (
    id_token_google: string,
    options?: {
      rester_dans_assistant_creation?: boolean;
      flow?: 'login' | 'register' | 'invite';
      invitation_code?: string;
    }
  ) => Promise<{
    ok: boolean;
    besoin_etablissement?: boolean;
    necessite_2fa?: boolean;
    erreur?: string;
  }>;
  authentifier_par_identifiants: (
    identifiant: string,
    mot_de_passe: string
  ) => Promise<{ ok: boolean; necessite_2fa?: boolean; erreur?: string }>;
  defi_2fa_en_attente: {
    jeton_2fa_temporaire: string;
    utilisateur_masque: string;
    rester_dans_assistant_creation?: boolean;
  } | null;
  soumettre_code_2fa: (code: string) => Promise<{ ok: boolean; erreur?: string }>;
  annuler_defi_2fa: () => void;
  verification_publique_ouverte: boolean;
  empreinte_verification_publique: string;
  ouvrir_verification_publique: (empreinte?: string) => void;
  fermer_verification_publique: () => void;
  session_support_active: SessionSupportExceptionnel | null;
  activer_session_support_locale: (
    session: SessionSupportExceptionnel,
    etab?: ConfigurationEtablissement
  ) => void;
  quitter_session_support: () => void;
  synchroniser_utilisateur_courant: (utilisateur: CompteUtilisateur) => void;
  demander_reinitialisation_mot_de_passe: (identifiant: string) => Promise<{
    ok: boolean;
    erreur?: string;
    cible_masquee?: string;
    otp_demo?: string;
  }>;
  confirmer_reinitialisation_mot_de_passe: (
    identifiant: string,
    code_otp: string,
    nouveau_mot_de_passe: string
  ) => Promise<{ ok: boolean; erreur?: string }>;
  deconnecter: () => void;
  simuler_role_etablissement: (
    id_role: IdentifiantRole,
    options?: { rester_sur_vue?: boolean }
  ) => void;
  definir_route_active: (route: IdentifiantRoute) => void;
  definir_section_plateforme_active: (section: SectionPlateforme) => void;
  ouvrir_console_plateforme: (section?: SectionPlateforme) => void;
  ouvrir_dossier_apprenant: (id_apprenant: string) => void;
  fermer_dossier_apprenant: () => void;
  definir_devise_active: (devise: CodeDevise) => void;
  basculer_theme: () => void;
  definir_barre_laterale_reduite: (reduite: boolean) => void;
  definir_ecran_connexion_ouvert: (ouvert: boolean) => void;
  definir_palette_commandes_ouverte: (ouverte: boolean) => void;
  definir_modale_nouvel_etablissement_ouverte: (
    ouverte: boolean,
    offre?: ConfigurationEtablissement['offre_saas']
  ) => void;
  definir_modale_don_ouverte: (ouverte: boolean) => void;
  definir_modale_aide_ouverte: (ouverte: boolean) => void;
  definir_offre_saas_creation_selectionnee: (
    offre: ConfigurationEtablissement['offre_saas']
  ) => void;
  definir_hors_ligne_simule: (hors_ligne: boolean) => void;

  // Contrôle d'accès par rôle (RBAC)
  obtenir_permissions_role: (
    id_etablissement: string,
    id_role: IdentifiantRole
  ) => IdentifiantPermission[];
  basculer_permission_role: (
    id_etablissement: string,
    id_role: IdentifiantRole,
    id_permission: IdentifiantPermission
  ) => void;
  a_permission: (id_permission: IdentifiantPermission) => boolean;

  // Actions métier
  ajouter_unite_academique: (
    unite: Omit<UniteAcademique, 'id' | 'id_etablissement'>
  ) => UniteAcademique | null;
  modifier_unite_academique: (
    id_unite: string,
    modifications: Partial<UniteAcademique>
  ) => void;
  supprimer_unite_academique: (id_unite: string) => boolean;
  dupliquer_unite_academique: (id_unite: string) => UniteAcademique | null;
  deployer_pack_cycle: (
    titre_pack: string,
    unites_pack: (Omit<UniteAcademique, 'id' | 'id_etablissement'> & {
      elements_initiaux?: Omit<ElementPedagogique, 'id' | 'id_etablissement' | 'id_unite'>[];
    })[]
  ) => number;
  ajouter_element_pedagogique: (
    element: Omit<ElementPedagogique, 'id' | 'id_etablissement'>
  ) => ElementPedagogique | null;
  modifier_element_pedagogique: (
    id_element: string,
    modifications: Partial<ElementPedagogique>
  ) => void;
  supprimer_element_pedagogique: (id_element: string) => boolean;
  ajouter_personnel_enseignant: (
    enseignant: Omit<PersonnelEnseignant, 'id' | 'id_etablissement'>
  ) => PersonnelEnseignant | null;
  modifier_personnel_enseignant: (
    id_enseignant: string,
    modifications: Partial<PersonnelEnseignant>
  ) => void;
  supprimer_personnel_enseignant: (id_enseignant: string) => boolean;
  affecter_enseignant_pedagogie: (
    id_enseignant: string,
    ids_unites: string[],
    ids_elements: string[]
  ) => void;
  inscrire_apprenant: (
    apprenant: Apprenant,
    paiement_initial?: Omit<PaiementEnregistre, 'id' | 'id_etablissement'>,
    options_inscription?: {
      type_inscription?: InscriptionApprenant['type_inscription'];
      annee_academique?: string;
      libelle_periode?: string;
      montant_brut_htg?: number;
      pieces_fournies?: string[];
      option_cantine?: boolean;
      option_transport?: boolean;
      observations?: string;
    }
  ) => Promise<boolean>;
  reinscrire_apprenant: (saisie: {
    id_apprenant: string;
    id_unite: string;
    libelle_niveau: string;
    annee_academique: string;
    libelle_periode: string;
    pourcentage_bourse: number;
    montant_brut_htg: number;
    montant_net_htg: number;
    pieces_fournies: string[];
    observations?: string;
    paiement_initial?: Omit<PaiementEnregistre, 'id' | 'id_etablissement'>;
  }) => Promise<InscriptionApprenant | null>;
  modifier_inscription: (
    id_inscription: string,
    modifications_inscription: Partial<InscriptionApprenant>,
    modifications_apprenant?: Partial<Apprenant>
  ) => boolean;
  annuler_inscription: (id_inscription: string, motif: string) => boolean;
  archiver_inscription: (id_inscription: string, motif?: string) => boolean;
  supprimer_inscription: (id_inscription: string) => boolean;
  inscrire_apprenants_lot: (apprenants: Apprenant[]) => void;
  mettre_a_jour_apprenant: (id_apprenant: string, modifications: Partial<Apprenant>) => void;
  encaisser_paiement: (
    id_apprenant: string,
    montant_htg: number,
    mode_paiement: PaiementEnregistre['mode_paiement'],
    libelle: string,
    code_reference?: string,
    libelle_compte_bancaire?: string
  ) => Promise<PaiementEnregistre | null>;
  declarer_paiement_portail: (
    id_apprenant: string,
    montant_htg: number,
    mode_paiement: PaiementEnregistre['mode_paiement'],
    code_reference: string
  ) => boolean;
  annuler_paiement: (id_paiement: string, motif: string) => void;
  enregistrer_note: (entree: Omit<NoteEvaluation, 'id' | 'id_etablissement'>) => void;
  modifier_note: (id_note: string, modifications: Partial<NoteEvaluation>) => boolean;
  supprimer_note: (id_note: string) => boolean;
  basculer_verrouillage_notes_element: (
    id_element: string,
    libelle_periode: string,
    verrouillee: boolean
  ) => void;
  enregistrer_presences_lot: (
    entrees: Omit<PresenceEnregistree, 'id' | 'id_etablissement'>[]
  ) => void;
  synchroniser_file_hors_ligne: () => void;
  ajouter_creneau_emploi_du_temps: (
    creneau: Omit<CreneauEmploiDuTemps, 'id' | 'id_etablissement'>
  ) => void;
  modifier_creneau_emploi_du_temps: (
    id_creneau: string,
    modifications: Partial<CreneauEmploiDuTemps>
  ) => void;
  supprimer_creneau_emploi_du_temps: (id_creneau: string) => void;
  ajouter_evenement_calendrier: (
    evenement: Omit<EvenementCalendrierAcademique, 'id' | 'id_etablissement'>
  ) => EvenementCalendrierAcademique | null;
  modifier_evenement_calendrier: (
    id_evenement: string,
    modifications: Partial<EvenementCalendrierAcademique>
  ) => void;
  supprimer_evenement_calendrier: (id_evenement: string) => void;
  ajouter_entree_cahier_textes: (
    entree: Omit<EntreeCahierTextes, 'id' | 'id_etablissement'>
  ) => void;
  modifier_entree_cahier_textes: (
    id_entree: string,
    modifications: Partial<EntreeCahierTextes>
  ) => void;
  supprimer_entree_cahier_textes: (id_entree: string) => void;
  attribuer_stage: (id_apprenant: string, nom_entreprise: string) => void;
  ajouter_partenaire_stage: (
    partenaire: Omit<PartenaireStage, 'id' | 'id_etablissement'>
  ) => PartenaireStage | null;
  modifier_partenaire_stage: (
    id_partenaire: string,
    modifications: Partial<PartenaireStage>
  ) => void;
  supprimer_partenaire_stage: (id_partenaire: string) => void;
  ajouter_soutenance: (soutenance: Omit<SoutenanceMemoire, 'id' | 'id_etablissement'>) => void;
  mettre_a_jour_soutenance: (
    id_soutenance: string,
    modifications: Partial<SoutenanceMemoire>
  ) => void;
  supprimer_soutenance: (id_soutenance: string) => void;
  enregistrer_depense: (depense: Omit<DepenseEnregistree, 'id' | 'id_etablissement'>) => void;
  modifier_depense: (id_depense: string, modifications: Partial<DepenseEnregistree>) => void;
  supprimer_depense: (id_depense: string) => void;
  creer_bulletin_paie: (saisie: {
    id_personnel: string;
    nom_personnel: string;
    libelle_role: string;
    libelle_mois: string;
    heures_travaillees: number;
    salaire_base_htg: number;
    primes_htg: number;
    motif_primes?: string;
    retenues_htg: number;
    motif_retenues?: string;
    statut?: 'PAYE' | 'EN_ATTENTE';
    mode_paiement?: string;
    observations?: string;
  }) => BulletinPaie | null;
  modifier_bulletin_paie: (
    id_paie: string,
    saisie: {
      id_personnel?: string;
      nom_personnel?: string;
      libelle_role?: string;
      libelle_mois?: string;
      heures_travaillees?: number;
      salaire_base_htg: number;
      primes_htg: number;
      motif_primes?: string;
      retenues_htg: number;
      motif_retenues?: string;
      statut?: 'PAYE' | 'EN_ATTENTE';
      mode_paiement?: string;
      observations?: string;
    }
  ) => boolean;
  supprimer_bulletin_paie: (id_paie: string) => void;
  marquer_paie_payee: (id_paie: string) => void;
  creer_demande_conge: (
    demande: Omit<DemandeConge, 'id' | 'id_etablissement' | 'statut' | 'demande_le'>
  ) => void;
  modifier_demande_conge: (id_conge: string, modifications: Partial<DemandeConge>) => void;
  supprimer_demande_conge: (id_conge: string) => void;
  mettre_a_jour_statut_conge: (id_conge: string, statut: 'APPROUVE' | 'REFUSE') => void;
  emettre_document_officiel: (
    id_apprenant: string,
    type_document: string
  ) => Promise<DocumentOfficielEmis | null>;
  envoyer_communication: (
    message: Omit<MessageCommunication, 'id' | 'id_etablissement' | 'envoye_le' | 'envoye_par'>
  ) => void;
  ajouter_livre_bibliotheque: (
    livre: Omit<LivreBibliotheque, 'id' | 'id_etablissement'>
  ) => LivreBibliotheque | null;
  mettre_a_jour_livre_bibliotheque: (
    id_livre: string,
    modifications: Partial<LivreBibliotheque>
  ) => void;
  supprimer_livre_bibliotheque: (id_livre: string) => boolean;
  emprunter_livre: (
    id_livre: string,
    id_apprenant: string,
    retour_prevu_le?: string,
    remarque?: string
  ) => void;
  retourner_livre: (
    id_emprunt: string,
    etat_retour?: EmpruntBibliotheque['etat_retour'],
    remarque?: string
  ) => void;
  prolonger_emprunt_livre: (id_emprunt: string, jours?: number) => void;
  ajouter_article_inventaire: (
    article: Omit<ArticleInventaire, 'id' | 'id_etablissement'>
  ) => ArticleInventaire | null;
  mettre_a_jour_article_inventaire: (
    id_article: string,
    modifications: Partial<ArticleInventaire>
  ) => void;
  supprimer_article_inventaire: (id_article: string) => boolean;
  preter_materiel: (
    pret: Omit<PretMateriel, 'id' | 'id_etablissement' | 'retourne_le' | 'etat_retour'>
  ) => Promise<boolean>;
  retourner_materiel: (
    id_pret: string,
    etat_retour?: EtatMateriel,
    remarque?: string
  ) => void;
  ajouter_visite_infirmerie: (
    visite: Omit<VisiteInfirmerie, 'id' | 'id_etablissement'>
  ) => void;
  supprimer_visite_infirmerie: (id_visite: string) => void;
  ajouter_incident_discipline: (
    incident: Omit<IncidentDiscipline, 'id' | 'id_etablissement'>
  ) => void;
  supprimer_incident_discipline: (id_incident: string) => void;
  ajouter_ancien_etudiant: (
    ancien: Omit<FicheAncienEtudiant, 'id' | 'id_etablissement'>
  ) => FicheAncienEtudiant | null;
  modifier_ancien_etudiant: (
    id_ancien: string,
    modifications: Partial<FicheAncienEtudiant>
  ) => void;
  supprimer_ancien_etudiant: (id_ancien: string) => void;
  supprimer_abonnement_service: (id_abonnement: string) => void;
  basculer_abonnement_service: (
    id_apprenant: string,
    type_service: AbonnementService['type_service'],
    tarif: number,
    formule: string
  ) => void;
  ajouter_ressource_lms: (
    ressource: Omit<RessourcePedagogiqueLms, 'id' | 'id_etablissement' | 'publie_le'>
  ) => void;
  ajouter_devoir_lms: (saisie: {
    id_unite: string;
    id_element: string;
    titre: string;
    date_limite: string;
    points_max: number;
    total_attendu?: number;
    type_devoir?: TypeDevoirLms;
    theme_ou_chapitre?: string;
    consignes?: string;
    statut?: DevoirLms['statut'];
    pieces_jointes?: PieceJointeDevoirLms[];
    criteres_grille?: CritereGrilleDevoir[];
  }) => void;
  basculer_statut_devoir_lms: (id_devoir: string, statut: DevoirLms['statut']) => void;
  deposer_travail_devoir_lms: (saisie: {
    id_devoir: string;
    id_apprenant: string;
    lien_ou_fichier?: string;
    nom_fichier?: string;
    id_fichier_local?: string;
    taille_octets?: number;
    type_mime?: string;
    pieces_remises?: PieceJointeDevoirLms[];
    commentaire_apprenant?: string;
  }) => void;
  annuler_remise_devoir_lms: (id_devoir: string, id_apprenant: string) => void;
  evaluer_remise_devoir_lms: (saisie: {
    id_devoir: string;
    id_apprenant: string;
    note_attribuee: number;
    points_par_critere?: Record<string, number>;
    commentaire_enseignant?: string;
    statut?: 'EVALUE' | 'A_REVOIR';
    synchroniser_bulletin?: boolean;
  }) => void;
  ajouter_commentaire_devoir_lms: (id_devoir: string, message: string) => void;
  promouvoir_annee_academique: (nouveau_libelle_annee: string) => number;
  reinitialiser_donnees_demo: () => void;

  // Modules complémentaires
  ajouter_article_actualite: (
    article: Omit<ArticleActualite, 'id' | 'id_etablissement' | 'publie_le' | 'nom_auteur'>
  ) => void;
  modifier_article_actualite: (
    id_article: string,
    modifications: Partial<ArticleActualite>
  ) => void;
  basculer_epingle_actualite: (id_article: string) => void;
  supprimer_article_actualite: (id_article: string) => void;
  mettre_a_jour_consentement_rgpd: (
    id_apprenant: string,
    modifications: Partial<
      Pick<
        ConsentementRgpd,
        'droit_image' | 'traitement_donnees' | 'accord_parental' | 'consentement_sms_whatsapp'
      >
    >
  ) => void;
  creer_demande_rgpd: (
    demande: Omit<DemandeRgpd, 'id' | 'id_etablissement' | 'statut' | 'demandee_le'>
  ) => void;
  traiter_demande_rgpd: (id_demande: string) => void;
  anonymiser_apprenant_rgpd: (id_apprenant: string) => void;
  creer_utilisateur_etablissement: (saisie: {
    nom_complet: string;
    courriel: string;
    telephone: string;
    id_role: IdentifiantRole;
    fonction_locale: string;
    mot_de_passe_demo: string;
    double_facteur_actif: boolean;
    doit_changer_mot_de_passe?: boolean;
  }) => void;
  modifier_utilisateur_etablissement: (
    id_utilisateur: string,
    modifications: {
      nom_complet?: string;
      courriel?: string;
      telephone?: string;
      fonction_locale?: string;
    }
  ) => void;
  supprimer_utilisateur_etablissement: (id_utilisateur: string) => boolean;
  mettre_a_jour_role_utilisateur: (id_utilisateur: string, id_role: IdentifiantRole) => void;
  basculer_actif_utilisateur: (id_utilisateur: string) => void;
  basculer_2fa_utilisateur: (id_utilisateur: string) => void;
  reinitialiser_mot_de_passe_utilisateur: (
    id_utilisateur: string,
    nouveau_mot_de_passe: string,
    options?: { doit_changer_mot_de_passe?: boolean }
  ) => Promise<boolean>;
  deverrouiller_compte_utilisateur: (id_utilisateur: string) => void;
  creer_invitation_individuelle: (saisie: {
    id_etablissement?: string;
    nom_complet: string;
    courriel: string;
    telephone?: string;
    id_role: IdentifiantRole;
    fonction_locale: string;
    double_facteur_actif?: boolean;
  }) => Promise<{ ok: boolean; invitation?: InvitationUtilisateur; erreur?: string }>;
  creer_invitations_groupe: (saisie: {
    id_etablissement?: string;
    origine: Extract<OrigineInvitation, 'GROUPE_TEXTE' | 'GROUPE_EXCEL'>;
    double_facteur_actif?: boolean;
    lignes: {
      nom_complet: string;
      courriel: string;
      telephone?: string;
      id_role: IdentifiantRole;
      fonction_locale: string;
    }[];
  }) => Promise<{
    ok: boolean;
    creees: number;
    ignorees: number;
    invitations: InvitationUtilisateur[];
    erreur?: string;
  }>;
  renvoyer_invitation: (id_invitation: string) => Promise<InvitationUtilisateur | null>;
  revoquer_invitation: (id_invitation: string) => Promise<boolean>;
  supprimer_invitation: (id_invitation: string) => void;
  resoudre_invitation_par_jeton: (jeton: string) => {
    trouve: boolean;
    statut_effectif?: StatutInvitation;
    invitation?: InvitationUtilisateur;
    etablissement?: ConfigurationEtablissement;
    utilisateur_existant?: boolean;
  };
  activer_invitation_avec_mot_de_passe: (
    jeton: string,
    mot_de_passe: string,
    mot_de_passe_actuel?: string
  ) => Promise<{ ok: boolean; erreur?: string }>;
  importer_donnees_lot: (saisie: {
    cible: LotImportation['cible'];
    nom_fichier: string;
    apprenants?: Apprenant[];
    notes?: Omit<NoteEvaluation, 'id' | 'id_etablissement'>[];
    paiements?: {
      id_apprenant: string;
      montant_htg: number;
      mode_paiement: PaiementEnregistre['mode_paiement'];
      libelle: string;
    }[];
    unites?: UniteAcademique[];
  }) => void;
  attribuer_badge_apprenant: (
    attribution: Omit<AttributionBadge, 'id' | 'id_etablissement' | 'attribue_le' | 'attribue_par'>
  ) => void;
  journaliser_scan_badge: (
    id_apprenant: string,
    resultat: 'AUTORISE' | 'ALERTE_SOLDE' | 'SUSPENDU'
  ) => void;
  creer_fil_discussion: (saisie: {
    sujet: string;
    nom_interlocuteur: string;
    role_interlocuteur: string;
    categorie: FilDiscussionDirecte['categorie'];
    message_initial: string;
  }) => Promise<string>;
  envoyer_message_direct: (id_fil: string, contenu: string) => void;
  marquer_fil_lu: (id_fil: string) => void;
  mettre_a_jour_profil_utilisateur: (
    modifications: Partial<
      Pick<
        CompteUtilisateur,
        | 'nom_complet'
        | 'courriel'
        | 'nom_utilisateur'
        | 'telephone'
        | 'url_avatar'
        | 'initiales_avatar'
        | 'biographie'
        | 'poste'
        | 'departement'
        | 'ville'
        | 'pays'
        | 'url_linkedin'
        | 'langue_preferee'
        | 'preferences_notifications'
        | 'double_facteur_actif'
      >
    >
  ) => void;
  modifier_mon_mot_de_passe: (
    mot_de_passe_actuel: string,
    nouveau_mot_de_passe: string
  ) => Promise<boolean>;
  finaliser_changement_mot_de_passe_obligatoire: (nouveau_mot_de_passe: string) => Promise<{
    ok: boolean;
    erreur?: string;
  }>;
  mettre_a_jour_configuration_plateforme: (
    modifications: Partial<ConfigurationPlateforme>
  ) => Promise<boolean>;
  actualiser_donnees_plateforme: () => Promise<boolean>;
  rafraichir_donnees_etablissement_courant: (
    id_etab: string,
    role_cible?: IdentifiantRole,
    utilisateur_cible?: CompteUtilisateur
  ) => Promise<void>;
  reinitialiser_configuration_plateforme: () => void;
  modifier_utilisateur_plateforme: (
    id_utilisateur: string,
    modifications: {
      nom_complet?: string;
      telephone?: string;
      poste?: string;
      langue_preferee?: CompteUtilisateur['langue_preferee'];
      double_facteur_actif?: boolean;
    }
  ) => Promise<CompteUtilisateur | null>;
  basculer_actif_utilisateur_plateforme: (id_utilisateur: string) => Promise<CompteUtilisateur | null>;
  basculer_2fa_utilisateur_plateforme: (id_utilisateur: string) => Promise<CompteUtilisateur | null>;
  reinitialiser_mot_de_passe_plateforme: (
    id_utilisateur: string,
    nouveau_mot_de_passe: string,
    options?: { doit_changer_mot_de_passe?: boolean }
  ) => Promise<boolean>;
  deverrouiller_utilisateur_plateforme: (id_utilisateur: string) => Promise<CompteUtilisateur | null>;

  // Notifications, Toasts & Audit
  ajouter_toast: (toast: Omit<MessageToast, 'id'>) => void;
  fermer_toast: (id: string) => void;
  marquer_toutes_notifications_lues: () => void;
  ajouter_entree_audit: (entree: Omit<EntreeJournalAudit, 'id' | 'horodatage'>) => void;
}

const ContexteErp = createContext<ValeurContexteErp | null>(null);

export const FournisseurErp: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [etat, definir_etat] = useState<EtatPersiste>(charger_etat_initial);
  const session_initiale = useMemo(() => charger_session_initiale(), []);
  const [mode_affichage, definir_mode_affichage] = useState<'accueil' | 'espace_travail'>(
    session_initiale.mode_affichage
  );
  const [est_authentifie, definir_est_authentifie] = useState<boolean>(
    Boolean(session_initiale.est_authentifie)
  );
  const [chargement_session_backend, definir_chargement_session_backend] = useState<boolean>(
    Boolean(session_initiale.session_backend_en_attente)
  );
  const ref_est_authentifie = React.useRef(est_authentifie);
  ref_est_authentifie.current = est_authentifie;
  const [id_etablissement_actif, definir_id_etablissement_actif] = useState<string>(
    session_initiale.id_etablissement_actif
  );
  const [id_utilisateur_actif, definir_id_utilisateur_actif] = useState<string>(
    session_initiale.id_utilisateur_actif
  );
  const [surcharge_role, definir_surcharge_role] = useState<IdentifiantRole | null>(
    session_initiale.surcharge_role ?? null
  );
  const [devise_active, definir_devise_active] = useState<CodeDevise>(() => {
    if (session_initiale.devise_active) return session_initiale.devise_active;
    const etab = charger_etat_initial().etablissements.find(
      (element) => element.id === session_initiale.id_etablissement_actif
    );
    return etab?.devise_defaut ?? 'USD';
  });
  const [langue_active, definir_langue_active_interne] = useState<LangueSupportee>(() => {
    const initiale = session_initiale.langue_active ?? detecter_langue_navigateur();
    definir_langue_globale(initiale);
    return initiale;
  });
  const definir_langue_active = useCallback((langue: LangueSupportee) => {
    definir_langue_globale(langue);
    definir_langue_active_interne(langue);
    const libelle_langue = CONVERSION_CODE_VERS_LIBELLE_LANGUE[langue];
    definir_etat((precedent) => ({
      ...precedent,
      utilisateurs: precedent.utilisateurs.map((u) =>
        u.id === id_utilisateur_actif ? { ...u, langue_preferee: libelle_langue } : u
      ),
    }));
    if (EST_MODE_BACKEND && ref_est_authentifie.current) {
      void requete_api('/api/auth/me/', {
        methode: 'PATCH',
        corps: { langue_preferee: libelle_langue },
      }).catch(() => {
        // Synchronisation silencieuse de la préférence linguistique
      });
    }
  }, [id_utilisateur_actif]);
  useEffect(() => {
    definir_langue_globale(langue_active);
  }, [langue_active]);
  const t = useCallback(
    (texte_fr: string, parametres?: Record<string, string | number>) =>
      traduire_ui(texte_fr, langue_active, parametres),
    [langue_active]
  );
  const [theme, definir_theme] = useState<'clair' | 'sombre'>(
    session_initiale.theme ?? 'clair'
  );
  const [barre_laterale_reduite, definir_barre_laterale_reduite] = useState<boolean>(
    Boolean(session_initiale.barre_laterale_reduite)
  );
  const [route_active, definir_route_active_interne] = useState<IdentifiantRoute>(
    session_initiale.route_active
  );
  const [section_plateforme_active, definir_section_plateforme_active_interne] =
    useState<SectionPlateforme>(() => lire_contexte_url_initial().section_plateforme_url ?? 'apercu');
  const [resume_plateforme_nav, definir_resume_plateforme_nav] = useState<ResumePlateformeNav>({
    paiements_en_attente: 0,
    tickets_ouverts: 0,
    sante_statut: 'inconnu',
  });
  const [id_apprenant_selectionne, definir_id_apprenant_selectionne] = useState<string | null>(
    session_initiale.id_apprenant_selectionne ?? null
  );
  const [ecran_connexion_ouvert, definir_ecran_connexion_ouvert] = useState<boolean>(false);
  const [palette_commandes_ouverte, definir_palette_commandes_ouverte] = useState<boolean>(false);
  const [
    modale_nouvel_etablissement_ouverte,
    definir_modale_nouvel_etablissement_ouverte_interne,
  ] = useState<boolean>(false);
  const [modale_don_ouverte, definir_modale_don_ouverte] = useState<boolean>(false);
  const [modale_aide_ouverte, definir_modale_aide_ouverte] = useState<boolean>(false);
  const [offre_saas_creation_selectionnee, definir_offre_saas_creation_selectionnee] =
    useState<ConfigurationEtablissement['offre_saas']>('Gratuit');
  const definir_modale_nouvel_etablissement_ouverte = useCallback(
    (ouverte: boolean, offre?: ConfigurationEtablissement['offre_saas']) => {
      if (ouverte) {
        definir_offre_saas_creation_selectionnee(offre ?? 'Gratuit');
      }
      definir_modale_nouvel_etablissement_ouverte_interne(ouverte);
    },
    []
  );
  const [hors_ligne_simule, definir_hors_ligne_simule] = useState<boolean>(false);
  const [navigateur_en_ligne, definir_navigateur_en_ligne] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [notifications_toast, definir_notifications_toast] = useState<MessageToast[]>([]);
  const [notifications, definir_notifications] = useState<NotificationSysteme[]>(() =>
    EST_MODE_BACKEND ? [] : NOTIFICATIONS_INITIALES
  );
  const [jeton_invitation_actif, definir_jeton_invitation_actif] = useState<string | null>(() =>
    lire_jeton_invitation_url()
  );
  const [verification_publique_ouverte, definir_verification_publique_ouverte] = useState<boolean>(
    () => lire_contexte_url_initial().verification_url
  );
  const [empreinte_verification_publique, definir_empreinte_verification_publique] = useState<string>(
    () => lire_contexte_url_initial().empreinte_url
  );
  const [defi_2fa_en_attente, definir_defi_2fa_en_attente] = useState<{
    jeton_2fa_temporaire: string;
    utilisateur_masque: string;
    rester_dans_assistant_creation?: boolean;
  } | null>(null);
  const [session_support_active, definir_session_support_active] =
    useState<SessionSupportExceptionnel | null>(null);

  const ouvrir_verification_publique = useCallback((empreinte = '') => {
    definir_empreinte_verification_publique(empreinte.trim());
    definir_verification_publique_ouverte(true);
  }, []);

  const fermer_verification_publique = useCallback(() => {
    definir_verification_publique_ouverte(false);
    definir_empreinte_verification_publique('');
  }, []);

  const ouvrir_activation_invitation = useCallback((jeton: string | null) => {
    const propre = jeton ? jeton.trim() : null;
    definir_jeton_invitation_actif(propre);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (propre) {
        url.searchParams.set(PARAMETRE_URL_INVITATION, propre);
      } else {
        url.searchParams.delete(PARAMETRE_URL_INVITATION);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sur_popstate = () => {
      definir_jeton_invitation_actif(lire_jeton_invitation_url());
    };
    window.addEventListener('popstate', sur_popstate);
    return () => window.removeEventListener('popstate', sur_popstate);
  }, []);

  const [jetons_reinitialisation, definir_jetons_reinitialisation] = useState<
    Record<string, { code: string; expire_le: number }>
  >({});

  // Persistance automatique dans localStorage (mode aperçu autonome uniquement)
  useEffect(() => {
    if (EST_MODE_BACKEND) return;
    try {
      localStorage.setItem(CLE_STOCKAGE_ETAT, JSON.stringify(etat));
    } catch {
      // Ignorer si le quota navigateur est dépassé
    }
  }, [etat]);

  const ref_navigation_popstate = React.useRef(false);
  const ref_dernier_chemin_url = React.useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sur_navigation_historique = () => {
      const ctx = lire_contexte_url_initial();
      ref_navigation_popstate.current = true;
      if (ctx.route_url) {
        definir_route_active_interne(ctx.route_url);
        if (ctx.route_url === 'plateforme' && ctx.section_plateforme_url) {
          definir_section_plateforme_active_interne(ctx.section_plateforme_url);
        }
        definir_id_apprenant_selectionne(ctx.id_apprenant_url ?? null);
        if (ctx.id_etab_url) definir_id_etablissement_actif(ctx.id_etab_url);
        if (ref_est_authentifie.current) {
          definir_mode_affichage('espace_travail');
        }
      } else {
        definir_mode_affichage('accueil');
      }
    };
    window.addEventListener('popstate', sur_navigation_historique);
    return () => window.removeEventListener('popstate', sur_navigation_historique);
  }, []);

  useEffect(() => {
    try {
      const session: SessionPersistee = {
        mode_affichage,
        est_authentifie,
        id_utilisateur_actif,
        id_etablissement_actif,
        route_active,
        langue_active,
        devise_active,
        surcharge_role,
        theme,
        barre_laterale_reduite,
        id_apprenant_selectionne,
      };
      localStorage.setItem(CLE_STOCKAGE_SESSION, JSON.stringify(session));
    } catch {
      // Ignorer les erreurs de stockage
    }
  }, [
    mode_affichage,
    est_authentifie,
    id_utilisateur_actif,
    id_etablissement_actif,
    route_active,
    langue_active,
    devise_active,
    surcharge_role,
    theme,
    barre_laterale_reduite,
    id_apprenant_selectionne,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (chargement_session_backend) return;
    const url = new URL(window.location.href);
    const chemin_actuel = url.pathname;
    const requete_actuelle = url.search;

    if (verification_publique_ouverte) {
      url.pathname = '/verifier';
      if (empreinte_verification_publique.trim()) {
        url.searchParams.set('empreinte', empreinte_verification_publique.trim());
      } else {
        url.searchParams.delete('empreinte');
      }
      url.searchParams.delete('verifier');
    } else if (mode_affichage === 'accueil' || !est_authentifie) {
      url.pathname = '/';
      url.searchParams.delete('etab');
      url.searchParams.delete('apprenant');
      url.searchParams.delete('onglet');
      url.searchParams.delete('source');
      url.searchParams.delete('lang');
      url.searchParams.delete('empreinte');
      url.searchParams.delete('verifier');
    } else {
      url.pathname =
        route_active === 'plateforme' && section_plateforme_active !== 'apercu'
          ? `/plateforme/${section_plateforme_active}`
          : `/${route_active}`;
      if (id_etablissement_actif && id_etablissement_actif !== '__aucun__') {
        url.searchParams.set('etab', id_etablissement_actif);
      } else {
        url.searchParams.delete('etab');
      }
      if (route_active === 'apprenants' && id_apprenant_selectionne) {
        url.searchParams.set('apprenant', id_apprenant_selectionne);
      } else {
        url.searchParams.delete('apprenant');
      }
      url.searchParams.delete('onglet');
      url.searchParams.delete('source');
      url.searchParams.delete('lang');
    }

    const meme_chemin = chemin_actuel === url.pathname;
    const meme_requete = requete_actuelle === url.search;
    if (!meme_chemin || !meme_requete) {
      if (ref_navigation_popstate.current || ref_dernier_chemin_url.current === null || meme_chemin) {
        window.history.replaceState({}, '', url.toString());
      } else {
        window.history.pushState({}, '', url.toString());
      }
    }
    ref_navigation_popstate.current = false;
    ref_dernier_chemin_url.current = url.pathname;
  }, [
    chargement_session_backend,
    verification_publique_ouverte,
    empreinte_verification_publique,
    mode_affichage,
    est_authentifie,
    route_active,
    section_plateforme_active,
    id_etablissement_actif,
    id_apprenant_selectionne,
  ]);

  useEffect(() => {
    const sur_en_ligne = () => definir_navigateur_en_ligne(true);
    const sur_hors_ligne = () => definir_navigateur_en_ligne(false);
    window.addEventListener('online', sur_en_ligne);
    window.addEventListener('offline', sur_hors_ligne);
    return () => {
      window.removeEventListener('online', sur_en_ligne);
      window.removeEventListener('offline', sur_hors_ligne);
    };
  }, []);

  useEffect(() => {
    // La classe CSS « dark » est imposée par Tailwind CSS pour activer la variante dark:*
    const racine = document.documentElement;
    if (theme === 'sombre') racine.classList.add('dark');
    else racine.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const sur_touche_clavier = (evenement: KeyboardEvent) => {
      if ((evenement.metaKey || evenement.ctrlKey) && evenement.key.toLowerCase() === 'k') {
        evenement.preventDefault();
        definir_palette_commandes_ouverte((precedent) => !precedent);
      }
    };
    window.addEventListener('keydown', sur_touche_clavier);
    return () => window.removeEventListener('keydown', sur_touche_clavier);
  }, []);

  useEffect(() => {
    let url_blob_manifeste: string | null = null;
    const nom_site = etat.configuration_plateforme.nom_plateforme.trim() || 'Klasik ERP';
    const accroche_site =
      etat.configuration_plateforme.accroche_courte.trim() ||
      'Gestion éducative multi-établissements';
    const url_logo = etat.configuration_plateforme.url_logo?.trim() || '';
    const couleurs_theme: Record<ConfigurationPlateforme['couleur_marque'], string> = {
      slate: '#0f172a',
      indigo: '#4f46e5',
      blue: '#1d4ed8',
      emerald: '#059669',
      amber: '#d97706',
      violet: '#7c3aed',
    };
    const couleur_theme =
      couleurs_theme[etat.configuration_plateforme.couleur_marque] ?? '#0f172a';
    const marque = `${nom_site}|${accroche_site}|${couleur_theme}|${url_logo}`;
    let empreinte = 2166136261;
    for (let index = 0; index < marque.length; index += 1) {
      empreinte ^= marque.charCodeAt(index);
      empreinte = Math.imul(empreinte, 16777619);
    }
    const empreinte_marque = (empreinte >>> 0).toString(36);

    document.title = `${nom_site} — ${accroche_site}`;
    const meta_theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta_theme) meta_theme.content = couleur_theme;
    const meta_apple_titre = document.querySelector<HTMLMetaElement>(
      'meta[name="apple-mobile-web-app-title"]'
    );
    if (meta_apple_titre) meta_apple_titre.content = nom_site;

    document
      .querySelectorAll('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
      .forEach((noeud) => noeud.remove());

    if (url_logo) {
      const url_icone =
        EST_MODE_BACKEND && url_logo.startsWith('data:image/')
          ? `/site-logo?v=${empreinte_marque}`
          : url_logo;
      const lien_icone = document.createElement('link');
      lien_icone.rel = 'icon';
      lien_icone.href = url_icone;
      if (url_logo.startsWith('data:image/svg+xml') || /\.svg(?:$|[?#])/i.test(url_logo)) {
        lien_icone.type = 'image/svg+xml';
        lien_icone.sizes = 'any';
      } else if (url_logo.startsWith('data:image/png') || /\.png(?:$|[?#])/i.test(url_logo)) {
        lien_icone.type = 'image/png';
      } else if (url_logo.startsWith('data:image/jpeg') || /\.jpe?g(?:$|[?#])/i.test(url_logo)) {
        lien_icone.type = 'image/jpeg';
      } else if (url_logo.startsWith('data:image/webp') || /\.webp(?:$|[?#])/i.test(url_logo)) {
        lien_icone.type = 'image/webp';
      }
      document.head.appendChild(lien_icone);

      const lien_apple = document.createElement('link');
      lien_apple.rel = 'apple-touch-icon';
      lien_apple.href = url_icone;
      document.head.appendChild(lien_apple);
    } else {
      const lien_apple = document.createElement('link');
      lien_apple.rel = 'apple-touch-icon';
      lien_apple.href = '/logo.png';
      document.head.appendChild(lien_apple);

      const lien_favicon = document.createElement('link');
      lien_favicon.rel = 'icon';
      lien_favicon.type = 'image/png';
      lien_favicon.sizes = 'any';
      lien_favicon.href = '/logo.png';
      document.head.appendChild(lien_favicon);
    }

    let lien_manifeste = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!lien_manifeste) {
      lien_manifeste = document.createElement('link');
      lien_manifeste.rel = 'manifest';
      document.head.appendChild(lien_manifeste);
    }

    if (EST_MODE_BACKEND) {
      lien_manifeste.href = `/manifest.webmanifest?v=${empreinte_marque}`;
    } else if (url_logo) {
      const manifeste = {
        id: '/',
        name: nom_site,
        short_name: nom_site.slice(0, 12).trim() || 'Klasik ERP',
        description: accroche_site,
        lang: 'fr',
        theme_color: couleur_theme,
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [{ src: url_logo, sizes: 'any', purpose: 'any' }],
      };
      url_blob_manifeste = URL.createObjectURL(
        new Blob([JSON.stringify(manifeste)], { type: 'application/manifest+json' })
      );
      lien_manifeste.href = url_blob_manifeste;
    } else {
      lien_manifeste.href = '/manifest.webmanifest';
    }

    return () => {
      if (url_blob_manifeste) URL.revokeObjectURL(url_blob_manifeste);
    };
  }, [
    etat.configuration_plateforme.nom_plateforme,
    etat.configuration_plateforme.accroche_courte,
    etat.configuration_plateforme.couleur_marque,
    etat.configuration_plateforme.url_logo,
  ]);

  const utilisateur_actif = useMemo(
    () =>
      etat.utilisateurs.find((u) => u.id === id_utilisateur_actif) ??
      etat.utilisateurs[0] ??
      (EST_MODE_BACKEND ? UTILISATEUR_INVITE_VIDE : UTILISATEURS_INITIAUX[0]),
    [etat.utilisateurs, id_utilisateur_actif]
  );

  // Précharge discrètement les compteurs de la Console Plateforme (badges & voyant santé)
  useEffect(() => {
    if (!est_authentifie || !utilisateur_actif.est_super_admin_plateforme) {
      definir_resume_plateforme_nav({
        paiements_en_attente: 0,
        tickets_ouverts: 0,
        sante_statut: 'inconnu',
      });
      return;
    }
    const paiements_etab_attente = etat.etablissements.filter(
      (e) => !e.est_supprime && e.statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT'
    ).length;
    if (!EST_MODE_BACKEND) {
      definir_resume_plateforme_nav((precedent) => ({
        ...precedent,
        paiements_en_attente: paiements_etab_attente,
        sante_statut: 'ok',
      }));
      return;
    }
    let annule = false;
    void Promise.allSettled([
      lister_paiements_saas_api(),
      lister_tickets_support_plateforme_api(),
      charger_sante_plateforme_api(),
    ]).then(([res_paiements, res_tickets, res_sante]) => {
      if (annule) return;
      definir_resume_plateforme_nav((precedent) => {
        const paiements_api =
          res_paiements.status === 'fulfilled'
            ? res_paiements.value.filter((p) => p.statut === 'EN_ATTENTE').length
            : 0;
        const paiements_en_attente =
          res_paiements.status === 'fulfilled'
            ? Math.max(paiements_api, paiements_etab_attente)
            : Math.max(precedent.paiements_en_attente, paiements_etab_attente);
        const tickets_ouverts =
          res_tickets.status === 'fulfilled'
            ? res_tickets.value.filter((tk) => tk.statut !== 'RESOLU' && tk.statut !== 'FERME')
                .length
            : precedent.tickets_ouverts;
        const sante_statut =
          res_sante.status === 'fulfilled'
            ? res_sante.value.base_donnees_ok && res_sante.value.erreurs_5xx_24h === 0
              ? 'ok'
              : 'degrade'
            : precedent.sante_statut;
        return { paiements_en_attente, tickets_ouverts, sante_statut };
      });
    });
    return () => {
      annule = true;
    };
  }, [est_authentifie, utilisateur_actif.est_super_admin_plateforme, etat.etablissements]);

  const etablissements_accessibles = useMemo(
    () =>
      utilisateur_actif.est_super_admin_plateforme
        ? etat.etablissements.filter(
            (e) =>
              !e.est_supprime &&
              (e.id_proprietaire === utilisateur_actif.id ||
                est_session_support_valide_pour(session_support_active, e.id) ||
                utilisateur_actif.affiliations.some(
                  (a) => a.id_etablissement === e.id && a.id_role !== 'SUPER_ADMIN'
                ))
          )
        : etat.etablissements.filter(
            (e) =>
              !e.est_supprime &&
              utilisateur_actif.affiliations.some((a) => a.id_etablissement === e.id)
          ),
    [etat.etablissements, utilisateur_actif, session_support_active]
  );

  const etablissement_actif = useMemo(() => {
    const autorise =
      etablissements_accessibles.find((e) => e.id === id_etablissement_actif) ??
      etablissements_accessibles[0];
    if (autorise) return autorise;
    return ETABLISSEMENT_NEUTRE_VIDE;
  }, [etablissements_accessibles, id_etablissement_actif]);

  useEffect(() => {
    if (
      !utilisateur_actif.est_super_admin_plateforme &&
      etablissements_accessibles.length > 0 &&
      !etablissements_accessibles.some((e) => e.id === id_etablissement_actif)
    ) {
      const repli = etablissements_accessibles[0];
      definir_id_etablissement_actif(repli.id);
      definir_devise_active(repli.devise_defaut);
    }
  }, [
    utilisateur_actif.est_super_admin_plateforme,
    etablissements_accessibles,
    id_etablissement_actif,
  ]);

  const terminologie = useMemo(
    () => obtenir_terminologie(etablissement_actif.type, langue_active),
    [etablissement_actif.type, langue_active]
  );

  const id_role_actif: IdentifiantRole = useMemo(() => {
    if (
      surcharge_role &&
      utilisateur_actif.est_super_admin_plateforme &&
      ROLES[surcharge_role]
    ) {
      return surcharge_role;
    }
    const affiliation = utilisateur_actif.affiliations.find(
      (a) => a.id_etablissement === etablissement_actif.id
    );
    if (utilisateur_actif.est_super_admin_plateforme) {
      if (affiliation && affiliation.id_role !== 'SUPER_ADMIN' && ROLES[affiliation.id_role]) {
        return affiliation.id_role;
      }
      return 'SUPER_ADMIN';
    }
    if (affiliation && ROLES[affiliation.id_role]) return affiliation.id_role;
    return utilisateur_actif.affiliations[0]?.id_role ?? 'AUDITEUR';
  }, [utilisateur_actif, etablissement_actif.id, surcharge_role]);

  const ajouter_toast = useCallback(
    (toast: Omit<MessageToast, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const toast_traduit: MessageToast = {
        ...toast,
        id,
        titre: traduire_ui(toast.titre, langue_active),
        description: toast.description ? traduire_ui(toast.description, langue_active) : undefined,
      };
      definir_notifications_toast((precedent) => [...precedent, toast_traduit]);
      setTimeout(() => {
        definir_notifications_toast((precedent) => precedent.filter((t_item) => t_item.id !== id));
      }, 4200);
    },
    [langue_active]
  );

  const fermer_toast = useCallback((id: string) => {
    definir_notifications_toast((precedent) => precedent.filter((t) => t.id !== id));
  }, []);

  const ajouter_entree_audit = useCallback(
    (entree: Omit<EntreeJournalAudit, 'id' | 'horodatage'>) => {
      const maintenant = new Date();
      const completer = (n: number) => String(n).padStart(2, '0');
      const horodatage = `${maintenant.getFullYear()}-${completer(maintenant.getMonth() + 1)}-${completer(
        maintenant.getDate()
      )} ${completer(maintenant.getHours())}:${completer(maintenant.getMinutes())}`;
      const nouvelle_entree: EntreeJournalAudit = {
        ...entree,
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        horodatage,
      };
      definir_etat((precedent) => ({
        ...precedent,
        journaux_audit: [nouvelle_entree, ...precedent.journaux_audit],
      }));
    },
    []
  );

  const obtenir_permissions_role = useCallback(
    (id_etablissement: string, id_role: IdentifiantRole): IdentifiantPermission[] => {
      if (id_role === 'SUPER_ADMIN') {
        if (est_session_support_valide_pour(session_support_active, id_etablissement)) {
          return ['plateforme:gerer', ...PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE];
        }
        return ['plateforme:gerer', 'profil:voir'];
      }
      const cle = `${id_etablissement}:${id_role}`;
      return etat.surcharges_permissions[cle] ?? ROLES[id_role].permissions_defaut;
    },
    [etat.surcharges_permissions, session_support_active]
  );

  const a_permission = useCallback(
    (id_permission: IdentifiantPermission): boolean => {
      if (id_permission === 'plateforme:gerer' && utilisateur_actif.est_super_admin_plateforme) {
        return true;
      }
      const permissions = obtenir_permissions_role(etablissement_actif.id, id_role_actif);
      return permissions.includes(id_permission);
    },
    [
      obtenir_permissions_role,
      etablissement_actif.id,
      id_role_actif,
      utilisateur_actif.est_super_admin_plateforme,
    ]
  );

  const ref_utilisateur_actif = React.useRef(utilisateur_actif);
  ref_utilisateur_actif.current = utilisateur_actif;
  const ref_surcharges_permissions = React.useRef(etat.surcharges_permissions);
  ref_surcharges_permissions.current = etat.surcharges_permissions;
  const ref_surcharge_role = React.useRef(surcharge_role);
  ref_surcharge_role.current = surcharge_role;
  const ref_session_support_active = React.useRef(session_support_active);
  ref_session_support_active.current = session_support_active;

  const rafraichir_donnees_etablissement_courant = useCallback(
    async (
      id_etab: string,
      role_cible?: IdentifiantRole,
      utilisateur_cible?: CompteUtilisateur
    ) => {
      if (!EST_MODE_BACKEND) return;
      const user = utilisateur_cible ?? ref_utilisateur_actif.current;
      if (!user || user.id === '__invite__') return;

      const affiliation_etab = user.affiliations.find((a) => a.id_etablissement === id_etab);
      const role_effectif: IdentifiantRole = user.est_super_admin_plateforme
        ? role_cible ??
          ref_surcharge_role.current ??
          (affiliation_etab && affiliation_etab.id_role !== 'SUPER_ADMIN' && ROLES[affiliation_etab.id_role]
            ? affiliation_etab.id_role
            : 'SUPER_ADMIN')
        : role_cible ??
          affiliation_etab?.id_role ??
          user.affiliations[0]?.id_role ??
          'AUDITEUR';

      const perm_fn = (perm: IdentifiantPermission) => {
        if (perm === 'plateforme:gerer' && user.est_super_admin_plateforme) {
          return true;
        }
        if (role_effectif === 'SUPER_ADMIN') {
          if (est_session_support_valide_pour(ref_session_support_active.current, id_etab)) {
            return (
              perm === 'plateforme:gerer' ||
              PERMISSIONS_SUPPORT_EXCEPTIONNEL_LECTURE.includes(perm)
            );
          }
          return perm === 'plateforme:gerer' || perm === 'profil:voir';
        }
        const cle = `${id_etab}:${role_effectif}`;
        const base =
          ref_surcharges_permissions.current[cle] ?? ROLES[role_effectif].permissions_defaut;
        return base.includes(perm);
      };

      const autorise_tenant =
        Boolean(id_etab && id_etab !== '__aucun__') &&
        (!user.est_super_admin_plateforme ||
          est_session_support_valide_pour(ref_session_support_active.current, id_etab) ||
          user.affiliations.some((a) => a.id_etablissement === id_etab && a.id_role !== 'SUPER_ADMIN'));

      try {
        const [profil_api, etabs_plateforme, donnees] = await Promise.all([
          charger_profil_api().catch(() => null),
          user.est_super_admin_plateforme
            ? charger_etablissements_plateforme_api(true).catch(() => null)
            : Promise.resolve(null),
          autorise_tenant
            ? hydrater_donnees_etablissement_api(id_etab, perm_fn)
            : Promise.resolve(null),
        ]);

        const etabs_maj = Array.isArray(etabs_plateforme)
          ? etabs_plateforme
          : Array.isArray(profil_api?.etablissements)
            ? profil_api.etablissements
            : null;
        const user_maj = profil_api?.utilisateur
          ? normaliser_utilisateur_api(profil_api.utilisateur)
          : null;

        if (donnees?.notifications) {
          const notifs_etab = donnees.notifications;
          definir_notifications((precedent) => [
            ...notifs_etab,
            ...precedent.filter((n) => n.id_etablissement !== id_etab),
          ]);
        }

        definir_etat((precedent) => {
          const prochain: EtatPersiste = { ...precedent };
          if (user_maj) {
            prochain.utilisateurs = precedent.utilisateurs.some((u) => u.id === user_maj.id)
              ? precedent.utilisateurs.map((u) => (u.id === user_maj.id ? { ...u, ...user_maj } : u))
              : [...precedent.utilisateurs, user_maj];
          }
          if (Array.isArray(etabs_maj)) {
            prochain.etablissements = etabs_maj;
            prochain.surcharges_permissions = extraire_surcharges_permissions_etablissements(
              etabs_maj,
              precedent.surcharges_permissions
            );
          }
          if (!donnees) return prochain;

          const fusionner_etab = <T extends { id_etablissement: string }>(
            cle: keyof EtatPersiste,
            nouveaux?: T[]
          ) => {
            if (!Array.isArray(nouveaux)) return;
            const actuels = (precedent[cle] as unknown as T[]) ?? [];
            (prochain as unknown as Record<string, unknown>)[cle] = [
              ...nouveaux,
              ...actuels.filter((item) => item.id_etablissement !== id_etab),
            ];
          };

          fusionner_etab('unites', donnees.unites);
          fusionner_etab('elements', donnees.elements);
          fusionner_etab('enseignants', donnees.enseignants);
          fusionner_etab('apprenants', donnees.apprenants);
          fusionner_etab('inscriptions', donnees.inscriptions);
          fusionner_etab('paiements', donnees.paiements);
          fusionner_etab('notes', donnees.notes);
          fusionner_etab('presences', donnees.presences);
          fusionner_etab('emplois_du_temps', donnees.emplois_du_temps);
          fusionner_etab('evenements_calendrier', donnees.evenements_calendrier);
          fusionner_etab('documents', donnees.documents);
          fusionner_etab('partenaires', donnees.partenaires);
          fusionner_etab('soutenances', donnees.soutenances);
          fusionner_etab('badges_attribues', donnees.badges_attribues);
          fusionner_etab('depenses', donnees.depenses);
          fusionner_etab('paie', donnees.paie);
          fusionner_etab('communications', donnees.communications);
          fusionner_etab('articles_actualites', donnees.articles_actualites);
          fusionner_etab('fils_discussion', donnees.fils_discussion);
          fusionner_etab('cahiers_textes', donnees.cahiers_textes);
          fusionner_etab('ressources_lms', donnees.ressources_lms);
          fusionner_etab('devoirs_lms', donnees.devoirs_lms);
          fusionner_etab('remises_devoirs_lms', donnees.remises_devoirs_lms);
          fusionner_etab('livres_bibliotheque', donnees.livres_bibliotheque);
          fusionner_etab('emprunts_bibliotheque', donnees.emprunts_bibliotheque);
          fusionner_etab('visites_infirmerie', donnees.visites_infirmerie);
          fusionner_etab('incidents_discipline', donnees.incidents_discipline);
          fusionner_etab('abonnements', donnees.abonnements);
          fusionner_etab('inventaire', donnees.inventaire);
          fusionner_etab('prets_materiels', donnees.prets_materiels);
          fusionner_etab('anciens', donnees.anciens);
          fusionner_etab('demandes_conge', donnees.demandes_conge);
          fusionner_etab('journaux_audit', donnees.journaux_audit);
          fusionner_etab('consentements_rgpd', donnees.consentements_rgpd);
          fusionner_etab('demandes_rgpd', donnees.demandes_rgpd);
          fusionner_etab('journaux_importations', donnees.journaux_importations);
          fusionner_etab('invitations_utilisateurs', donnees.invitations_utilisateurs);

          if (Array.isArray(donnees.utilisateurs)) {
            const carte = new Map<string, CompteUtilisateur>();
            carte.set(user.id, user);
            for (const u of donnees.utilisateurs) {
              carte.set(u.id, normaliser_utilisateur_api(u));
            }
            prochain.utilisateurs = Array.from(carte.values());
          }
          return prochain;
        });
      } catch {
        // Hydratation silencieuse en cas d'indisponibilité réseau passagère
      }
    },
    []
  );

  const executer_mutation_api = useCallback(
    async <T,>(
      tache: () => Promise<T>,
      options?: {
        onSuccess?: (res: T) => void;
        id_etablissement_repli?: string;
        message_erreur?: string;
      }
    ): Promise<T | null> => {
      if (!EST_MODE_BACKEND) return null;
      try {
        const res = await tache();
        options?.onSuccess?.(res);
        return res;
      } catch (err) {
        const msg =
          err instanceof ErreurApiDjango
            ? err.message
            : options?.message_erreur ?? t_ui("Erreur de synchronisation avec le serveur.");
        ajouter_toast({
          titre: t_ui("Synchronisation serveur impossible"),
          description: msg,
          variante: 'error',
        });
        if (options?.id_etablissement_repli) {
          void rafraichir_donnees_etablissement_courant(options.id_etablissement_repli);
        }
        return null;
      }
    },
    [ajouter_toast, rafraichir_donnees_etablissement_courant]
  );

  // Amorçage initial en mode backend Django (configuration publique + session cookie JWT)
  useEffect(() => {
    if (!EST_MODE_BACKEND) return;
    let annule = false;

    const amorcer = async () => {
      const fragment = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const params_fragment = new URLSearchParams(fragment.replace(/^\/?\?/, ''));
      const google_error = params_fragment.get('google_error');
      if (google_error) {
        const messages_google: Record<string, string> = {
          google_cancelled: 'Connexion Google annulée.',
          google_not_configured: 'Connexion Google non configurée sur le serveur.',
          google_invalid_flow: 'Parcours de connexion Google invalide.',
          google_invitation_required: 'Le code d’invitation est requis.',
          google_invitation_invalid: 'Invitation invalide ou déjà utilisée.',
          google_email_mismatch: 'Cette adresse Google ne correspond pas à l’adresse invitée.',
          google_email_unverified: 'Votre adresse Google doit être vérifiée.',
          google_account_disabled: 'Ce compte utilisateur est actuellement suspendu.',
          google_registration_disabled: 'Les inscriptions publiques sont actuellement désactivées.',
          google_account_conflict: 'Ce compte est déjà lié à un autre compte Google.',
          google_state_invalid: 'La vérification de sécurité Google a échoué.',
          google_state_expired: 'La connexion Google a expiré. Réessayez.',
          google_state_reused: 'Cette tentative Google a déjà été utilisée.',
          google_exchange_failed: 'Google n’a pas pu terminer la connexion.',
          google_invalid_token: 'Jeton Google invalide ou expiré.',
          google_auth_failed: 'La connexion avec Google a échoué.',
        };
        ajouter_toast({
          titre: t_ui('Erreur de connexion Google'),
          description: t_ui(messages_google[google_error] ?? 'La connexion avec Google a échoué.'),
          variante: 'error',
        });
        definir_ecran_connexion_ouvert(true);
        const url_propre = new URL(window.location.href);
        url_propre.hash = '';
        window.history.replaceState({}, '', `${url_propre.pathname}${url_propre.search}`);
      }

      const params_url = new URLSearchParams(window.location.search);
      const conserver_accueil_depuis_admin = params_url.get('source') === 'admin';
      const connexion_google_reussie = params_url.get('google_login') === 'success';
      const prochaine_route_google = params_url.get('next_route');
      const langue_url = resoudre_code_langue(params_url.get('lang'));
      const langue_locale = langue_url ?? obtenir_langue_stockee();
      if (langue_url) {
        definir_langue_globale(langue_url);
        definir_langue_active_interne(langue_url);
      }

      await garantir_csrf_api();

      if (conserver_accueil_depuis_admin) {
        try {
          await synchroniser_session_admin_api(langue_locale ?? 'fr');
        } catch {
          // Si aucune session Django n'est disponible, la restauration JWT normale suit son cours.
        }
      }

      try {
        const cfg = await requete_api<ConfigurationPlateforme>('/api/plateforme/config/', {
          sans_reessai_auth: true,
        });
        if (!annule && cfg) {
          definir_etat((precedent) => ({
            ...precedent,
            configuration_plateforme: { ...CONFIGURATION_PLATEFORME_DEFAUT, ...cfg },
          }));
        }
      } catch {
        // Garde la configuration par défaut si le backend est hors-ligne au premier affichage
      }

      try {
        const session_api = await charger_profil_api();
        if (annule) return;
        const utilisateur = session_api.utilisateur;
        const etabs = Array.isArray(session_api.etablissements) ? session_api.etablissements : [];
        const prefere = session_initiale.id_etablissement_actif;
        const etab_cible = utilisateur.est_super_admin_plateforme
          ? prefere === '__aucun__'
            ? undefined
            : etabs.find((e) => e.id === prefere)
          : etabs.find((e) => e.id === prefere) ??
            etabs.find((e) => e.id === utilisateur.affiliations[0]?.id_etablissement) ??
            etabs[0];

        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: [utilisateur],
          etablissements: etabs,
          surcharges_permissions: extraire_surcharges_permissions_etablissements(
            etabs,
            precedent.surcharges_permissions
          ),
        }));
        definir_id_utilisateur_actif(utilisateur.id);
        if (etab_cible) {
          definir_id_etablissement_actif(etab_cible.id);
          definir_devise_active(session_initiale.devise_active ?? etab_cible.devise_defaut);
        } else {
          definir_id_etablissement_actif('__aucun__');
        }

        const code_langue_profil = utilisateur.langue_preferee
          ? CONVERSION_LANGUE_PREFEREE[utilisateur.langue_preferee]
          : undefined;

        if (langue_url) {
          definir_langue_globale(langue_url);
          definir_langue_active_interne(langue_url);
          if (code_langue_profil !== langue_url) {
            void requete_api('/api/auth/me/', {
              methode: 'PATCH',
              corps: { langue_preferee: CONVERSION_CODE_VERS_LIBELLE_LANGUE[langue_url] },
            }).catch(() => {});
          }
        } else if (langue_locale) {
          definir_langue_globale(langue_locale);
          definir_langue_active_interne(langue_locale);
          if (conserver_accueil_depuis_admin && code_langue_profil !== langue_locale) {
            void requete_api('/api/auth/me/', {
              methode: 'PATCH',
              corps: { langue_preferee: CONVERSION_CODE_VERS_LIBELLE_LANGUE[langue_locale] },
            }).catch(() => {});
          }
        } else if (code_langue_profil) {
          definir_langue_globale(code_langue_profil);
          definir_langue_active_interne(code_langue_profil);
        }

        definir_est_authentifie(true);
        if (session_api.besoin_etablissement) {
          definir_mode_affichage('accueil');
          definir_modale_nouvel_etablissement_ouverte(true);
        } else {
          definir_mode_affichage(
            conserver_accueil_depuis_admin || connexion_google_reussie ? 'espace_travail' : (
              session_initiale.mode_affichage === 'espace_travail' ? 'espace_travail' : 'accueil'
            )
          );
          if (connexion_google_reussie) {
            definir_route_active_interne(
              prochaine_route_google === 'plateforme' ? 'plateforme' : 'tableau_de_bord'
            );
          } else if (
            utilisateur.est_super_admin_plateforme &&
            (!session_initiale.route_active || session_initiale.route_active === 'tableau_de_bord') &&
            !etab_cible
          ) {
            definir_route_active_interne('plateforme');
          }
        }
        if (connexion_google_reussie) {
          const url_propre = new URL(window.location.href);
          url_propre.searchParams.delete('google_login');
          url_propre.searchParams.delete('next_route');
          if (conserver_accueil_depuis_admin) {
            url_propre.searchParams.delete('source');
          }
          window.history.replaceState(
            {},
            '',
            `${url_propre.pathname}${url_propre.search}${url_propre.hash}`
          );
        }
      } catch {
        definir_est_authentifie(false);
        definir_id_utilisateur_actif('');
        definir_id_etablissement_actif('');
        if (!conserver_accueil_depuis_admin && session_initiale.mode_affichage === 'espace_travail') {
          definir_mode_affichage('accueil');
        }
      } finally {
        if (!annule) {
          definir_chargement_session_backend(false);
        }
      }
    };

    void amorcer();
    return () => {
      annule = true;
    };
  }, [
    definir_modale_nouvel_etablissement_ouverte,
    session_initiale.devise_active,
    session_initiale.id_etablissement_actif,
    session_initiale.mode_affichage,
    session_initiale.route_active,
  ]);

  // Hydratation automatique lors du changement d'établissement, de rôle simulé ou de connexion
  useEffect(() => {
    if (!EST_MODE_BACKEND) return;
    if (!est_authentifie || utilisateur_actif.id === '__invite__') return;
    void rafraichir_donnees_etablissement_courant(
      id_etablissement_actif,
      id_role_actif,
      ref_utilisateur_actif.current
    );
  }, [
    est_authentifie,
    id_etablissement_actif,
    id_role_actif,
    utilisateur_actif.id,
    rafraichir_donnees_etablissement_courant,
  ]);

  const basculer_permission_role = useCallback(
    (
      id_etablissement: string,
      id_role: IdentifiantRole,
      id_permission: IdentifiantPermission
    ) => {
      if (!a_permission('roles:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Action refusée"),
          description: t_ui("Permission RBAC requise pour modifier les rôles."),
          variante: 'error',
        });
        return;
      }
      if (!utilisateur_actif.est_super_admin_plateforme && id_etablissement !== etablissement_actif.id) {
        return;
      }
      if (id_role === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Principe de séparation des privilèges"),
          description:
            t_ui("Le profil Super-administrateur Plateforme est verrouillé pour préserver la séparation SaaS / exécution métier."),
          variante: 'warning',
        });
        return;
      }
      const cle = `${id_etablissement}:${id_role}`;
      const actuelles =
        etat.surcharges_permissions[cle] ?? ROLES[id_role].permissions_defaut;
      const existe = actuelles.includes(id_permission);
      const mises_a_jour = existe
        ? actuelles.filter((p) => p !== id_permission)
        : [...actuelles, id_permission];

      const etab_cible = etat.etablissements.find((e) => e.id === id_etablissement);
      const surcharges_etab: Record<string, IdentifiantPermission[]> = {
        ...(etab_cible?.surcharges_permissions ?? {}),
      };
      for (const [cle_globale, perms_globales] of Object.entries(etat.surcharges_permissions)) {
        if (cle_globale.startsWith(`${id_etablissement}:`)) {
          const role_cle = cle_globale.slice(id_etablissement.length + 1);
          if (role_cle && role_cle !== 'SUPER_ADMIN') {
            surcharges_etab[role_cle] = perms_globales;
          }
        }
      }
      surcharges_etab[id_role] = mises_a_jour;
      delete surcharges_etab.SUPER_ADMIN;

      definir_etat((precedent) => ({
        ...precedent,
        surcharges_permissions: { ...precedent.surcharges_permissions, [cle]: mises_a_jour },
        etablissements: precedent.etablissements.map((e) =>
          e.id === id_etablissement
            ? { ...e, surcharges_permissions: surcharges_etab }
            : e
        ),
      }));

      if (EST_MODE_BACKEND) {
        const est_super = Boolean(utilisateur_actif.est_super_admin_plateforme);
        const chemin = est_super
          ? `/api/plateforme/etablissements/${encodeURIComponent(id_etablissement)}/`
          : `/api/etablissements/${encodeURIComponent(id_etablissement)}/`;
        void executer_mutation_api(
          () =>
            requete_api<ConfigurationEtablissement>(chemin, {
              methode: 'PATCH',
              corps: est_super
                ? {
                    surcharges_permissions: surcharges_etab,
                    motif: `Modification matrice RBAC (${id_role} : ${id_permission})`,
                  }
                : { surcharges_permissions: surcharges_etab },
              id_etablissement,
            }),
          {
            id_etablissement_repli: id_etablissement,
            onSuccess: (maj) => {
              definir_etat((precedent) => ({
                ...precedent,
                etablissements: precedent.etablissements.map((e) =>
                  e.id === id_etablissement ? { ...e, ...maj } : e
                ),
                surcharges_permissions: extraire_surcharges_permissions_etablissements(
                  [maj],
                  precedent.surcharges_permissions
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Modification permission « ${id_permission} »`,
          cible: `Rôle ${ROLES[id_role].libelle}`,
          categorie: 'RBAC',
        });
      }
    },
    [
      a_permission,
      utilisateur_actif.est_super_admin_plateforme,
      etablissement_actif.id,
      etat.surcharges_permissions,
      etat.etablissements,
      executer_mutation_api,
      ajouter_entree_audit,
      ajouter_toast,
      utilisateur_actif.nom_complet,
      id_role_actif,
    ]
  );

  const changer_etablissement = useCallback(
    (id_etablissement: string) => {
      const cible = etat.etablissements.find((e) => e.id === id_etablissement);
      if (!cible) return;
      const est_autorise =
        utilisateur_actif.est_super_admin_plateforme
          ? !cible.est_supprime &&
            (cible.id_proprietaire === utilisateur_actif.id ||
              est_session_support_valide_pour(session_support_active, id_etablissement) ||
              utilisateur_actif.affiliations.some(
                (a) => a.id_etablissement === id_etablissement && a.id_role !== 'SUPER_ADMIN'
              ))
          : !cible.est_supprime &&
            utilisateur_actif.affiliations.some((a) => a.id_etablissement === id_etablissement);
      if (!est_autorise) {
        ajouter_toast({
          titre: t_ui("Accès refusé"),
          description: t_ui("Vous ne disposez pas de droits sur cet établissement."),
          variante: 'error',
        });
        return;
      }
      definir_id_etablissement_actif(id_etablissement);
      definir_id_apprenant_selectionne(null);
      definir_surcharge_role(null);
      definir_devise_active(cible.devise_defaut);
      const term_cible = obtenir_terminologie(cible.type, obtenir_langue_globale());
      definir_route_active_interne((route_precedente) => {
        if (route_precedente === 'plateforme') return 'tableau_de_bord';
        if (route_precedente === 'stages' && !term_cible.module_stages_actif)
          return 'tableau_de_bord';
        if (route_precedente === 'portail_parent' && cible.type !== 'SCOLAIRE')
          return 'tableau_de_bord';
        return route_precedente;
      });
      if (EST_MODE_BACKEND) {
        void rafraichir_donnees_etablissement_courant(id_etablissement);
      }
      ajouter_toast({
        titre: t_ui("Établissement actif : {p0}", { p0: cible.nom_court }),
        description: t_ui("Interface adaptée en mode {p0}.", { p0: term_cible.libelle_type_complet }),
        variante: 'info',
      });
    },
    [
      etat.etablissements,
      utilisateur_actif.id,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.affiliations,
      session_support_active,
      rafraichir_donnees_etablissement_courant,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_etablissement = useCallback(
    (id_etablissement: string, modifications: Partial<ConfigurationEtablissement>): boolean => {
      const est_super = Boolean(utilisateur_actif.est_super_admin_plateforme);
      if (!est_super && (!a_permission('parametres:gerer') || id_etablissement !== etablissement_actif.id)) {
        ajouter_toast({
          titre: t_ui("Action refusée"),
          description: t_ui("Vous n’avez pas les droits pour modifier cet établissement."),
          variante: 'error',
        });
        return false;
      }
      const etab_actuel = etat.etablissements.find((e) => e.id === id_etablissement);
      if (!etab_actuel) return false;
      if (!est_super && etab_actuel.statut === 'SUSPENDU') {
        ajouter_toast({
          titre: t_ui("Établissement suspendu"),
          description: t_ui("Contactez l’opérateur plateforme pour réactiver l’accès."),
          variante: 'error',
        });
        return false;
      }

      let modifications_nettoyees: Partial<ConfigurationEtablissement> = { ...modifications };
      if (!est_super) {
        delete modifications_nettoyees.id;
        delete modifications_nettoyees.statut;
        delete modifications_nettoyees.date_fin_essai_saas;
        if (modifications_nettoyees.statut_abonnement_saas === 'PAYE') {
          modifications_nettoyees.statut_abonnement_saas = 'EN_ATTENTE_PAIEMENT';
        }
      }

      if (
        modifications_nettoyees.courriel !== undefined &&
        !valider_courriel(modifications_nettoyees.courriel)
      ) {
        ajouter_toast({
          titre: t_ui("Courriel établissement invalide"),
          description: t_ui("Veuillez saisir une adresse courriel valide."),
          variante: 'error',
        });
        return false;
      }
      if (
        modifications_nettoyees.taux_change_usd !== undefined &&
        (!Number.isFinite(modifications_nettoyees.taux_change_usd) ||
          modifications_nettoyees.taux_change_usd <= 0)
      ) {
        ajouter_toast({
          titre: t_ui("Taux de change invalide"),
          description: t_ui("Le taux de change doit être strictement positif."),
          variante: 'error',
        });
        return false;
      }
      if (
        modifications_nettoyees.telephone !== undefined ||
        modifications_nettoyees.code_pays !== undefined
      ) {
        const pays_cible = modifications_nettoyees.code_pays ?? etab_actuel.code_pays;
        const tel_cible = modifications_nettoyees.telephone ?? etab_actuel.telephone;
        const indicatif_hint = tel_cible.trim().startsWith('+')
          ? tel_cible.trim().split(/\s+/)[0]
          : undefined;
        const check_tel = valider_telephone_pays(pays_cible, tel_cible, indicatif_hint);
        if (!check_tel.valide) {
          ajouter_toast({
            titre: t_ui("Numéro de téléphone invalide"),
            description: check_tel.erreur,
            variante: 'error',
          });
          return false;
        }
        modifications_nettoyees = {
          ...modifications_nettoyees,
          telephone: check_tel.numero_normalise,
        };
      }

      definir_etat((precedent) => ({
        ...precedent,
        etablissements: precedent.etablissements.map((e) =>
          e.id === id_etablissement ? { ...e, ...modifications_nettoyees } : e
        ),
      }));

      if (EST_MODE_BACKEND) {
        const chemin = est_super
          ? `/api/plateforme/etablissements/${encodeURIComponent(id_etablissement)}/`
          : `/api/etablissements/${encodeURIComponent(id_etablissement)}/`;
        void executer_mutation_api(
          () =>
            requete_api<ConfigurationEtablissement>(chemin, {
              methode: 'PATCH',
              corps: modifications_nettoyees,
              id_etablissement,
            }),
          {
            id_etablissement_repli: id_etablissement,
            onSuccess: (maj) => {
              definir_etat((precedent) => ({
                ...precedent,
                etablissements: precedent.etablissements.map((e) =>
                  e.id === id_etablissement ? { ...e, ...maj } : e
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Mise à jour de la configuration établissement',
          cible: etab_actuel.nom,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre:
          !est_super && modifications_nettoyees.statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT'
            ? t_ui("Règlement transmis pour validation")
            : t_ui("Configuration enregistrée"),
        description:
          !est_super && modifications_nettoyees.statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT'
            ? t_ui("La référence de paiement est en attente de vérification par l’opérateur SaaS.")
            : t_ui("Les paramètres de l’établissement ont été mis à jour."),
        variante: 'success',
      });
      return true;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      a_permission,
      etablissement_actif.id,
      etat.etablissements,
      executer_mutation_api,
      ajouter_entree_audit,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const confirmer_paiement_saas = useCallback(
    async (parametres: {
      id_etablissement: string;
      offre_saas: ConfigurationEtablissement['offre_saas'];
      moyen_paiement_saas: IdentifiantMoyenPaiementSaas;
      reference_paiement_saas: string;
      simuler_confirmation?: boolean;
      idempotency_key?: string;
    }): Promise<ConfigurationEtablissement | null> => {
      const est_super = Boolean(utilisateur_actif.est_super_admin_plateforme);
      if (
        !est_super &&
        (!a_permission('parametres:gerer') || parametres.id_etablissement !== etablissement_actif.id)
      ) {
        ajouter_toast({
          titre: t_ui("Action refusée"),
          description: t_ui("Permission parametres:gerer requise pour confirmer le paiement SaaS."),
          variante: 'error',
        });
        return null;
      }

      const etab_cible = etat.etablissements.find((e) => e.id === parametres.id_etablissement);
      if (!etab_cible) return null;
      if (!est_super && etab_cible.statut === 'SUSPENDU') {
        ajouter_toast({
          titre: t_ui("Établissement suspendu"),
          description: t_ui("Contactez l’opérateur plateforme pour réactiver l’accès."),
          variante: 'error',
        });
        return null;
      }
      if (parametres.offre_saas === 'Gratuit') {
        ajouter_toast({
          titre: t_ui("Forfait payant requis"),
          description: t_ui("Sélectionnez Essentiel, Croissance ou Institutionnel."),
          variante: 'error',
        });
        return null;
      }
      const ref_propre = parametres.reference_paiement_saas.trim();
      if (ref_propre.length < 4) {
        ajouter_toast({
          titre: t_ui("Référence invalide"),
          description: t_ui("Indiquez une référence de transaction d’au moins 4 caractères."),
          variante: 'error',
        });
        return null;
      }

      const moyen = obtenir_moyen_paiement_saas(parametres.moyen_paiement_saas);
      const def_forfait = obtenir_definition_forfait(
        parametres.offre_saas,
        langue_active,
        etat.configuration_plateforme.tarifs_forfaits_usd,
        'USD',
        132
      );
      const conversion = calculer_conversion_moyen_paiement(
        def_forfait.prix_mensuel_usd,
        moyen,
        langue_active
      );
      const simule = Boolean(parametres.simuler_confirmation);

      if (EST_MODE_BACKEND) {
        try {
          const maj = await requete_api<ConfigurationEtablissement>(
            `/api/etablissements/${encodeURIComponent(parametres.id_etablissement)}/confirmer-paiement-saas/`,
            {
              methode: 'POST',
              corps: {
                offre_saas: parametres.offre_saas,
                moyen_paiement_saas: moyen.id,
                reference_paiement_saas: ref_propre,
                simuler_confirmation: simule,
              },
              id_etablissement: parametres.id_etablissement,
              idempotency_key: parametres.idempotency_key ?? generer_cle_idempotence(),
            }
          );
          definir_etat((precedent) => ({
            ...precedent,
            etablissements: precedent.etablissements.map((e) =>
              e.id === parametres.id_etablissement ? { ...e, ...maj } : e
            ),
          }));
          ajouter_toast({
            titre:
              maj.statut_abonnement_saas === 'PAYE'
                ? t_ui("Paiement SaaS confirmé")
                : t_ui("Confirmation transmise au serveur"),
            description: `${moyen.nom} · ${conversion.montant_formate} (${ref_propre})`,
            variante: 'success',
          });
          return maj;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Confirmation de paiement refusée"),
            description:
              err instanceof Error
                ? err.message
                : t_ui("Impossible d’enregistrer le paiement SaaS sur le serveur."),
            variante: 'error',
          });
          return null;
        }
      }

      const maj_locale: ConfigurationEtablissement = {
        ...etab_cible,
        offre_saas: parametres.offre_saas,
        statut_abonnement_saas: simule ? 'PAYE' : 'EN_ATTENTE_PAIEMENT',
        date_fin_essai_saas: undefined,
        reference_paiement_saas: ref_propre,
        moyen_paiement_saas: moyen.id,
        devise_paiement_saas: moyen.devise,
        taux_change_paiement_saas: moyen.taux_usd,
        montant_paiement_saas: conversion.montant_converti,
        coordonnees_paiement_saas: moyen.coordonnees_resume,
        date_paiement_saas: new Date().toISOString(),
      };

      definir_etat((precedent) => ({
        ...precedent,
        etablissements: precedent.etablissements.map((e) =>
          e.id === parametres.id_etablissement ? maj_locale : e
        ),
      }));
      ajouter_entree_audit({
        id_etablissement: parametres.id_etablissement,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: `Confirmation paiement SaaS (${moyen.nom} · ${maj_locale.statut_abonnement_saas})`,
        cible: `${etab_cible.nom_court} · ${ref_propre}`,
        categorie: 'FINANCE',
      });
      ajouter_toast({
        titre: simule ? t_ui("Paiement SaaS simulé confirmé") : t_ui("Confirmation de paiement soumise"),
        description: `${moyen.nom} · ${conversion.montant_formate} (${ref_propre})`,
        variante: 'success',
      });
      return maj_locale;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      a_permission,
      etablissement_actif.id,
      etat.etablissements,
      etat.configuration_plateforme.tarifs_forfaits_usd,
      langue_active,
      ajouter_toast,
      ajouter_entree_audit,
      id_role_actif,
    ]
  );

  const basculer_statut_etablissement = useCallback(
    (id_etablissement: string, motif?: string) => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Action réservée à l’opérateur SaaS"),
          variante: 'error',
        });
        return;
      }
      const cible = etat.etablissements.find((e) => e.id === id_etablissement);
      if (!cible) return;
      const motif_propre = (motif ?? '').trim() || 'Décision administrative plateforme';
      const statut_suivant: ConfigurationEtablissement['statut'] =
        cible.statut === 'SUSPENDU' ? 'ACTIF' : 'SUSPENDU';

      definir_etat((precedent) => ({
        ...precedent,
        etablissements: precedent.etablissements.map((e) =>
          e.id === id_etablissement
            ? { ...e, statut: statut_suivant, motif_statut: motif_propre }
            : e
        ),
      }));

      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<ConfigurationEtablissement>(
              `/api/plateforme/etablissements/${encodeURIComponent(id_etablissement)}/basculer_statut/`,
              { methode: 'POST', corps: { motif: motif_propre } }
            ),
          {
            id_etablissement_repli: id_etablissement,
            onSuccess: (maj) => {
              definir_etat((precedent) => ({
                ...precedent,
                etablissements: precedent.etablissements.map((e) =>
                  e.id === id_etablissement ? { ...e, ...maj } : e
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action:
            statut_suivant === 'SUSPENDU'
              ? `Suspension SaaS de l’établissement [${cible.code}] · ${motif_propre}`
              : `Réactivation SaaS de l’établissement [${cible.code}] · ${motif_propre}`,
          cible: cible.nom,
          categorie: 'CONFIG',
        });
      }

      ajouter_toast({
        titre:
          statut_suivant === 'SUSPENDU'
            ? t_ui("{p0} suspendu", { p0: cible.nom_court })
            : t_ui("{p0} réactivé", { p0: cible.nom_court }),
        description:
          statut_suivant === 'SUSPENDU'
            ? t_ui("Les accès opérationnels de cet établissement sont temporairement bloqués.")
            : t_ui("Les utilisateurs de cet établissement peuvent de nouveau travailler."),
        variante: statut_suivant === 'SUSPENDU' ? 'warning' : 'success',
      });
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      etat.etablissements,
      executer_mutation_api,
      ajouter_entree_audit,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const creer_etablissement_complet = useCallback(
    async (
      etablissement: ConfigurationEtablissement,
      nouvelles_unites: UniteAcademique[],
      nouveaux_elements: ElementPedagogique[],
      compte_fondateur?: SaisieFondateurEtablissement,
      options?: {
        simuler_confirmation?: boolean;
        rattacher_compte_existant?: boolean;
        idempotency_key?: string;
        sur_etablissement_cree?: (etablissement: ConfigurationEtablissement) => void;
      }
    ): Promise<boolean> => {
      if (!etablissement.nom.trim() || etablissement.nom.trim().length < 2) {
        ajouter_toast({
          titre: t_ui("Nom d’établissement requis"),
          description: t_ui("Indiquez un nom officiel d’au moins 2 caractères."),
          variante: 'error',
        });
        return false;
      }
      if (!etablissement.ville.trim() || etablissement.ville.trim().length < 2) {
        ajouter_toast({
          titre: t_ui("Ville requise"),
          description: t_ui("Indiquez la ville de l’établissement."),
          variante: 'error',
        });
        return false;
      }
      if (etablissement.code_pays === 'INTL' && !valider_fuseau_iana(etablissement.fuseau_horaire)) {
        ajouter_toast({
          titre: t_ui("Fuseau horaire invalide"),
          description: t_ui("Indiquez un identifiant IANA valide (ex. Europe/Paris, Africa/Tunis, UTC)."),
          variante: 'error',
        });
        return false;
      }
      if (
        !etablissement.annee_academique.trim() ||
        !etablissement.libelle_periode_courante.trim()
      ) {
        ajouter_toast({
          titre: t_ui("Période académique requise"),
          description: t_ui("L’année académique et la période courante sont obligatoires."),
          variante: 'error',
        });
        return false;
      }
      const est_paiement_en_ligne_saas =
        etablissement.moyen_paiement_saas === 'CARTE_BANCAIRE' ||
        etablissement.moyen_paiement_saas === 'PAYPAL';
      if (
        etablissement.offre_saas !== 'Gratuit' &&
        (etablissement.statut_abonnement_saas === 'PAYE' ||
          etablissement.statut_abonnement_saas === 'EN_ATTENTE_PAIEMENT') &&
        !est_paiement_en_ligne_saas &&
        !(etablissement.reference_paiement_saas ?? '').trim()
      ) {
        ajouter_toast({
          titre: t_ui("Référence de paiement SaaS manquante"),
          description: t_ui("Renseignez une référence de règlement ou activez l’essai gratuit {p0} jours.", {
            p0: obtenir_duree_essai_gratuit(etat.configuration_plateforme.parametres_systeme),
          }),
          variante: 'error',
        });
        return false;
      }

      const indicatif_hint = etablissement.telephone.trim().startsWith('+')
        ? etablissement.telephone.trim().split(/\s+/)[0]
        : undefined;
      const check_tel = valider_telephone_pays(
        etablissement.code_pays,
        etablissement.telephone,
        indicatif_hint
      );
      if (!check_tel.valide) {
        ajouter_toast({
          titre: t_ui("Téléphone établissement invalide"),
          description: check_tel.erreur,
          variante: 'error',
        });
        return false;
      }

      if (compte_fondateur?.telephone?.trim()) {
        const hint_fondateur = compte_fondateur.telephone.trim().startsWith('+')
          ? compte_fondateur.telephone.trim().split(/\s+/)[0]
          : indicatif_hint;
        const check_tel_admin = valider_telephone_pays(
          etablissement.code_pays,
          compte_fondateur.telephone,
          hint_fondateur
        );
        if (!check_tel_admin.valide) {
          ajouter_toast({
            titre: t_ui("Téléphone administrateur invalide"),
            description: check_tel_admin.erreur,
            variante: 'error',
          });
          return false;
        }
      }

      const etablissement_normalise: ConfigurationEtablissement = {
        ...etablissement,
        nom: etablissement.nom.trim(),
        nom_court: etablissement.nom_court.trim() || etablissement.nom.trim().slice(0, 22),
        ville: etablissement.ville.trim(),
        telephone: check_tel.numero_normalise,
      };

      const unites_normalisees = nouvelles_unites.map((u) => ({
        ...u,
        frais_inscription_htg: Math.max(0, Number(u.frais_inscription_htg) || 0),
        frais_scolarite_htg: Math.max(0, Number(u.frais_scolarite_htg) || 0),
        capacite: Math.max(1, Number(u.capacite) || 35),
      }));

      const nom_direction = (
        compte_fondateur?.nom_complet.trim() ||
        etablissement_normalise.nom_direction ||
        ''
      ).trim();
      const courriel_saisi = (
        compte_fondateur?.courriel.trim() || etablissement_normalise.courriel
      ).trim();
      const courriel_normalise = courriel_saisi.toLowerCase();

      if (nom_direction.length < 2) {
        ajouter_toast({
          titre: t_ui("Nom du responsable requis"),
          description: t_ui("Renseignez le nom complet du responsable ou fondateur."),
          variante: 'error',
        });
        return false;
      }
      if (!valider_courriel(courriel_saisi)) {
        ajouter_toast({
          titre: t_ui("Courriel administrateur invalide"),
          description: t_ui("Veuillez saisir un courriel valide pour le responsable."),
          variante: 'error',
        });
        return false;
      }

      const est_fondateur_google =
        utilisateur_actif.id.startsWith('usr-google-') &&
        courriel_normalise === utilisateur_actif.courriel.toLowerCase();

      const est_fondateur_personnalise =
        est_fondateur_google ||
        (est_authentifie && courriel_normalise === utilisateur_actif.courriel.toLowerCase());

      const utilisateur_existant_super =
        est_authentifie &&
        utilisateur_actif.est_super_admin_plateforme &&
        !est_fondateur_personnalise
          ? etat.utilisateurs.find((u) => u.courriel.toLowerCase() === courriel_normalise) ?? null
          : null;

      const rattache_compte_existant =
        est_fondateur_personnalise ||
        Boolean(utilisateur_existant_super) ||
        Boolean(
          est_authentifie &&
            utilisateur_actif.est_super_admin_plateforme &&
            options?.rattacher_compte_existant
        );

      if (EST_MODE_BACKEND) {
        const mot_de_passe_saisi = (compte_fondateur?.mot_de_passe ?? '').trim();
        if (!rattache_compte_existant && mot_de_passe_saisi.length < 8) {
          ajouter_toast({
            titre: t_ui("Mot de passe trop court"),
            description: t_ui("Le mot de passe du compte administrateur doit contenir au moins 8 caractères."),
            variante: 'error',
          });
          return false;
        }
        try {
          const {
            id: _ignorer_id,
            comptes_bancaires: _ignorer_cb,
            ...donnees_etab_api
          } = etablissement_normalise;
          const res = await requete_api<{
            etablissement: ConfigurationEtablissement;
            utilisateur: CompteUtilisateur;
            etablissements: ConfigurationEtablissement[];
            access?: string;
          }>('/api/etablissements/creer-complet/', {
            methode: 'POST',
            corps: {
              etablissement: donnees_etab_api,
              unites: unites_normalisees,
              elements: nouveaux_elements,
              fondateur: {
                nom_complet: nom_direction,
                courriel: courriel_saisi,
                telephone: compte_fondateur?.telephone.trim() || etablissement_normalise.telephone,
                mot_de_passe: mot_de_passe_saisi,
              },
              rattacher_compte_courant: est_fondateur_personnalise,
              simuler_confirmation: Boolean(options?.simuler_confirmation),
            },
            sans_reessai_auth: !est_authentifie,
            idempotency_key: options?.idempotency_key ?? generer_cle_idempotence(),
          });
          if (res.access) {
            const { definir_jeton_acces_memoire } = await import('../services/client_api_django');
            definir_jeton_acces_memoire(res.access);
          }
          const etab_serveur = res.etablissement;
          const user_serveur = normaliser_utilisateur_api(res.utilisateur);
          const etabs_serveur = Array.isArray(res.etablissements)
            ? res.etablissements
            : [etab_serveur];

          definir_etat((precedent) => {
            const prochains_etabs = utilisateur_actif.est_super_admin_plateforme
              ? [...precedent.etablissements, etab_serveur]
              : etabs_serveur;
            return {
              ...precedent,
              etablissements: prochains_etabs,
              surcharges_permissions: extraire_surcharges_permissions_etablissements(
                prochains_etabs,
                precedent.surcharges_permissions
              ),
              utilisateurs: utilisateur_actif.est_super_admin_plateforme
                ? precedent.utilisateurs.some((u) => u.id === user_serveur.id)
                  ? precedent.utilisateurs.map((u) =>
                      u.id === user_serveur.id ? { ...u, ...user_serveur } : u
                    )
                  : [...precedent.utilisateurs, user_serveur]
                : [user_serveur],
            };
          });

          if (!utilisateur_actif.est_super_admin_plateforme) {
            definir_id_utilisateur_actif(user_serveur.id);
            definir_surcharge_role(null);
          } else {
            definir_surcharge_role(null);
          }
          definir_id_etablissement_actif(etab_serveur.id);
          definir_devise_active(etab_serveur.devise_defaut);
          definir_id_apprenant_selectionne(null);
          definir_route_active_interne('tableau_de_bord');
          definir_est_authentifie(true);
          definir_mode_affichage('espace_travail');
          definir_ecran_connexion_ouvert(false);

          const utilisateur_session =
            !utilisateur_actif.est_super_admin_plateforme || user_serveur.id === utilisateur_actif.id
              ? user_serveur
              : utilisateur_actif;
          const affil_nouvel_etab = utilisateur_session.affiliations.find(
            (a) => a.id_etablissement === etab_serveur.id && a.id_role !== 'SUPER_ADMIN'
          );
          void rafraichir_donnees_etablissement_courant(
            etab_serveur.id,
            affil_nouvel_etab?.id_role,
            utilisateur_session
          );

          ajouter_toast({
            titre: t_ui("{p0} initialisé", { p0: etab_serveur.nom }),
            description:
              unites_normalisees.length === 0
                ? t_ui("Espace 100% vierge et isolé prêt à être configuré.")
                : t_ui("{p0} unité(s), terminologie et espace administrateur isolé prêts.", {
                    p0: unites_normalisees.length,
                  }),
            variante: 'success',
          });
          options?.sur_etablissement_cree?.(etab_serveur);
          return true;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Création établissement refusée"),
            description:
              err instanceof Error
                ? err.message
                : t_ui("Impossible de créer l’établissement sur le serveur."),
            variante: 'error',
          });
          return false;
        }
      }

      const initiales =
        nom_direction
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((m) => m[0]?.toUpperCase() ?? '')
          .join('') || 'DG';

      if (
        !est_fondateur_personnalise &&
        !utilisateur_existant_super &&
        etat.utilisateurs.some((u) => u.courriel.toLowerCase() === courriel_normalise)
      ) {
        ajouter_toast({
          titre: t_ui("Courriel déjà utilisé"),
          description: t_ui("Ce courriel administrateur est déjà rattaché à un compte existant."),
          variante: 'error',
        });
        return false;
      }

      const mot_de_passe_saisi = (compte_fondateur?.mot_de_passe ?? '').trim();
      if (!est_fondateur_personnalise && !utilisateur_existant_super && mot_de_passe_saisi.length < 8) {
        ajouter_toast({
          titre: t_ui("Mot de passe trop court"),
          description: t_ui("Le mot de passe du compte administrateur doit contenir au moins 8 caractères."),
          variante: 'error',
        });
        return false;
      }

      const id_nouveau_fondateur = `usr-founder-${Date.now()}`;
      const id_proprietaire_etab = est_fondateur_personnalise
        ? utilisateur_actif.id
        : utilisateur_existant_super
          ? utilisateur_existant_super.id
          : id_nouveau_fondateur;
      const nom_proprietaire_etab = est_fondateur_personnalise
        ? nom_direction || utilisateur_actif.nom_complet
        : utilisateur_existant_super
          ? utilisateur_existant_super.nom_complet
          : nom_direction;
      const courriel_proprietaire_etab = est_fondateur_personnalise
        ? utilisateur_actif.courriel
        : utilisateur_existant_super
          ? utilisateur_existant_super.courriel
          : courriel_saisi;

      const etablissement_cree: ConfigurationEtablissement = {
        ...etablissement_normalise,
        id_proprietaire: id_proprietaire_etab,
        proprietaire_nom: nom_proprietaire_etab,
        proprietaire_courriel: courriel_proprietaire_etab,
      };

      const utilisateur_fondateur: CompteUtilisateur = {
        id: id_nouveau_fondateur,
        nom_complet: nom_direction,
        courriel: courriel_saisi,
        telephone: compte_fondateur?.telephone.trim() || etablissement_normalise.telephone,
        mot_de_passe_demo: mot_de_passe_saisi,
        initiales_avatar: initiales,
        est_actif: true,
        affiliations: [
          {
            id_etablissement: etablissement_normalise.id,
            id_role: 'DIRECTEUR',
            fonction_locale: etablissement_normalise.titre_direction,
          },
        ],
      };

      const doit_basculer_vers_fondateur =
        !utilisateur_actif.est_super_admin_plateforme &&
        !est_fondateur_personnalise &&
        !utilisateur_existant_super;

      const evenements_initiaux_etab: EvenementCalendrierAcademique[] = [
        {
          id: `cal-init-${Date.now()}-1`,
          id_etablissement: etablissement_normalise.id,
          type: 'ANNEE_LIMITE',
          titre: `Ouverture de l’année académique ${etablissement_normalise.annee_academique}`,
          date_debut: '2026-09-07',
          concerne_unites: 'Tout l’établissement',
        },
        {
          id: `cal-init-${Date.now()}-2`,
          id_etablissement: etablissement_normalise.id,
          type: 'PERIODE',
          titre: etablissement_normalise.libelle_periode_courante,
          date_debut: '2026-09-14',
          date_fin: '2026-12-18',
          concerne_unites: 'Toutes les unités',
        },
        {
          id: `cal-init-${Date.now()}-3`,
          id_etablissement: etablissement_normalise.id,
          type: 'ANNEE_LIMITE',
          titre: `Clôture de l’année académique ${etablissement_normalise.annee_academique}`,
          date_debut: '2027-07-10',
          concerne_unites: 'Tout l’établissement',
        },
      ];

      definir_etat((precedent) => ({
        ...precedent,
        etablissements: [...precedent.etablissements, etablissement_cree],
        unites: [...precedent.unites, ...unites_normalisees],
        elements: [...precedent.elements, ...nouveaux_elements],
        evenements_calendrier: [...precedent.evenements_calendrier, ...evenements_initiaux_etab],
        utilisateurs: est_fondateur_personnalise || utilisateur_existant_super
          ? precedent.utilisateurs.map((u) => {
              if (u.id === id_proprietaire_etab) {
                return {
                  ...u,
                  nom_complet: est_fondateur_personnalise
                    ? nom_direction || u.nom_complet
                    : u.nom_complet,
                  affiliations: [
                    ...u.affiliations,
                    {
                      id_etablissement: etablissement.id,
                      id_role: 'DIRECTEUR' as IdentifiantRole,
                      fonction_locale: etablissement.titre_direction,
                    },
                  ],
                };
              }
              if (u.est_super_admin_plateforme) {
                return {
                  ...u,
                  affiliations: [
                    ...u.affiliations,
                    {
                      id_etablissement: etablissement.id,
                      id_role: 'SUPER_ADMIN' as IdentifiantRole,
                      fonction_locale: 'Super-admin Plateforme',
                    },
                  ],
                };
              }
              return u;
            })
          : [
              ...precedent.utilisateurs.map((u) =>
                u.est_super_admin_plateforme
                  ? {
                      ...u,
                      affiliations: [
                        ...u.affiliations,
                        {
                          id_etablissement: etablissement.id,
                          id_role: 'SUPER_ADMIN' as IdentifiantRole,
                          fonction_locale: 'Super-admin Plateforme',
                        },
                      ],
                    }
                  : u
              ),
              utilisateur_fondateur,
            ],
      }));

      definir_id_etablissement_actif(etablissement.id);
      definir_devise_active(etablissement.devise_defaut);
      definir_id_apprenant_selectionne(null);
      if (doit_basculer_vers_fondateur) {
        definir_id_utilisateur_actif(id_nouveau_fondateur);
        definir_surcharge_role('DIRECTEUR');
      } else if (est_fondateur_personnalise) {
        definir_surcharge_role('DIRECTEUR');
      } else {
        definir_surcharge_role(null);
      }
      definir_route_active_interne('tableau_de_bord');
      definir_est_authentifie(true);
      definir_mode_affichage('espace_travail');
      definir_ecran_connexion_ouvert(false);

      ajouter_entree_audit({
        id_etablissement: etablissement.id,
        nom_acteur: doit_basculer_vers_fondateur
          ? utilisateur_fondateur.nom_complet
          : utilisateur_actif.nom_complet,
        role_acteur: doit_basculer_vers_fondateur
          ? ROLES.DIRECTEUR.libelle
          : ROLES[id_role_actif].libelle,
        action: `Création d’établissement isolé [${etablissement.type}]`,
        cible:
          unites_normalisees.length === 0
            ? `${etablissement.nom} (Espace vierge)`
            : `${etablissement.nom} (${unites_normalisees.length} unité)`,
        categorie: 'CONFIG',
      });
      ajouter_toast({
        titre: t_ui("{p0} initialisé", { p0: etablissement.nom }),
        description:
          unites_normalisees.length === 0
            ? t_ui("Espace 100% vierge et isolé prêt à être configuré.")
            : t_ui("{p0} unité(s), terminologie et espace administrateur isolé prêts.", { p0: unites_normalisees.length }),
        variante: 'success',
      });
      return true;
    },
    [
      est_authentifie,
      mode_affichage,
      ecran_connexion_ouvert,
      etat.utilisateurs,
      utilisateur_actif,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.id,
      utilisateur_actif.courriel,
      utilisateur_actif.nom_complet,
      id_role_actif,
      rafraichir_donnees_etablissement_courant,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const supprimer_etablissement = useCallback(
    async (
      id_etablissement: string,
      motif = 'Mise en corbeille administrative',
      confirmation_nom?: string
    ): Promise<boolean> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Action réservée à l’opérateur SaaS"),
          variante: 'error',
        });
        return false;
      }
      const etabs_non_supprimes = etat.etablissements.filter((e) => !e.est_supprime);
      if (etabs_non_supprimes.length <= 1) {
        ajouter_toast({
          titre: t_ui("Suppression impossible"),
          description: t_ui("Au moins un établissement doit rester actif sur la plateforme."),
          variante: 'error',
        });
        return false;
      }

      const cible = etat.etablissements.find((e) => e.id === id_etablissement);
      if (!cible) return false;
      const motif_propre = motif.trim() || 'Mise en corbeille administrative';
      const nom_confirme = (confirmation_nom ?? cible.nom).trim();
      if (nom_confirme !== cible.nom.trim()) {
        ajouter_toast({
          titre: t_ui("Confirmation requise"),
          description: t_ui("Le nom saisi ne correspond pas exactement à l’établissement."),
          variante: 'error',
        });
        return false;
      }

      if (EST_MODE_BACKEND) {
        const maj = await executer_mutation_api(() =>
          supprimer_etablissement_plateforme_api(id_etablissement, motif_propre, nom_confirme)
        );
        if (!maj) return false;
        definir_etat((precedent) => ({
          ...precedent,
          etablissements: precedent.etablissements.map((e) =>
            e.id === id_etablissement ? { ...e, ...maj, est_supprime: true, statut: 'SUSPENDU' } : e
          ),
        }));
        if (id_etablissement_actif === id_etablissement) {
          definir_id_etablissement_actif('__aucun__');
          definir_session_support_active(null);
          definir_route_active_interne('plateforme');
        }
        ajouter_toast({
          titre: t_ui("Établissement archivé en corbeille : {p0}", { p0: cible.nom_court }),
          description: t_ui("Restauration possible pendant le délai de rétention avant purge."),
          variante: 'info',
        });
        return true;
      }

      const maintenant_iso = new Date().toISOString();
      definir_etat((precedent) => ({
        ...precedent,
        etablissements: precedent.etablissements.map((e) =>
          e.id === id_etablissement
            ? {
                ...e,
                est_supprime: true,
                statut: 'SUSPENDU',
                motif_statut: motif_propre,
                supprime_le: maintenant_iso,
              }
            : e
        ),
      }));
      if (id_etablissement_actif === id_etablissement) {
        definir_id_etablissement_actif('__aucun__');
        definir_session_support_active(null);
        definir_route_active_interne('plateforme');
      }
      ajouter_entree_audit({
        id_etablissement,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: (ROLES[id_role_actif] ?? ROLES.DIRECTEUR).libelle,
        action: `Mise en corbeille logique [${cible.code}] · ${motif_propre}`,
        cible: cible.nom,
        categorie: 'CONFIG',
      });
      ajouter_toast({
        titre: t_ui("Établissement archivé en corbeille : {p0}", { p0: cible.nom_court }),
        variante: 'info',
      });
      return true;
    },
    [
      etat.etablissements,
      id_etablissement_actif,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      id_role_actif,
      executer_mutation_api,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const restaurer_etablissement = useCallback(
    async (id_etablissement: string, motif: string): Promise<boolean> => {
      if (!utilisateur_actif.est_super_admin_plateforme) return false;
      const motif_propre = motif.trim() || 'Restauration administrative';
      if (EST_MODE_BACKEND) {
        const maj = await executer_mutation_api(() =>
          restaurer_etablissement_plateforme_api(id_etablissement, motif_propre)
        );
        if (!maj) return false;
        definir_etat((precedent) => ({
          ...precedent,
          etablissements: precedent.etablissements.map((e) =>
            e.id === id_etablissement ? { ...e, ...maj, est_supprime: false, statut: 'ACTIF' } : e
          ),
        }));
      } else {
        definir_etat((precedent) => ({
          ...precedent,
          etablissements: precedent.etablissements.map((e) =>
            e.id === id_etablissement
              ? {
                  ...e,
                  est_supprime: false,
                  statut: 'ACTIF',
                  supprime_le: null,
                  purge_prevue_le: null,
                  motif_statut: motif_propre,
                }
              : e
          ),
        }));
      }
      ajouter_toast({
        titre: t_ui("Établissement restauré"),
        variante: 'success',
      });
      return true;
    },
    [utilisateur_actif.est_super_admin_plateforme, executer_mutation_api, ajouter_toast]
  );

  const _etablir_session_utilisateur = useCallback(
    (id_utilisateur: string, id_etablissement_prefere?: string) => {
      const utilisateur =
        etat.utilisateurs.find((u) => u.id === id_utilisateur) ??
        UTILISATEURS_INITIAUX.find((u) => u.id === id_utilisateur);
      if (!utilisateur) return;
      if (utilisateur.est_actif === false) {
        ajouter_toast({
          titre: t_ui("Compte suspendu"),
          description: t_ui("Ce compte utilisateur est désactivé. Contactez un administrateur."),
          variante: 'error',
        });
        return;
      }
      definir_id_utilisateur_actif(utilisateur.id);
      definir_surcharge_role(null);
      definir_id_apprenant_selectionne(null);
      const id_etablissement_suivant =
        id_etablissement_prefere &&
        (utilisateur.est_super_admin_plateforme ||
          utilisateur.affiliations.some((a) => a.id_etablissement === id_etablissement_prefere))
          ? id_etablissement_prefere
          : utilisateur.affiliations[0]?.id_etablissement ??
            etat.etablissements[0]?.id ??
            id_etablissement_actif;
      definir_id_etablissement_actif(id_etablissement_suivant);
      const etablissement_suivant =
        etat.etablissements.find((e) => e.id === id_etablissement_suivant) ??
        etat.etablissements[0];
      if (etablissement_suivant) definir_devise_active(etablissement_suivant.devise_defaut);

      const affiliation_suivante = utilisateur.affiliations.find(
        (a) => a.id_etablissement === id_etablissement_suivant
      );
      const id_role: IdentifiantRole = utilisateur.est_super_admin_plateforme
        ? 'SUPER_ADMIN'
        : affiliation_suivante?.id_role ?? 'AUDITEUR';

      if (utilisateur.est_super_admin_plateforme && !id_etablissement_prefere) {
        definir_route_active_interne('plateforme');
      } else if (id_role === 'PARENT') {
        definir_route_active_interne('portail_parent');
      } else if (id_role === 'APPRENANT') {
        definir_route_active_interne('portail_apprenant');
      } else if (id_role === 'ENSEIGNANT') {
        definir_route_active_interne('portail_enseignant');
      } else {
        definir_route_active_interne('tableau_de_bord');
      }

      definir_est_authentifie(true);
      definir_mode_affichage('espace_travail');
      definir_ecran_connexion_ouvert(false);
      ajouter_entree_audit({
        id_etablissement: id_etablissement_suivant,
        nom_acteur: utilisateur.nom_complet,
        role_acteur: (ROLES[id_role] ?? ROLES.DIRECTEUR).libelle,
        action: 'Connexion à la session',
        cible: etablissement_suivant?.nom_court ?? id_etablissement_suivant,
        categorie: 'AUTH',
      });
      ajouter_toast({
        titre: t_ui('Connecté : {p0}', { p0: utilisateur.nom_complet }),
        description: t_ui('Rôle actif : {p0}', {
          p0: obtenir_role_localise(id_role ?? 'DIRECTEUR', obtenir_langue_globale()).libelle,
        }),
        variante: 'success',
      });
    },
    [id_etablissement_actif, ajouter_entree_audit, etat.etablissements, etat.utilisateurs, ajouter_toast]
  );

  const connecter_utilisateur = useCallback(
    (id_utilisateur: string, id_etablissement_prefere?: string) => {
      if (EST_MODE_BACKEND && !(est_authentifie && utilisateur_actif.est_super_admin_plateforme)) {
        definir_ecran_connexion_ouvert(true);
        return;
      }
      if (!EST_MODE_DEMO_ACTIF && !(est_authentifie && utilisateur_actif.est_super_admin_plateforme)) {
        definir_ecran_connexion_ouvert(true);
        ajouter_toast({
          titre: t_ui("Authentification requise"),
          description: t_ui("Veuillez saisir vos identifiants pour ouvrir une session."),
          variante: 'warning',
        });
        return;
      }
      _etablir_session_utilisateur(id_utilisateur, id_etablissement_prefere);
    },
    [est_authentifie, utilisateur_actif.est_super_admin_plateforme, _etablir_session_utilisateur, ajouter_toast]
  );

  const _finaliser_session_api_authentifiee = useCallback(
    (
      session_api: ReponseSessionApi,
      options?: { rester_dans_assistant_creation?: boolean; depuis_google?: boolean }
    ): { ok: boolean; besoin_etablissement?: boolean } => {
      const utilisateur = session_api.utilisateur;
      const etabs = Array.isArray(session_api.etablissements) ? session_api.etablissements : [];

      definir_defi_2fa_en_attente(null);
      definir_session_support_active(null);
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: [utilisateur],
        etablissements: etabs,
        surcharges_permissions: extraire_surcharges_permissions_etablissements(
          etabs,
          precedent.surcharges_permissions
        ),
      }));
      definir_id_utilisateur_actif(utilisateur.id);
      definir_surcharge_role(null);
      definir_id_apprenant_selectionne(null);
      definir_ecran_connexion_ouvert(false);
      definir_est_authentifie(true);

      const code_langue_profil = utilisateur.langue_preferee
        ? CONVERSION_LANGUE_PREFEREE[utilisateur.langue_preferee]
        : undefined;
      const langue_choisie = obtenir_langue_stockee();
      if (langue_choisie) {
        definir_langue_globale(langue_choisie);
        definir_langue_active_interne(langue_choisie);
        if (code_langue_profil !== langue_choisie) {
          void requete_api('/api/auth/me/', {
            methode: 'PATCH',
            corps: { langue_preferee: CONVERSION_CODE_VERS_LIBELLE_LANGUE[langue_choisie] },
          }).catch(() => {});
        }
      } else if (code_langue_profil) {
        definir_langue_globale(code_langue_profil);
        definir_langue_active_interne(code_langue_profil);
      }

      if (options?.rester_dans_assistant_creation) {
        definir_modale_nouvel_etablissement_ouverte(true);
        ajouter_toast({
          titre: t_ui('Connecté ({p0})', { p0: utilisateur.courriel }),
          description: t_ui('Finalisez la création de votre établissement.'),
          variante: 'success',
        });
        return { ok: true, besoin_etablissement: Boolean(session_api.besoin_etablissement) };
      }

      if (session_api.besoin_etablissement) {
        definir_id_etablissement_actif('__aucun__');
        definir_mode_affichage('accueil');
        definir_modale_nouvel_etablissement_ouverte(true);
        ajouter_toast({
          titre: t_ui('Connecté ({p0})', { p0: utilisateur.courriel }),
          description: t_ui('Aucun établissement rattaché pour le moment : créez votre propre école isolée.'),
          variante: 'info',
        });
        return { ok: true, besoin_etablissement: true };
      }

      const etab_cible =
        etabs.find((e) => e.id === utilisateur.affiliations[0]?.id_etablissement) ?? etabs[0];
      if (etab_cible) {
        definir_id_etablissement_actif(etab_cible.id);
        definir_devise_active(etab_cible.devise_defaut);
      } else if (utilisateur.est_super_admin_plateforme) {
        definir_id_etablissement_actif('__aucun__');
      }
      const id_role: IdentifiantRole = utilisateur.est_super_admin_plateforme
        ? 'SUPER_ADMIN'
        : utilisateur.affiliations[0]?.id_role ?? 'AUDITEUR';

      if (utilisateur.est_super_admin_plateforme) {
        definir_route_active_interne('plateforme');
      } else if (id_role === 'PARENT') {
        definir_route_active_interne('portail_parent');
      } else if (id_role === 'APPRENANT') {
        definir_route_active_interne('portail_apprenant');
      } else if (id_role === 'ENSEIGNANT') {
        definir_route_active_interne('portail_enseignant');
      } else {
        definir_route_active_interne('tableau_de_bord');
      }

      definir_mode_affichage('espace_travail');
      ajouter_toast({
        titre: t_ui('Connecté : {p0}', { p0: utilisateur.nom_complet }),
        description: t_ui('Rôle actif : {p0}', {
          p0: obtenir_role_localise(id_role, obtenir_langue_globale()).libelle,
        }),
        variante: 'success',
      });
      return { ok: true };
    },
    [ajouter_toast, definir_modale_nouvel_etablissement_ouverte]
  );

  const connecter_avec_google = useCallback(
    async (
      id_token_google: string,
      options?: {
        rester_dans_assistant_creation?: boolean;
        flow?: 'login' | 'register' | 'invite';
        invitation_code?: string;
      }
    ): Promise<{
      ok: boolean;
      besoin_etablissement?: boolean;
      necessite_2fa?: boolean;
      erreur?: string;
    }> => {
      if (!EST_MODE_BACKEND) {
        return {
          ok: false,
          erreur: t_ui("La connexion Google nécessite le serveur d’authentification."),
        };
      }

      const jeton = id_token_google.trim();
      if (!jeton) {
        return { ok: false, erreur: t_ui("Jeton Google introuvable après validation.") };
      }

      try {
        const res = await connexion_google_api(
          jeton,
          options?.flow ?? 'login',
          options?.invitation_code ?? ''
        );
        if (est_defi_2fa_reponse(res)) {
          definir_defi_2fa_en_attente({
            jeton_2fa_temporaire: res.jeton_2fa_temporaire,
            utilisateur_masque: res.utilisateur_masque,
            rester_dans_assistant_creation: options?.rester_dans_assistant_creation,
          });
          return { ok: false, necessite_2fa: true };
        }
        return _finaliser_session_api_authentifiee(res, {
          rester_dans_assistant_creation: options?.rester_dans_assistant_creation,
          depuis_google: true,
        });
      } catch (erreur: unknown) {
        return {
          ok: false,
          erreur:
            erreur instanceof Error
              ? erreur.message
              : t_ui("Impossible de finaliser la connexion avec Google."),
        };
      }
    },
    [_finaliser_session_api_authentifiee]
  );

  const trouver_utilisateur_par_identifiant = useCallback(
    (identifiant: string): CompteUtilisateur | undefined => {
      const brut = identifiant.trim().toLowerCase();
      if (!brut) return undefined;
      return etat.utilisateurs.find((u) => {
        return (
          u.courriel.toLowerCase() === brut ||
          u.telephone.toLowerCase() === brut ||
          (u.est_super_admin_plateforme &&
            (brut === 'superuser' || brut === 'superadmin' || brut === 'admin'))
        );
      });
    },
    [etat.utilisateurs]
  );

  const authentifier_par_identifiants = useCallback(
    async (
      identifiant: string,
      mot_de_passe: string
    ): Promise<{ ok: boolean; necessite_2fa?: boolean; erreur?: string }> => {
      if (EST_MODE_BACKEND) {
        try {
          const res = await connexion_api(identifiant.trim(), mot_de_passe);
          if (est_defi_2fa_reponse(res)) {
            definir_defi_2fa_en_attente({
              jeton_2fa_temporaire: res.jeton_2fa_temporaire,
              utilisateur_masque: res.utilisateur_masque,
            });
            return { ok: false, necessite_2fa: true };
          }
          return _finaliser_session_api_authentifiee(res);
        } catch (err) {
          return {
            ok: false,
            erreur:
              err instanceof Error
                ? err.message
                : t_ui("Identifiants incorrects ou serveur indisponible."),
          };
        }
      }

      const trouve = trouver_utilisateur_par_identifiant(identifiant);
      if (!trouve) {
        return {
          ok: false,
          erreur:
            t_ui("Aucun compte trouvé pour cet identifiant. Vérifiez le courriel, le téléphone ou utilisez « superuser »."),
        };
      }

      if (trouve.est_actif === false) {
        return {
          ok: false,
          erreur:
            t_ui("Ce compte utilisateur est actuellement suspendu par un administrateur. Contactez la direction."),
        };
      }

      if (trouve.verrouille_jusqua) {
        const horodatage_verrou = new Date(trouve.verrouille_jusqua).getTime();
        if (horodatage_verrou > Date.now()) {
          const minutes_restantes = Math.max(
            1,
            Math.ceil((horodatage_verrou - Date.now()) / 60000)
          );
          return {
            ok: false,
            erreur: t_ui("Compte temporairement verrouillé suite à 5 échecs. Réessayez dans {p0} min ou utilisez « Mot de passe oublié ? ».", { p0: minutes_restantes }),
          };
        }
      }

      if (trouve.mot_de_passe_demo !== mot_de_passe) {
        const tentatives_suivantes = (trouve.tentatives_connexion_echouees ?? 0) + 1;
        const doit_verrouiller = tentatives_suivantes >= 5;
        const verrouille_jusqua = doit_verrouiller
          ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
          : undefined;

        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === trouve.id
              ? {
                  ...u,
                  tentatives_connexion_echouees: doit_verrouiller ? 0 : tentatives_suivantes,
                  verrouille_jusqua,
                }
              : u
          ),
        }));

        if (doit_verrouiller) {
          ajouter_entree_audit({
            id_etablissement: trouve.affiliations[0]?.id_etablissement ?? id_etablissement_actif,
            nom_acteur: trouve.nom_complet,
            role_acteur: 'Sécurité Auth',
            action: 'Verrouillage temporaire anti-bruteforce (15 min)',
            cible: trouve.courriel,
            categorie: 'AUTH',
          });
          return {
            ok: false,
            erreur:
              t_ui("Trop de tentatives infructueuses (5/5). Compte verrouillé 15 minutes — réinitialisez le mot de passe ou demandez le déblocage."),
          };
        }

        const restantes = 5 - tentatives_suivantes;
        return {
          ok: false,
          erreur:
            restantes > 1
              ? t_ui(
                  'Mot de passe incorrect. Il reste {p0} tentatives avant verrouillage temporaire.',
                  { p0: restantes }
                )
              : t_ui(
                  'Mot de passe incorrect. Il reste 1 tentative avant verrouillage temporaire.'
                ),
        };
      }

      if ((trouve.tentatives_connexion_echouees ?? 0) > 0 || trouve.verrouille_jusqua) {
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === trouve.id
              ? { ...u, tentatives_connexion_echouees: 0, verrouille_jusqua: undefined }
              : u
          ),
        }));
      }

      _etablir_session_utilisateur(trouve.id);
      return { ok: true };
    },
    [
      _finaliser_session_api_authentifiee,
      trouver_utilisateur_par_identifiant,
      id_etablissement_actif,
      ajouter_entree_audit,
      _etablir_session_utilisateur,
    ]
  );

  const soumettre_code_2fa = useCallback(
    async (code: string): Promise<{ ok: boolean; erreur?: string }> => {
      if (!defi_2fa_en_attente) {
        return { ok: false, erreur: t_ui("Aucun défi 2FA actif.") };
      }
      try {
        const session_api = await verifier_connexion_2fa_api(
          defi_2fa_en_attente.jeton_2fa_temporaire,
          code.trim()
        );
        const res = _finaliser_session_api_authentifiee(session_api, {
          rester_dans_assistant_creation: defi_2fa_en_attente.rester_dans_assistant_creation,
        });
        return { ok: res.ok };
      } catch (err) {
        return {
          ok: false,
          erreur: err instanceof Error ? err.message : t_ui("Code 2FA invalide ou expiré."),
        };
      }
    },
    [defi_2fa_en_attente, _finaliser_session_api_authentifiee]
  );

  const annuler_defi_2fa = useCallback(() => {
    definir_defi_2fa_en_attente(null);
  }, []);

  const activer_session_support_locale = useCallback(
    (session: SessionSupportExceptionnel, etab?: ConfigurationEtablissement) => {
      if (!utilisateur_actif.est_super_admin_plateforme) return;
      if (!est_session_support_valide_pour(session, session.id_etablissement)) {
        ajouter_toast({
          titre: t_ui("Session support invalide ou expirée"),
          variante: 'error',
        });
        return;
      }
      definir_session_support_active(session);
      if (etab) {
        definir_etat((precedent) => {
          const existe = precedent.etablissements.some((e) => e.id === etab.id);
          return existe
            ? precedent
            : { ...precedent, etablissements: [etab, ...precedent.etablissements] };
        });
      }
      definir_surcharge_role(null);
      definir_id_apprenant_selectionne(null);
      definir_id_etablissement_actif(session.id_etablissement);
      definir_route_active_interne('tableau_de_bord');
      definir_mode_affichage('espace_travail');
      void rafraichir_donnees_etablissement_courant(session.id_etablissement, 'SUPER_ADMIN');
      ajouter_toast({
        titre: t_ui("Mode support exceptionnel activé (lecture seule)"),
        description: t_ui("Établissement : {p0}", { p0: session.etablissement_nom }),
        variante: 'warning',
      });
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      rafraichir_donnees_etablissement_courant,
      ajouter_toast,
    ]
  );

  const quitter_session_support = useCallback(() => {
    definir_session_support_active(null);
    definir_surcharge_role(null);
    definir_id_apprenant_selectionne(null);
    definir_id_etablissement_actif('__aucun__');
    definir_route_active_interne('plateforme');
    if (EST_MODE_BACKEND) {
      definir_etat((precedent) => ({
        ...obtenir_etat_backend_vide(),
        configuration_plateforme: precedent.configuration_plateforme,
        utilisateurs: precedent.utilisateurs.filter((u) => u.id === id_utilisateur_actif),
        etablissements: precedent.etablissements,
      }));
    }
    ajouter_toast({
      titre: t_ui("Session support fermée"),
      variante: 'info',
    });
  }, [id_utilisateur_actif, ajouter_toast]);

  const synchroniser_utilisateur_courant = useCallback((utilisateur: CompteUtilisateur) => {
    definir_etat((precedent) => ({
      ...precedent,
      utilisateurs: precedent.utilisateurs.map((u) =>
        u.id === utilisateur.id ? { ...u, ...utilisateur } : u
      ),
    }));
  }, []);

  const demander_reinitialisation_mot_de_passe = useCallback(
    async (
      identifiant: string
    ): Promise<{ ok: boolean; erreur?: string; cible_masquee?: string; otp_demo?: string }> => {
      if (EST_MODE_BACKEND) {
        try {
          const res = await demander_reinitialisation_api(identifiant.trim());
          ajouter_toast({
            titre: t_ui("Code de vérification envoyé"),
            description: t_ui("Destinataire : {p0}", {
              p0: res.cible_masquee || masquer_courriel_ou_telephone(identifiant),
            }),
            variante: 'info',
          });
          return {
            ok: true,
            cible_masquee: res.cible_masquee,
            ...(res.otp_demo ? { otp_demo: res.otp_demo } : {}),
          };
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : t_ui("Impossible d’envoyer le code de vérification.");
          return { ok: false, erreur: msg };
        }
      }
      const trouve = trouver_utilisateur_par_identifiant(identifiant);
      if (!trouve) {
        return {
          ok: false,
          erreur: t_ui("Aucun compte correspondant à cet identifiant ou courriel."),
        };
      }
      if (trouve.est_actif === false) {
        return {
          ok: false,
          erreur: t_ui("Ce compte est suspendu. Contactez un administrateur pour le réactiver."),
        };
      }

      const code = generer_code_otp();
      definir_jetons_reinitialisation((precedent) => ({
        ...precedent,
        [trouve.id]: {
          code,
          expire_le: Date.now() + 15 * 60 * 1000,
        },
      }));

      ajouter_entree_audit({
        id_etablissement: trouve.affiliations[0]?.id_etablissement ?? id_etablissement_actif,
        nom_acteur: trouve.nom_complet,
        role_acteur: 'Récupération Auth',
        action: 'Demande de réinitialisation mot de passe (code OTP)',
        cible: trouve.courriel,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("Code de vérification généré"),
        description: t_ui("Destinataire : {p0}", { p0: masquer_courriel_ou_telephone(trouve.courriel) }),
        variante: 'info',
      });

      return {
        ok: true,
        cible_masquee: masquer_courriel_ou_telephone(trouve.courriel),
        ...(EST_MODE_DEMO ? { otp_demo: code } : {}),
      };
    },
    [trouver_utilisateur_par_identifiant, id_etablissement_actif, ajouter_entree_audit, ajouter_toast]
  );

  const confirmer_reinitialisation_mot_de_passe = useCallback(
    async (
      identifiant: string,
      code_otp: string,
      nouveau_mot_de_passe: string
    ): Promise<{ ok: boolean; erreur?: string }> => {
      const politique = valider_politique_mot_de_passe(nouveau_mot_de_passe);
      if (!politique.valide) {
        return { ok: false, erreur: politique.message };
      }

      if (EST_MODE_BACKEND) {
        try {
          await confirmer_reinitialisation_api(
            identifiant.trim(),
            code_otp.trim(),
            nouveau_mot_de_passe.trim()
          );
          ajouter_toast({
            titre: t_ui("Mot de passe réinitialisé"),
            description: t_ui("Vous pouvez maintenant vous connecter avec votre nouveau mot de passe."),
            variante: 'success',
          });
          return { ok: true };
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : t_ui("Impossible de réinitialiser le mot de passe.");
          return { ok: false, erreur: msg };
        }
      }

      const trouve = trouver_utilisateur_par_identifiant(identifiant);
      if (!trouve) {
        return { ok: false, erreur: t_ui("Compte introuvable.") };
      }

      const jeton = jetons_reinitialisation[trouve.id];
      if (!jeton) {
        return {
          ok: false,
          erreur: t_ui("Aucun code de réinitialisation actif. Demandez un nouveau code."),
        };
      }
      if (Date.now() > jeton.expire_le) {
        return {
          ok: false,
          erreur: t_ui("Ce code a expiré (validité 15 min). Veuillez en demander un nouveau."),
        };
      }
      if (jeton.code !== code_otp.trim()) {
        return {
          ok: false,
          erreur: t_ui("Code de vérification incorrect."),
        };
      }

      const aujourdhui = new Date().toISOString().slice(0, 10);
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) =>
          u.id === trouve.id
            ? {
                ...u,
                mot_de_passe_demo: nouveau_mot_de_passe.trim(),
                mot_de_passe_mis_a_jour_le: aujourdhui,
                doit_changer_mot_de_passe: false,
                tentatives_connexion_echouees: 0,
                verrouille_jusqua: undefined,
              }
            : u
        ),
      }));

      definir_jetons_reinitialisation((precedent) => {
        const copie = { ...precedent };
        delete copie[trouve.id];
        return copie;
      });

      ajouter_entree_audit({
        id_etablissement: trouve.affiliations[0]?.id_etablissement ?? id_etablissement_actif,
        nom_acteur: trouve.nom_complet,
        role_acteur: 'Récupération Auth',
        action: 'Mot de passe réinitialisé via code OTP',
        cible: trouve.courriel,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("Mot de passe réinitialisé"),
        description: t_ui("Vous pouvez maintenant vous connecter avec votre nouveau mot de passe."),
        variante: 'success',
      });
      return { ok: true };
    },
    [
      trouver_utilisateur_par_identifiant,
      jetons_reinitialisation,
      id_etablissement_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const deconnecter = useCallback(() => {
    if (EST_MODE_BACKEND) {
      void deconnexion_api();
      definir_etat((precedent) => ({
        ...obtenir_etat_backend_vide(),
        configuration_plateforme: precedent.configuration_plateforme,
      }));
      definir_notifications([]);
      definir_id_utilisateur_actif('');
      definir_id_etablissement_actif('');
      definir_chargement_session_backend(false);
    }
    definir_defi_2fa_en_attente(null);
    definir_session_support_active(null);
    definir_surcharge_role(null);
    definir_id_apprenant_selectionne(null);
    definir_ecran_connexion_ouvert(false);
    definir_modale_nouvel_etablissement_ouverte(false);
    definir_est_authentifie(false);
    definir_mode_affichage('accueil');
    ajouter_toast({
      titre: t_ui("Session déconnectée"),
      description: t_ui("Vous êtes revenu sur la page d’accueil {p0}.", { p0: etat.configuration_plateforme.nom_plateforme }),
      variante: 'info',
    });
  }, [ajouter_toast, definir_modale_nouvel_etablissement_ouverte, etat.configuration_plateforme.nom_plateforme]);

  const simuler_role_etablissement = useCallback(
    (id_role: IdentifiantRole, options?: { rester_sur_vue?: boolean }) => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Action non autorisée"),
          description: t_ui("La simulation multi-rôles est strictement réservée au Super-Administrateur Plateforme."),
          variante: 'error',
        });
        return;
      }
      if (session_support_active) {
        ajouter_toast({
          titre: t_ui("Mode support strictement lecture seule"),
          description: t_ui("Impossible d’élever les privilèges pendant une session support exceptionnel."),
          variante: 'warning',
        });
        return;
      }
      definir_surcharge_role(id_role);
      definir_id_apprenant_selectionne(null);
      if (!options?.rester_sur_vue) {
        if (id_role === 'PARENT' && etablissement_actif.type === 'SCOLAIRE') {
          definir_route_active_interne('portail_parent');
        } else if (id_role === 'APPRENANT') {
          definir_route_active_interne('portail_apprenant');
        } else if (id_role === 'ENSEIGNANT') {
          definir_route_active_interne('portail_enseignant');
        } else if (id_role !== 'PARENT' && route_active === 'portail_parent') {
          definir_route_active_interne('tableau_de_bord');
        }
      }
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role].libelle,
        action: `Basculement de simulation RBAC vers ${ROLES[id_role].libelle}`,
        cible: etablissement_actif.nom_court,
        categorie: 'RBAC',
      });
      ajouter_toast({
        titre: t_ui('Vue simulée : {p0}', {
          p0: obtenir_role_localise(id_role, obtenir_langue_globale()).libelle_court,
        }),
        description: t_ui('Menus et permissions recalculés instantanément.'),
        variante: 'info',
      });
    },
    [
      etablissement_actif,
      route_active,
      ajouter_entree_audit,
      utilisateur_actif.nom_complet,
      utilisateur_actif.est_super_admin_plateforme,
      session_support_active,
      ajouter_toast,
    ]
  );

  const definir_route_active = useCallback((route: IdentifiantRoute) => {
    definir_id_apprenant_selectionne(null);
    definir_route_active_interne(route);
  }, []);

  const definir_section_plateforme_active = useCallback((section: SectionPlateforme) => {
    definir_id_apprenant_selectionne(null);
    definir_section_plateforme_active_interne(section);
    definir_route_active_interne('plateforme');
  }, []);

  const ouvrir_console_plateforme = useCallback((section: SectionPlateforme = 'apercu') => {
    definir_id_apprenant_selectionne(null);
    definir_surcharge_role(null);
    definir_section_plateforme_active_interne(section);
    definir_route_active_interne('plateforme');
  }, []);

  const ouvrir_dossier_apprenant = useCallback((id_apprenant: string) => {
    definir_id_apprenant_selectionne(id_apprenant);
    definir_route_active_interne('apprenants');
  }, []);

  const fermer_dossier_apprenant = useCallback(() => {
    definir_id_apprenant_selectionne(null);
  }, []);

  const basculer_theme = useCallback(() => {
    definir_theme((precedent) => (precedent === 'clair' ? 'sombre' : 'clair'));
  }, []);

  const marquer_toutes_notifications_lues = useCallback(() => {
    definir_notifications((precedent) =>
      precedent.map((n) =>
        n.id_etablissement === etablissement_actif.id ? { ...n, lue: true } : n
      )
    );
    if (EST_MODE_BACKEND && etablissement_actif.id && etablissement_actif.id !== '__aucun__') {
      void executer_mutation_api(
        () =>
          requete_api(
            `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/notifications/marquer-toutes-lues/`,
            { methode: 'POST', corps: {}, id_etablissement: etablissement_actif.id }
          ),
        { id_etablissement_repli: etablissement_actif.id }
      );
    }
  }, [etablissement_actif.id, executer_mutation_api]);

  // Actions CRUD Métier
  const inscrire_apprenant = useCallback(
    async (
      apprenant: Apprenant,
      paiement_initial?: Omit<PaiementEnregistre, 'id' | 'id_etablissement'>,
      options_inscription?: {
        type_inscription?: InscriptionApprenant['type_inscription'];
        annee_academique?: string;
        libelle_periode?: string;
        montant_brut_htg?: number;
        pieces_fournies?: string[];
        option_cantine?: boolean;
        option_transport?: boolean;
        observations?: string;
      }
    ): Promise<boolean> => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          description: t_ui("Vous n’avez pas les droits d’admission dans cet établissement."),
          variante: 'error',
        });
        return false;
      }
      if (etablissement_actif.statut === 'SUSPENDU') {
        ajouter_toast({
          titre: t_ui("Établissement suspendu"),
          variante: 'error',
        });
        return false;
      }
      const def_forfait = obtenir_definition_forfait(
        etablissement_actif.offre_saas,
        undefined,
        etat.configuration_plateforme.tarifs_forfaits_usd
      );
      const nb_apprenants_etab = etat.apprenants.filter(
        (a) => a.id_etablissement === etablissement_actif.id
      ).length;
      if (def_forfait.quota_apprenants !== null && nb_apprenants_etab >= def_forfait.quota_apprenants) {
        ajouter_toast({
          titre: t_ui("Quota SaaS atteint"),
          description: t_ui("Le forfait {p0} est limité à {p1} apprenants.", {
            p0: etablissement_actif.offre_saas,
            p1: def_forfait.quota_apprenants,
          }),
          variante: 'warning',
        });
        return false;
      }
      const unite_cible = etat.unites.find(
        (u) => u.id === apprenant.id_unite && u.id_etablissement === etablissement_actif.id
      );
      if (!unite_cible) {
        ajouter_toast({
          titre: t_ui("Unité académique invalide"),
          variante: 'error',
        });
        return false;
      }
      const apprenant_enrichi: Apprenant = {
        ...apprenant,
        id_etablissement: etablissement_actif.id,
        echeancier:
          apprenant.echeancier && apprenant.echeancier.length > 0
            ? apprenant.echeancier
            : construire_echeancier_defaut(
                apprenant.total_du_htg,
                apprenant.total_paye_htg,
                apprenant.date_inscription,
                unite_cible.frais_inscription_htg
              ),
      };

      const enregistrement_paiement: PaiementEnregistre | null =
        paiement_initial &&
        Number.isFinite(paiement_initial.montant_htg) &&
        paiement_initial.montant_htg > 0
          ? {
              ...paiement_initial,
              id: `pay-${Date.now()}`,
              id_etablissement: etablissement_actif.id,
            }
          : null;

      const montant_brut_calcule =
        options_inscription?.montant_brut_htg ??
        (unite_cible
          ? unite_cible.frais_inscription_htg + unite_cible.frais_scolarite_htg
          : apprenant.total_du_htg);

      const fiche_inscription: InscriptionApprenant = {
        id: `ins-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
        id_apprenant: apprenant_enrichi.id,
        numero_inscription: `INS-${etablissement_actif.code}-${new Date().getFullYear()}-${String(
          Math.floor(1000 + Math.random() * 8999)
        )}`,
        annee_academique: options_inscription?.annee_academique ?? etablissement_actif.annee_academique,
        libelle_periode: options_inscription?.libelle_periode ?? etablissement_actif.libelle_periode_courante,
        id_unite: apprenant_enrichi.id_unite,
        libelle_niveau: apprenant_enrichi.libelle_niveau,
        type_inscription: options_inscription?.type_inscription ?? 'NOUVELLE',
        date_inscription: apprenant_enrichi.date_inscription,
        statut_inscription: 'VALIDEE',
        montant_brut_htg: montant_brut_calcule,
        pourcentage_bourse: apprenant_enrichi.pourcentage_bourse ?? 0,
        montant_net_htg: apprenant_enrichi.total_du_htg,
        pieces_fournies: options_inscription?.pieces_fournies ?? [],
        option_cantine: options_inscription?.option_cantine,
        option_transport: options_inscription?.option_transport,
        observations: options_inscription?.observations,
        cree_le: new Date().toISOString().slice(0, 10),
      };

      if (EST_MODE_BACKEND) {
        try {
          const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
          let apprenant_serveur = await requete_api<Apprenant>(`${base}/apprenants/`, {
            methode: 'POST',
            corps: {
              ...apprenant_enrichi,
              courriel: apprenant_enrichi.courriel ?? '',
              adresse: apprenant_enrichi.adresse ?? '',
              lieu_naissance: apprenant_enrichi.lieu_naissance ?? '',
              nationalite: apprenant_enrichi.nationalite ?? '',
              reference_visa_passeport: apprenant_enrichi.reference_visa_passeport ?? '',
              entreprise_stage: apprenant_enrichi.entreprise_stage ?? '',
              url_photo: apprenant_enrichi.url_photo ?? '',
            },
            id_etablissement: etablissement_actif.id,
          });
          const fiche_serveur = await requete_api<InscriptionApprenant>(`${base}/inscriptions/`, {
            methode: 'POST',
            corps: {
              id: fiche_inscription.id,
              id_apprenant: apprenant_serveur.id,
              numero_inscription: fiche_inscription.numero_inscription,
              annee_academique: fiche_inscription.annee_academique,
              libelle_periode: fiche_inscription.libelle_periode,
              id_unite: fiche_inscription.id_unite,
              libelle_niveau: fiche_inscription.libelle_niveau,
              type_inscription: fiche_inscription.type_inscription,
              date_inscription: fiche_inscription.date_inscription,
              statut_inscription: fiche_inscription.statut_inscription,
              pourcentage_bourse: fiche_inscription.pourcentage_bourse,
              pieces_fournies: fiche_inscription.pieces_fournies,
              option_cantine: Boolean(fiche_inscription.option_cantine),
              option_transport: Boolean(fiche_inscription.option_transport),
              observations: fiche_inscription.observations ?? '',
            },
            id_etablissement: etablissement_actif.id,
          });
          let paiement_serveur: PaiementEnregistre | null = null;
          if (enregistrement_paiement) {
            paiement_serveur = await requete_api<PaiementEnregistre>(`${base}/paiements/`, {
              methode: 'POST',
              corps: {
                id: enregistrement_paiement.id,
                id_apprenant: apprenant_serveur.id,
                montant_htg: enregistrement_paiement.montant_htg,
                mode_paiement: enregistrement_paiement.mode_paiement,
                code_reference: enregistrement_paiement.code_reference ?? '',
                libelle_compte_bancaire: enregistrement_paiement.libelle_compte_bancaire ?? '',
                libelle: enregistrement_paiement.libelle,
              },
              id_etablissement: etablissement_actif.id,
            });
            const nouveau_paye = paiement_serveur.montant_htg;
            apprenant_serveur = {
              ...apprenant_serveur,
              total_paye_htg: nouveau_paye,
              statut_paiement:
                nouveau_paye >= apprenant_serveur.total_du_htg
                  ? 'A_JOUR'
                  : nouveau_paye > 0
                    ? 'PARTIEL'
                    : 'EN_RETARD',
              echeancier: recalculer_repartition_echeancier(
                apprenant_enrichi.echeancier ?? [],
                nouveau_paye
              ),
            };
          }
          definir_etat((precedent) => ({
            ...precedent,
            apprenants: [apprenant_serveur, ...precedent.apprenants],
            inscriptions: [fiche_serveur, ...precedent.inscriptions],
            paiements: paiement_serveur
              ? [paiement_serveur, ...precedent.paiements]
              : precedent.paiements,
          }));
          ajouter_toast({
            titre: t_ui("Inscription validée : {p0}", { p0: apprenant_serveur.matricule }),
            description: t_ui("{p0} {p1} ajouté(e) à {p2}.", {
              p0: apprenant_serveur.prenom,
              p1: apprenant_serveur.nom,
              p2: etablissement_actif.nom_court,
            }),
            variante: 'success',
          });
          return true;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Inscription refusée par le serveur"),
            description: err instanceof Error ? err.message : t_ui("Veuillez vérifier les champs saisis."),
            variante: 'error',
          });
          return false;
        }
      }

      definir_etat((precedent) => ({
        ...precedent,
        apprenants: [apprenant_enrichi, ...precedent.apprenants],
        inscriptions: [fiche_inscription, ...precedent.inscriptions],
        paiements: enregistrement_paiement
          ? [enregistrement_paiement, ...precedent.paiements]
          : precedent.paiements,
      }));
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: `Nouvelle inscription (${fiche_inscription.numero_inscription} · ${apprenant.matricule})`,
        cible: `${apprenant.prenom} ${apprenant.nom}`,
        categorie: 'ADMISSION',
      });
      ajouter_toast({
        titre: t_ui("Inscription validée : {p0}", { p0: apprenant.matricule }),
        description: t_ui("{p0} {p1} ajouté(e) à {p2}.", { p0: apprenant.prenom, p1: apprenant.nom, p2: etablissement_actif.nom_court }),
        variante: 'success',
      });
      return true;
    },
    [
      a_permission,
      etat.apprenants,
      etat.unites,
      etablissement_actif.id,
      etablissement_actif.statut,
      etablissement_actif.offre_saas,
      etablissement_actif.code,
      etablissement_actif.annee_academique,
      etablissement_actif.libelle_periode_courante,
      etablissement_actif.nom_court,
      ajouter_entree_audit,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const reinscrire_apprenant = useCallback(
    async (saisie: {
      id_apprenant: string;
      id_unite: string;
      libelle_niveau: string;
      annee_academique: string;
      libelle_periode: string;
      pourcentage_bourse: number;
      montant_brut_htg: number;
      montant_net_htg: number;
      pieces_fournies: string[];
      observations?: string;
      paiement_initial?: Omit<PaiementEnregistre, 'id' | 'id_etablissement'>;
    }): Promise<InscriptionApprenant | null> => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          description: t_ui("Vous n’avez pas les droits pour effectuer une réinscription."),
          variante: 'error',
        });
        return null;
      }
      const apprenant_cible = etat.apprenants.find(
        (a) => a.id === saisie.id_apprenant && a.id_etablissement === etablissement_actif.id
      );
      if (!apprenant_cible) return null;

      const aujourdhui = new Date().toISOString().slice(0, 10);
      const unite_cible = etat.unites.find((u) => u.id === saisie.id_unite);
      const fiche: InscriptionApprenant = {
        id: `ins-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
        id_apprenant: apprenant_cible.id,
        numero_inscription: `REINS-${etablissement_actif.code}-${new Date().getFullYear()}-${String(
          Math.floor(1000 + Math.random() * 8999)
        )}`,
        annee_academique: saisie.annee_academique,
        libelle_periode: saisie.libelle_periode,
        id_unite: saisie.id_unite,
        libelle_niveau: saisie.libelle_niveau,
        type_inscription: 'REINSCRIPTION',
        date_inscription: aujourdhui,
        statut_inscription: 'VALIDEE',
        montant_brut_htg: saisie.montant_brut_htg,
        pourcentage_bourse: saisie.pourcentage_bourse,
        montant_net_htg: saisie.montant_net_htg,
        pieces_fournies: saisie.pieces_fournies,
        observations: saisie.observations,
        cree_le: aujourdhui,
      };

      const paiement_cree: PaiementEnregistre | null =
        saisie.paiement_initial && saisie.paiement_initial.montant_htg > 0
          ? {
              ...saisie.paiement_initial,
              id: `pay-${Date.now()}`,
              id_etablissement: etablissement_actif.id,
            }
          : null;

      if (EST_MODE_BACKEND) {
        try {
          const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
          const fiche_serveur = await requete_api<InscriptionApprenant>(`${base}/inscriptions/`, {
            methode: 'POST',
            corps: {
              id: fiche.id,
              id_apprenant: apprenant_cible.id,
              numero_inscription: fiche.numero_inscription,
              annee_academique: fiche.annee_academique,
              libelle_periode: fiche.libelle_periode,
              id_unite: fiche.id_unite,
              libelle_niveau: fiche.libelle_niveau,
              type_inscription: fiche.type_inscription,
              date_inscription: fiche.date_inscription,
              statut_inscription: fiche.statut_inscription,
              pourcentage_bourse: fiche.pourcentage_bourse,
              pieces_fournies: fiche.pieces_fournies,
              observations: fiche.observations ?? '',
            },
            id_etablissement: etablissement_actif.id,
          });
          let paiement_serveur: PaiementEnregistre | null = null;
          if (paiement_cree) {
            paiement_serveur = await requete_api<PaiementEnregistre>(`${base}/paiements/`, {
              methode: 'POST',
              corps: {
                id: paiement_cree.id,
                id_apprenant: apprenant_cible.id,
                montant_htg: paiement_cree.montant_htg,
                mode_paiement: paiement_cree.mode_paiement,
                code_reference: paiement_cree.code_reference ?? '',
                libelle_compte_bancaire: paiement_cree.libelle_compte_bancaire ?? '',
                libelle: paiement_cree.libelle,
              },
              id_etablissement: etablissement_actif.id,
            });
          }
          const nouveau_du = fiche_serveur.montant_net_htg;
          const nouveau_paye = apprenant_cible.total_paye_htg + (paiement_serveur?.montant_htg ?? 0);
          const echeancier_maj = construire_echeancier_defaut(
            nouveau_du,
            nouveau_paye,
            aujourdhui,
            unite_cible?.frais_inscription_htg
          );
          const apprenant_serveur = await requete_api<Apprenant>(
            `${base}/apprenants/${encodeURIComponent(apprenant_cible.id)}/`,
            {
              methode: 'PATCH',
              corps: {
                statut: apprenant_cible.statut === 'DIPLOME' ? 'ACTIF' : apprenant_cible.statut,
                echeancier: echeancier_maj,
              },
              id_etablissement: etablissement_actif.id,
            }
          );

          definir_etat((precedent) => ({
            ...precedent,
            inscriptions: [fiche_serveur, ...precedent.inscriptions],
            paiements: paiement_serveur
              ? [paiement_serveur, ...precedent.paiements]
              : precedent.paiements,
            apprenants: precedent.apprenants.map((a) =>
              a.id === apprenant_cible.id
                ? { ...a, ...apprenant_serveur }
                : a
            ),
          }));
          ajouter_toast({
            titre: t_ui("Réinscription enregistrée : {p0}", { p0: fiche_serveur.numero_inscription }),
            description: t_ui("{p0} {p1} inscrit(e) en {p2}.", {
              p0: apprenant_cible.prenom,
              p1: apprenant_cible.nom,
              p2: saisie.libelle_niveau,
            }),
            variante: 'success',
          });
          return fiche_serveur;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Réinscription refusée"),
            description: err instanceof Error ? err.message : t_ui("Impossible d’enregistrer la réinscription."),
            variante: 'error',
          });
          return null;
        }
      }

      definir_etat((precedent) => ({
        ...precedent,
        inscriptions: [fiche, ...precedent.inscriptions],
        paiements: paiement_cree ? [paiement_cree, ...precedent.paiements] : precedent.paiements,
        apprenants: precedent.apprenants.map((a) => {
          if (a.id !== apprenant_cible.id) return a;
          const nouveau_du = a.total_du_htg + saisie.montant_net_htg;
          const nouveau_paye = a.total_paye_htg + (paiement_cree?.montant_htg ?? 0);
          const statut_paiement: Apprenant['statut_paiement'] =
            nouveau_paye >= nouveau_du
              ? 'A_JOUR'
              : nouveau_paye >= nouveau_du * 0.4
                ? 'PARTIEL'
                : 'EN_RETARD';
          return {
            ...a,
            id_unite: saisie.id_unite,
            libelle_niveau: saisie.libelle_niveau,
            pourcentage_bourse: saisie.pourcentage_bourse,
            statut: a.statut === 'DIPLOME' ? 'ACTIF' : a.statut,
            total_du_htg: nouveau_du,
            total_paye_htg: nouveau_paye,
            statut_paiement,
            echeancier: construire_echeancier_defaut(
              nouveau_du,
              nouveau_paye,
              aujourdhui,
              unite_cible?.frais_inscription_htg
            ),
          };
        }),
      }));

      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: `Réinscription (${fiche.numero_inscription})`,
        cible: `${apprenant_cible.matricule} · ${apprenant_cible.prenom} ${apprenant_cible.nom}`,
        categorie: 'ADMISSION',
      });
      ajouter_toast({
        titre: t_ui("Réinscription enregistrée : {p0}", { p0: fiche.numero_inscription }),
        description: t_ui("{p0} {p1} inscrit(e) en {p2}.", { p0: apprenant_cible.prenom, p1: apprenant_cible.nom, p2: saisie.libelle_niveau }),
        variante: 'success',
      });
      return fiche;
    },
    [
      a_permission,
      etat.apprenants,
      etat.unites,
      etablissement_actif.id,
      etablissement_actif.code,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_inscription = useCallback(
    (
      id_inscription: string,
      modifications_inscription: Partial<InscriptionApprenant>,
      modifications_apprenant?: Partial<Apprenant>
    ): boolean => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Action non autorisée"),
          description: t_ui("Permission « admissions:gerer » requise pour modifier une inscription."),
          variante: 'error',
        });
        return false;
      }
      const cible = etat.inscriptions.find(
        (i) => i.id === id_inscription && i.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;
      const aujourdhui = new Date().toISOString().slice(0, 10);

      definir_etat((precedent) => ({
        ...precedent,
        inscriptions: precedent.inscriptions.map((ins) =>
          ins.id === id_inscription
            ? { ...ins, ...modifications_inscription, modifie_le: aujourdhui }
            : ins
        ),
        apprenants: modifications_apprenant
          ? precedent.apprenants.map((a) => {
              if (a.id !== cible.id_apprenant) return a;
              const fusion = { ...a, ...modifications_apprenant };
              const nouveau_du =
                modifications_inscription.montant_net_htg !== undefined
                  ? Math.max(
                      0,
                      a.total_du_htg - cible.montant_net_htg + modifications_inscription.montant_net_htg
                    )
                  : fusion.total_du_htg;
              const statut_paiement: Apprenant['statut_paiement'] =
                fusion.total_paye_htg >= nouveau_du
                  ? 'A_JOUR'
                  : fusion.total_paye_htg >= nouveau_du * 0.4
                    ? 'PARTIEL'
                    : 'EN_RETARD';
              return { ...fusion, total_du_htg: nouveau_du, statut_paiement };
            })
          : precedent.apprenants,
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        const {
          id_etablissement: _ig1,
          montant_brut_htg: _ig2,
          montant_net_htg: _ig3,
          cree_le: _ig4,
          modifie_le: _ig5,
          ...corps_ins
        } = modifications_inscription;
        void executer_mutation_api(
          async () => {
            const ins_serveur = await requete_api<InscriptionApprenant>(
              `${base}/inscriptions/${encodeURIComponent(id_inscription)}/`,
              {
                methode: 'PATCH',
                corps: corps_ins,
                id_etablissement: etablissement_actif.id,
              }
            );
            let app_serveur: Apprenant | null = null;
            if (modifications_apprenant && Object.keys(modifications_apprenant).length > 0) {
              const {
                id_etablissement: _a1,
                total_paye_htg: _a2,
                statut_paiement: _a3,
                moyenne_generale: _a4,
                taux_assiduite: _a5,
                ...corps_app
              } = modifications_apprenant;
              app_serveur = await requete_api<Apprenant>(
                `${base}/apprenants/${encodeURIComponent(cible.id_apprenant)}/`,
                {
                  methode: 'PATCH',
                  corps: corps_app,
                  id_etablissement: etablissement_actif.id,
                }
              );
            } else {
              app_serveur = await requete_api<Apprenant>(
                `${base}/apprenants/${encodeURIComponent(cible.id_apprenant)}/`,
                { id_etablissement: etablissement_actif.id }
              );
            }
            return { ins_serveur, app_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ ins_serveur, app_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                inscriptions: precedent.inscriptions.map((ins) =>
                  ins.id === id_inscription ? { ...ins, ...ins_serveur } : ins
                ),
                apprenants: app_serveur
                  ? precedent.apprenants.map((a) =>
                      a.id === cible.id_apprenant ? { ...a, ...app_serveur } : a
                    )
                  : precedent.apprenants,
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Modification inscription ${cible.numero_inscription}`,
          cible: cible.id_apprenant,
          categorie: 'ADMISSION',
        });
      }
      ajouter_toast({
        titre: t_ui("Inscription {p0} mise à jour", { p0: cible.numero_inscription }),
        description: t_ui("Les données administratives et du dossier ont été synchronisées."),
        variante: 'success',
      });
      return true;
    },
    [
      a_permission,
      etat.inscriptions,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const annuler_inscription = useCallback(
    (id_inscription: string, motif: string): boolean => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({ titre: t_ui("Action non autorisée"), variante: 'error' });
        return false;
      }
      const cible = etat.inscriptions.find(
        (i) => i.id === id_inscription && i.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const motif_final = motif.trim() || 'Annulation administrative';
      definir_etat((precedent) => ({
        ...precedent,
        inscriptions: precedent.inscriptions.map((ins) =>
          ins.id === id_inscription
            ? {
                ...ins,
                statut_inscription: 'ANNULEE' as StatutInscription,
                motif_statut: motif_final,
                modifie_le: aujourdhui,
              }
            : ins
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inscriptions/${encodeURIComponent(id_inscription)}/annuler/`,
              {
                methode: 'POST',
                corps: { motif_statut: motif_final },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Annulation inscription ${cible.numero_inscription}`,
          cible: motif || cible.id_apprenant,
          categorie: 'ADMISSION',
        });
      }
      ajouter_toast({
        titre: t_ui("Inscription {p0} annulée", { p0: cible.numero_inscription }),
        description: t_ui("Le dossier apprenant et l’historique financier restent conservés."),
        variante: 'warning',
      });
      return true;
    },
    [
      a_permission,
      etat.inscriptions,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const archiver_inscription = useCallback(
    (id_inscription: string, motif?: string): boolean => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({ titre: t_ui("Action non autorisée"), variante: 'error' });
        return false;
      }
      const cible = etat.inscriptions.find(
        (i) => i.id === id_inscription && i.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const motif_final = motif?.trim() || 'Archivée';
      definir_etat((precedent) => ({
        ...precedent,
        inscriptions: precedent.inscriptions.map((ins) =>
          ins.id === id_inscription
            ? {
                ...ins,
                statut_inscription: 'ARCHIVEE' as StatutInscription,
                motif_statut: motif_final,
                modifie_le: aujourdhui,
              }
            : ins
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inscriptions/${encodeURIComponent(id_inscription)}/archiver/`,
              {
                methode: 'POST',
                corps: { motif_statut: motif_final },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Archivage inscription ${cible.numero_inscription}`,
          cible: cible.id_apprenant,
          categorie: 'ADMISSION',
        });
      }
      ajouter_toast({
        titre: t_ui("Inscription {p0} archivée", { p0: cible.numero_inscription }),
        variante: 'info',
      });
      return true;
    },
    [
      a_permission,
      etat.inscriptions,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const supprimer_inscription = useCallback(
    (id_inscription: string): boolean => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Suppression refusée"),
          description: t_ui("Seuls les profils autorisés (Admissions / Direction) peuvent supprimer une inscription."),
          variante: 'error',
        });
        return false;
      }
      const cible = etat.inscriptions.find(
        (i) => i.id === id_inscription && i.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;

      // Suppression de la fiche d'inscription UNIQUEMENT : préserve le dossier Apprenant,
      // les paiements historiques, les notes et les documents officiels émis.
      definir_etat((precedent) => ({
        ...precedent,
        inscriptions: precedent.inscriptions.filter((ins) => ins.id !== id_inscription),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inscriptions/${encodeURIComponent(id_inscription)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Suppression définitive inscription ${cible.numero_inscription} (dossier & paiements préservés)`,
          cible: cible.id_apprenant,
          categorie: 'ADMISSION',
        });
      }
      ajouter_toast({
        titre: t_ui("Inscription {p0} supprimée", { p0: cible.numero_inscription }),
        description: t_ui("Le dossier apprenant et l’historique financier/académique ont été préservés."),
        variante: 'warning',
      });
      return true;
    },
    [
      a_permission,
      etat.inscriptions,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const inscrire_apprenants_lot = useCallback(
    (nouveaux_apprenants: Apprenant[]) => {
      if (!a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          variante: 'error',
        });
        return;
      }
      const def_forfait = obtenir_definition_forfait(
        etablissement_actif.offre_saas,
        undefined,
        etat.configuration_plateforme.tarifs_forfaits_usd
      );
      const nb_actuels = etat.apprenants.filter(
        (a) => a.id_etablissement === etablissement_actif.id
      ).length;
      if (
        def_forfait.quota_apprenants !== null &&
        nb_actuels + nouveaux_apprenants.length > def_forfait.quota_apprenants
      ) {
        ajouter_toast({
          titre: t_ui("Quota SaaS dépassé"),
          description: t_ui("Le forfait {p0} est limité à {p1} apprenants.", {
            p0: etablissement_actif.offre_saas,
            p1: def_forfait.quota_apprenants,
          }),
          variante: 'warning',
        });
        return;
      }
      const enrichis = nouveaux_apprenants.map((a) => ({
        ...a,
        id_etablissement: etablissement_actif.id,
        echeancier:
          a.echeancier && a.echeancier.length > 0
            ? a.echeancier
            : construire_echeancier_defaut(
                a.total_du_htg,
                a.total_paye_htg,
                a.date_inscription
              ),
      }));
      const inscriptions_lot = construire_inscriptions_initiales(
        enrichis,
        etat.unites,
        etat.etablissements
      );
      definir_etat((precedent) => ({
        ...precedent,
        apprenants: [...enrichis, ...precedent.apprenants],
        inscriptions: [...inscriptions_lot, ...precedent.inscriptions],
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            for (const a of enrichis) {
              await requete_api(`${base}/apprenants/`, {
                methode: 'POST',
                corps: {
                  ...a,
                  courriel: a.courriel ?? '',
                  adresse: a.adresse ?? '',
                  lieu_naissance: a.lieu_naissance ?? '',
                  nationalite: a.nationalite ?? '',
                  reference_visa_passeport: a.reference_visa_passeport ?? '',
                  entreprise_stage: a.entreprise_stage ?? '',
                  url_photo: a.url_photo ?? '',
                },
                id_etablissement: etablissement_actif.id,
              });
              const ins = inscriptions_lot.find((i) => i.id_apprenant === a.id);
              if (ins) {
                await requete_api(`${base}/inscriptions/`, {
                  methode: 'POST',
                  corps: {
                    ...ins,
                    observations: ins.observations ?? '',
                    motif_statut: ins.motif_statut ?? '',
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
            }
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Import par lot (${nouveaux_apprenants.length} dossiers)`,
          cible: etablissement_actif.nom_court,
          categorie: 'ADMISSION',
        });
      }
      ajouter_toast({
        titre: t_ui("{p0} dossiers importés", { p0: nouveaux_apprenants.length }),
        description: t_ui("La liste des apprenants a été mise à jour."),
        variante: 'success',
      });
    },
    [
      a_permission,
      etat.apprenants,
      etat.unites,
      etat.configuration_plateforme.tarifs_forfaits_usd,
      etat.etablissements,
      etablissement_actif.id,
      etablissement_actif.offre_saas,
      etablissement_actif.nom_court,
      executer_mutation_api,
      ajouter_entree_audit,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_apprenant = useCallback(
    (id_apprenant: string, modifications: Partial<Apprenant>) => {
      if (!a_permission('apprenants:gerer') && !a_permission('admissions:gerer')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          variante: 'error',
        });
        return;
      }
      const {
        id_etablissement: _ignorer,
        total_paye_htg: _tp,
        statut_paiement: _sp,
        moyenne_generale: _mg,
        taux_assiduite: _ta,
        ...modifs_sures
      } = modifications;
      definir_etat((precedent) => ({
        ...precedent,
        apprenants: precedent.apprenants.map((a) =>
          a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
            ? { ...a, ...modifications, id_etablissement: a.id_etablissement }
            : a
        ),
      }));
      if (EST_MODE_BACKEND && Object.keys(modifs_sures).length > 0) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/apprenants/${encodeURIComponent(id_apprenant)}/`,
              {
                methode: 'PATCH',
                corps: modifs_sures,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({
        titre: t_ui("Fiche mise à jour"),
        variante: 'success',
      });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const encaisser_paiement = useCallback(
    async (
      id_apprenant: string,
      montant_htg: number,
      mode_paiement: PaiementEnregistre['mode_paiement'],
      libelle: string,
      code_reference?: string,
      libelle_compte_bancaire?: string
    ): Promise<PaiementEnregistre | null> => {
      if (!a_permission('finances:encaisser')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          description: t_ui("Seuls les profils autorisés en caisse/économat peuvent encaisser."),
          variante: 'error',
        });
        return null;
      }
      if (!Number.isFinite(montant_htg) || montant_htg <= 0) {
        ajouter_toast({
          titre: t_ui("Montant invalide"),
          description: t_ui("Le montant encaissé doit être strictement positif."),
          variante: 'warning',
        });
        return null;
      }
      const apprenant_cible = etat.apprenants.find(
        (a) => a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
      );
      if (!apprenant_cible) {
        ajouter_toast({
          titre: t_ui("Dossier introuvable dans cet établissement"),
          variante: 'error',
        });
        return null;
      }
      const solde_restant = Math.max(0, apprenant_cible.total_du_htg - apprenant_cible.total_paye_htg);
      if (apprenant_cible.total_du_htg > 0 && montant_htg > solde_restant + 0.01) {
        ajouter_toast({
          titre: t_ui("Montant supérieur au solde dû"),
          variante: 'warning',
        });
        return null;
      }

      const numero_recu = `REC-${etablissement_actif.code}-${new Date().getFullYear()}-${String(
        Math.floor(1000 + Math.random() * 8999)
      )}`;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const enregistrement: PaiementEnregistre = {
        id: `pay-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        numero_recu,
        id_apprenant,
        montant_htg,
        mode_paiement,
        code_reference: code_reference?.trim() || undefined,
        libelle_compte_bancaire: libelle_compte_bancaire?.trim() || undefined,
        libelle,
        paye_le: aujourdhui,
        encaisse_par: utilisateur_actif.nom_complet,
        statut: 'VALIDE',
      };

      let paiement_final = enregistrement;

      if (EST_MODE_BACKEND) {
        try {
          const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
          paiement_final = await requete_api<PaiementEnregistre>(`${base}/paiements/`, {
            methode: 'POST',
            corps: {
              id: enregistrement.id,
              id_apprenant,
              montant_htg,
              mode_paiement,
              code_reference: enregistrement.code_reference ?? '',
              libelle_compte_bancaire: enregistrement.libelle_compte_bancaire ?? '',
              libelle,
            },
            id_etablissement: etablissement_actif.id,
          });
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Encaissement refusé"),
            description: err instanceof Error ? err.message : t_ui("Erreur serveur lors de l’encaissement."),
            variante: 'error',
          });
          return null;
        }
      }

      const nouveau_paye_calc = apprenant_cible.total_paye_htg + paiement_final.montant_htg;
      const statut_paiement_calc: Apprenant['statut_paiement'] =
        nouveau_paye_calc >= apprenant_cible.total_du_htg
          ? 'A_JOUR'
          : nouveau_paye_calc >= apprenant_cible.total_du_htg * 0.4
            ? 'PARTIEL'
            : 'EN_RETARD';
      const unite_cible = etat.unites.find((u) => u.id === apprenant_cible.id_unite);
      const tranches_base =
        apprenant_cible.echeancier && apprenant_cible.echeancier.length > 0
          ? apprenant_cible.echeancier
          : construire_echeancier_defaut(
              apprenant_cible.total_du_htg,
              apprenant_cible.total_paye_htg,
              apprenant_cible.date_inscription,
              unite_cible?.frais_inscription_htg
            );
      const echeancier_mis_a_jour = recalculer_repartition_echeancier(
        tranches_base,
        nouveau_paye_calc
      );

      let apprenant_serveur: Apprenant | null = null;
      if (EST_MODE_BACKEND) {
        try {
          apprenant_serveur = await requete_api<Apprenant>(
            `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/apprenants/${encodeURIComponent(apprenant_cible.id)}/`,
            {
              methode: 'PATCH',
              corps: { echeancier: echeancier_mis_a_jour },
              id_etablissement: etablissement_actif.id,
            }
          );
        } catch {
          void rafraichir_donnees_etablissement_courant(etablissement_actif.id);
        }
      }

      definir_etat((precedent) => ({
        ...precedent,
        paiements: [paiement_final, ...precedent.paiements],
        apprenants: precedent.apprenants.map((a) => {
          if (a.id !== id_apprenant || a.id_etablissement !== etablissement_actif.id) return a;
          if (apprenant_serveur) {
            return { ...a, ...apprenant_serveur };
          }
          return {
            ...a,
            total_paye_htg: nouveau_paye_calc,
            statut_paiement: statut_paiement_calc,
            echeancier: echeancier_mis_a_jour,
          };
        }),
      }));

      const montant_formate = formater_montant(
        paiement_final.montant_htg,
        etablissement_actif.devise_defaut,
        etablissement_actif.taux_change_usd
      );
      if (!EST_MODE_BACKEND) {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Encaissement ${mode_paiement} (${montant_formate})`,
          cible: `${apprenant_cible.matricule} · ${apprenant_cible.prenom} ${apprenant_cible.nom}`,
          categorie: 'FINANCE',
        });
      }
      ajouter_toast({
        titre: t_ui('Reçu {p0} émis', { p0: paiement_final.numero_recu }),
        description: t_ui('{p0} encaissés ({p1}).', {
          p0: montant_formate,
          p1: traduire_mode_paiement(mode_paiement, obtenir_langue_globale()),
        }),
        variante: 'success',
      });
      return paiement_final;
    },
    [
      a_permission,
      etablissement_actif.id,
      etablissement_actif.code,
      etablissement_actif.devise_defaut,
      etablissement_actif.taux_change_usd,
      utilisateur_actif.nom_complet,
      id_role_actif,
      etat.apprenants,
      etat.unites,
      rafraichir_donnees_etablissement_courant,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const declarer_paiement_portail = useCallback(
    (
      id_apprenant: string,
      montant_htg: number,
      mode_paiement: PaiementEnregistre['mode_paiement'],
      code_reference: string
    ): boolean => {
      if (!Number.isFinite(montant_htg) || montant_htg <= 0 || !code_reference.trim()) {
        ajouter_toast({
          titre: t_ui("Déclaration incomplète"),
          description: t_ui("Indiquez un montant positif et une référence de transaction valide."),
          variante: 'warning',
        });
        return false;
      }
      const apprenant_cible = etat.apprenants.find(
        (a) => a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
      );
      if (!apprenant_cible) return false;

      if (id_role_actif === 'APPRENANT' || id_role_actif === 'PARENT') {
        const autorise =
          Boolean(utilisateur_actif.ids_apprenants_lies?.includes(apprenant_cible.id)) ||
          (apprenant_cible.courriel ?? '').toLowerCase() === utilisateur_actif.courriel.toLowerCase();
        if (!autorise) {
          ajouter_toast({ titre: t_ui("Accès non autorisé"), variante: 'error' });
          return false;
        }
      }

      const montant_formate = formater_montant(
        montant_htg,
        etablissement_actif.devise_defaut,
        etablissement_actif.taux_change_usd
      );
      const maintenant_iso = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const notif_locale: NotificationSysteme = {
        id: `notif-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        titre: `Référence paiement portail : ${apprenant_cible.matricule}`,
        description: `${montant_formate} · ${mode_paiement} · Réf. ${code_reference.trim()} (à rapprocher par l’Économat)`,
        severite: 'info',
        cree_le: maintenant_iso,
        lue: false,
        route_cible: 'finances',
      };
      definir_notifications((precedent) => [notif_locale, ...precedent]);

      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<{ notification: NotificationSysteme }>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/paiements/declarer-portail/`,
              {
                methode: 'POST',
                corps: {
                  id_apprenant,
                  montant_htg,
                  mode_paiement,
                  code_reference: code_reference.trim(),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            onSuccess: (res) => {
              if (res?.notification) {
                definir_notifications((precedent) => [
                  res.notification,
                  ...precedent.filter((n) => n.id !== notif_locale.id),
                ]);
              }
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Déclaration portail en attente (${montant_formate})`,
          cible: `${apprenant_cible.matricule} · Réf ${code_reference.trim()}`,
          categorie: 'FINANCE',
        });
      }
      ajouter_toast({
        titre: t_ui("Référence transmise à l’Économat"),
        description: t_ui("Votre justificatif sera crédité sur le dossier après rapprochement comptable."),
        variante: 'success',
      });
      return true;
    },
    [
      etat.apprenants,
      etablissement_actif.id,
      etablissement_actif.devise_defaut,
      etablissement_actif.taux_change_usd,
      id_role_actif,
      utilisateur_actif.ids_apprenants_lies,
      utilisateur_actif.courriel,
      utilisateur_actif.nom_complet,
      executer_mutation_api,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const annuler_paiement = useCallback(
    (id_paiement: string, motif: string) => {
      if (!a_permission('finances:gerer')) {
        ajouter_toast({
          titre: t_ui("Permission requise"),
          variante: 'error',
        });
        return;
      }
      const paiement_cible = etat.paiements.find(
        (p) => p.id === id_paiement && p.id_etablissement === etablissement_actif.id
      );
      if (!paiement_cible || paiement_cible.statut === 'ANNULE') return;

      const motif_propre = motif.trim();
      const apprenant_cible = etat.apprenants.find(
        (a) => a.id === paiement_cible.id_apprenant && a.id_etablissement === etablissement_actif.id
      );
      let echeancier_maj_cible: Apprenant['echeancier'] | undefined;
      if (apprenant_cible) {
        const nouveau_paye = Math.max(0, apprenant_cible.total_paye_htg - paiement_cible.montant_htg);
        const unite = etat.unites.find((u) => u.id === apprenant_cible.id_unite);
        const tranches_base =
          apprenant_cible.echeancier && apprenant_cible.echeancier.length > 0
            ? apprenant_cible.echeancier
            : construire_echeancier_defaut(
                apprenant_cible.total_du_htg,
                apprenant_cible.total_paye_htg,
                apprenant_cible.date_inscription,
                unite?.frais_inscription_htg
              );
        echeancier_maj_cible = recalculer_repartition_echeancier(tranches_base, nouveau_paye);
      }

      definir_etat((precedent) => ({
        ...precedent,
        paiements: precedent.paiements.map((p) =>
          p.id === id_paiement
            ? {
                ...p,
                statut: 'ANNULE',
                libelle: motif_propre ? `${p.libelle} [ANNULÉ : ${motif_propre}]` : p.libelle,
              }
            : p
        ),
        apprenants: precedent.apprenants.map((a) => {
          if (a.id !== paiement_cible.id_apprenant || a.id_etablissement !== etablissement_actif.id) {
            return a;
          }
          const nouveau_paye = Math.max(0, a.total_paye_htg - paiement_cible.montant_htg);
          const statut_paiement: Apprenant['statut_paiement'] =
            nouveau_paye >= a.total_du_htg
              ? 'A_JOUR'
              : nouveau_paye >= a.total_du_htg * 0.4
                ? 'PARTIEL'
                : 'EN_RETARD';
          const unite = precedent.unites.find((u) => u.id === a.id_unite);
          const tranches_base =
            a.echeancier && a.echeancier.length > 0
              ? a.echeancier
              : construire_echeancier_defaut(
                  a.total_du_htg,
                  a.total_paye_htg,
                  a.date_inscription,
                  unite?.frais_inscription_htg
                );
          const echeancier_mis_a_jour = recalculer_repartition_echeancier(
            tranches_base,
            nouveau_paye
          );
          return {
            ...a,
            total_paye_htg: nouveau_paye,
            statut_paiement,
            echeancier: echeancier_mis_a_jour,
          };
        }),
      }));

      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const paiement_serveur = await requete_api<PaiementEnregistre>(
              `${base}/paiements/${encodeURIComponent(id_paiement)}/annuler/`,
              {
                methode: 'POST',
                corps: { motif: motif_propre },
                id_etablissement: etablissement_actif.id,
              }
            );
            const apprenant_serveur = apprenant_cible
              ? await requete_api<Apprenant>(
                  `${base}/apprenants/${encodeURIComponent(apprenant_cible.id)}/`,
                  {
                    methode: 'PATCH',
                    corps: { echeancier: echeancier_maj_cible },
                    id_etablissement: etablissement_actif.id,
                  }
                )
              : await requete_api<Apprenant>(
                  `${base}/apprenants/${encodeURIComponent(paiement_cible.id_apprenant)}/`,
                  { id_etablissement: etablissement_actif.id }
                ).catch(() => null);
            return { paiement_serveur, apprenant_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ paiement_serveur, apprenant_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                paiements: precedent.paiements.map((p) =>
                  p.id === id_paiement ? { ...p, ...paiement_serveur } : p
                ),
                apprenants: apprenant_serveur
                  ? precedent.apprenants.map((a) =>
                      a.id === paiement_cible.id_apprenant ? { ...a, ...apprenant_serveur } : a
                    )
                  : precedent.apprenants,
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Annulation reçu ${paiement_cible.numero_recu}`,
          cible: motif_propre || paiement_cible.numero_recu,
          categorie: 'FINANCE',
        });
      }
      ajouter_toast({
        titre: t_ui("Reçu {p0} annulé", { p0: paiement_cible.numero_recu }),
        description: t_ui("Le solde apprenant et le journal d’audit ont été ajustés."),
        variante: 'warning',
      });
    },
    [
      a_permission,
      etat.paiements,
      etat.apprenants,
      etat.unites,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const enregistrer_note = useCallback(
    (entree: Omit<NoteEvaluation, 'id' | 'id_etablissement'>) => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description:
            t_ui("La saisie des notes est réservée aux rôles Enseignant ou Direction des études (séparation SaaS)."),
          variante: 'error',
        });
        return;
      }
      const est_en_ligne = navigateur_en_ligne && !hors_ligne_simule;
      const nouvelle_note: NoteEvaluation = {
        ...entree,
        id: `gr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };

      definir_etat((precedent) => {
        const notes_mises_a_jour = [nouvelle_note, ...precedent.notes];
        const notes_apprenant = notes_mises_a_jour.filter(
          (n) => n.id_apprenant === entree.id_apprenant
        );
        const moyenne =
          notes_apprenant.length > 0
            ? Number(
                (
                  notes_apprenant.reduce((s, n) => s + n.note, 0) / notes_apprenant.length
                ).toFixed(etablissement_actif.echelle_notation === 100 ? 0 : 2)
              )
            : undefined;
        return {
          ...precedent,
          notes: notes_mises_a_jour,
          apprenants: precedent.apprenants.map((a) =>
            a.id === entree.id_apprenant && moyenne !== undefined
              ? { ...a, moyenne_generale: moyenne }
              : a
          ),
          file_hors_ligne: est_en_ligne
            ? precedent.file_hors_ligne
            : [
                {
                  id: `off-${Date.now()}`,
                  id_etablissement: etablissement_actif.id,
                  type_action: 'NOTE',
                  resume: `Note ${entree.note}/${entree.note_maximale} (${entree.type_evaluation})`,
                  charge_utile: nouvelle_note,
                  cree_le: new Date().toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                },
                ...precedent.file_hors_ligne,
              ],
        };
      });

      if (est_en_ligne && EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const note_serveur = await requete_api<NoteEvaluation>(`${base}/notes/`, {
              methode: 'POST',
              corps: {
                id: nouvelle_note.id,
                id_apprenant: nouvelle_note.id_apprenant,
                id_element: nouvelle_note.id_element,
                libelle_periode: nouvelle_note.libelle_periode,
                type_evaluation: nouvelle_note.type_evaluation,
                note: nouvelle_note.note,
                note_maximale: nouvelle_note.note_maximale,
              },
              id_etablissement: etablissement_actif.id,
            });
            const apprenant_serveur = await requete_api<Apprenant>(
              `${base}/apprenants/${encodeURIComponent(nouvelle_note.id_apprenant)}/`,
              { id_etablissement: etablissement_actif.id }
            ).catch(() => null);
            return { note_serveur, apprenant_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ note_serveur, apprenant_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                notes: precedent.notes.map((n) =>
                  n.id === nouvelle_note.id ? { ...n, ...note_serveur } : n
                ),
                apprenants: apprenant_serveur
                  ? precedent.apprenants.map((a) =>
                      a.id === nouvelle_note.id_apprenant ? { ...a, ...apprenant_serveur } : a
                    )
                  : precedent.apprenants,
              }));
            },
          }
        );
      }

      ajouter_toast({
        titre: est_en_ligne ? t_ui("Note enregistrée") : t_ui("Note mise en file hors-ligne"),
        description: est_en_ligne
          ? t_ui("{p0}/{p1} ajoutée au relevé.", { p0: entree.note, p1: entree.note_maximale })
          : t_ui("Sera synchronisée automatiquement au retour de la connexion."),
        variante: est_en_ligne ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      etablissement_actif.echelle_notation,
      navigateur_en_ligne,
      hors_ligne_simule,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const modifier_note = useCallback(
    (id_note: string, modifications: Partial<NoteEvaluation>): boolean => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Action pédagogique réservée"), variante: 'error' });
        return false;
      }
      const cible = etat.notes.find(
        (n) => n.id === id_note && n.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;
      if (cible.verrouillee) {
        ajouter_toast({
          titre: t_ui("Note verrouillée"),
          description: t_ui("Déverrouillez la période avant de modifier cette note."),
          variante: 'warning',
        });
        return false;
      }
      definir_etat((precedent) => {
        const notes_maj = precedent.notes.map((n) =>
          n.id === id_note ? { ...n, ...modifications } : n
        );
        const notes_app = notes_maj.filter(
          (n) => n.id_apprenant === cible.id_apprenant && n.id_etablissement === etablissement_actif.id
        );
        const moyenne =
          notes_app.length > 0
            ? Number(
                (notes_app.reduce((s, n) => s + n.note, 0) / notes_app.length).toFixed(
                  etablissement_actif.echelle_notation === 100 ? 0 : 2
                )
              )
            : undefined;
        return {
          ...precedent,
          notes: notes_maj,
          apprenants: precedent.apprenants.map((a) =>
            a.id === cible.id_apprenant && moyenne !== undefined
              ? { ...a, moyenne_generale: moyenne }
              : a
          ),
        };
      });
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        const {
          id_etablissement: _ig1,
          verrouillee: _ig2,
          enregistree_le: _ig3,
          ...corps_note
        } = modifications;
        void executer_mutation_api(
          async () => {
            const note_serveur = await requete_api<NoteEvaluation>(
              `${base}/notes/${encodeURIComponent(id_note)}/`,
              {
                methode: 'PATCH',
                corps: corps_note,
                id_etablissement: etablissement_actif.id,
              }
            );
            const apprenant_serveur = await requete_api<Apprenant>(
              `${base}/apprenants/${encodeURIComponent(cible.id_apprenant)}/`,
              { id_etablissement: etablissement_actif.id }
            ).catch(() => null);
            return { note_serveur, apprenant_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ note_serveur, apprenant_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                notes: precedent.notes.map((n) => (n.id === id_note ? { ...n, ...note_serveur } : n)),
                apprenants: apprenant_serveur
                  ? precedent.apprenants.map((a) =>
                      a.id === cible.id_apprenant ? { ...a, ...apprenant_serveur } : a
                    )
                  : precedent.apprenants,
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Note modifiée"), variante: 'success' });
      return true;
    },
    [
      a_permission,
      id_role_actif,
      etat.notes,
      etablissement_actif.id,
      etablissement_actif.echelle_notation,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const supprimer_note = useCallback(
    (id_note: string): boolean => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Action pédagogique réservée"), variante: 'error' });
        return false;
      }
      const cible = etat.notes.find(
        (n) => n.id === id_note && n.id_etablissement === etablissement_actif.id
      );
      if (!cible) return false;
      if (cible.verrouillee) {
        ajouter_toast({
          titre: t_ui("Note verrouillée"),
          description: t_ui("Impossible de supprimer une note d’une période verrouillée."),
          variante: 'warning',
        });
        return false;
      }
      definir_etat((precedent) => {
        const notes_maj = precedent.notes.filter((n) => n.id !== id_note);
        const notes_app = notes_maj.filter(
          (n) => n.id_apprenant === cible.id_apprenant && n.id_etablissement === etablissement_actif.id
        );
        const moyenne =
          notes_app.length > 0
            ? Number(
                (notes_app.reduce((s, n) => s + n.note, 0) / notes_app.length).toFixed(
                  etablissement_actif.echelle_notation === 100 ? 0 : 2
                )
              )
            : 0;
        return {
          ...precedent,
          notes: notes_maj,
          apprenants: precedent.apprenants.map((a) =>
            a.id === cible.id_apprenant ? { ...a, moyenne_generale: moyenne } : a
          ),
        };
      });
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            await requete_api(`${base}/notes/${encodeURIComponent(id_note)}/`, {
              methode: 'DELETE',
              id_etablissement: etablissement_actif.id,
            });
            return requete_api<Apprenant>(
              `${base}/apprenants/${encodeURIComponent(cible.id_apprenant)}/`,
              { id_etablissement: etablissement_actif.id }
            ).catch(() => null);
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (apprenant_serveur) => {
              if (!apprenant_serveur) return;
              definir_etat((precedent) => ({
                ...precedent,
                apprenants: precedent.apprenants.map((a) =>
                  a.id === cible.id_apprenant ? { ...a, ...apprenant_serveur } : a
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Note supprimée"), variante: 'info' });
      return true;
    },
    [
      a_permission,
      id_role_actif,
      etat.notes,
      etablissement_actif.id,
      etablissement_actif.echelle_notation,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const basculer_verrouillage_notes_element = useCallback(
    (id_element: string, libelle_periode: string, verrouillee: boolean) => {
      if (!a_permission('pedagogie:verrouiller') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description:
            t_ui("Le verrouillage des périodes est réservé à la Direction ou à la Direction des études."),
          variante: 'error',
        });
        return;
      }
      if (EST_MODE_BACKEND && !verrouillee) {
        ajouter_toast({
          titre: t_ui("Verrouillage définitif sur le serveur"),
          description: t_ui("Pour des raisons de sécurité académique, les notes verrouillées sur le serveur ne peuvent pas être déverrouillées."),
          variante: 'warning',
        });
        return;
      }
      const notes_cibles = etat.notes.filter(
        (n) =>
          n.id_etablissement === etablissement_actif.id &&
          n.id_element === id_element &&
          n.libelle_periode === libelle_periode &&
          !n.verrouillee
      );
      definir_etat((precedent) => ({
        ...precedent,
        notes: precedent.notes.map((n) =>
          n.id_etablissement === etablissement_actif.id &&
          n.id_element === id_element &&
          n.libelle_periode === libelle_periode
            ? { ...n, verrouillee }
            : n
        ),
      }));
      if (EST_MODE_BACKEND) {
        if (notes_cibles.length > 0) {
          void executer_mutation_api(
            async () => {
              const maj_notes: NoteEvaluation[] = [];
              for (const n of notes_cibles) {
                const res = await requete_api<NoteEvaluation>(
                  `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/notes/${encodeURIComponent(n.id)}/verrouiller/`,
                  { methode: 'POST', corps: {}, id_etablissement: etablissement_actif.id }
                );
                maj_notes.push(res);
              }
              return maj_notes;
            },
            {
              id_etablissement_repli: etablissement_actif.id,
              onSuccess: (maj_notes) => {
                const carte = new Map(maj_notes.map((m) => [m.id, m]));
                definir_etat((precedent) => ({
                  ...precedent,
                  notes: precedent.notes.map((n) => {
                    const srv = carte.get(n.id);
                    return srv ? { ...n, ...srv } : n;
                  }),
                }));
              },
            }
          );
        }
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `${verrouillee ? 'Verrouillage' : 'Déverrouillage'} des notes`,
          cible: `${id_element} · ${libelle_periode}`,
          categorie: 'PEDAGOGIE',
        });
      }
      ajouter_toast({
        titre: verrouillee ? t_ui("Notes verrouillées") : t_ui("Notes déverrouillées"),
        variante: 'info',
      });
    },
    [
      a_permission,
      etat.notes,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const enregistrer_presences_lot = useCallback(
    (entrees: Omit<PresenceEnregistree, 'id' | 'id_etablissement'>[]) => {
      if (!a_permission('pedagogie:appel') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description:
            t_ui("La feuille d’appel numérique est réservée aux rôles Enseignant ou Direction des études."),
          variante: 'error',
        });
        return;
      }
      const est_en_ligne = navigateur_en_ligne && !hors_ligne_simule;
      const horodatees: PresenceEnregistree[] = entrees.map((e, index) => ({
        ...e,
        id: `att-${Date.now()}-${index}`,
        id_etablissement: etablissement_actif.id,
      }));

      definir_etat((precedent) => ({
        ...precedent,
        presences: [...horodatees, ...precedent.presences],
        file_hors_ligne: est_en_ligne
          ? precedent.file_hors_ligne
          : [
              {
                id: `off-${Date.now()}`,
                id_etablissement: etablissement_actif.id,
                type_action: 'PRESENCE',
                resume: `Feuille d’appel (${horodatees.length} statuts · ${horodatees[0]?.date ?? ''})`,
                charge_utile: horodatees,
                cree_le: new Date().toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              },
              ...precedent.file_hors_ligne,
            ],
      }));

      if (est_en_ligne && EST_MODE_BACKEND && horodatees.length > 0) {
        void executer_mutation_api(
          async () => {
            const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
            const presences_serveur: Array<{ temp_id: string; dto: PresenceEnregistree }> = [];
            for (const p of horodatees) {
              const dto = await requete_api<PresenceEnregistree>(`${base}/presences/`, {
                methode: 'POST',
                corps: {
                  id: p.id,
                  id_apprenant: p.id_apprenant,
                  id_unite: p.id_unite,
                  date: p.date,
                  statut: p.statut,
                  observation: p.observation ?? '',
                },
                id_etablissement: etablissement_actif.id,
              });
              presences_serveur.push({ temp_id: p.id, dto });
            }
            const ids_apprenants = Array.from(new Set(horodatees.map((p) => p.id_apprenant)));
            const apprenants_serveur = (
              await Promise.all(
                ids_apprenants.map((id_app) =>
                  requete_api<Apprenant>(`${base}/apprenants/${encodeURIComponent(id_app)}/`, {
                    id_etablissement: etablissement_actif.id,
                  }).catch(() => null)
                )
              )
            ).filter((a): a is Apprenant => Boolean(a));
            return { presences_serveur, apprenants_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ presences_serveur, apprenants_serveur }) => {
              const carte_pres = new Map(presences_serveur.map((p) => [p.temp_id, p.dto]));
              const carte_apps = new Map(apprenants_serveur.map((a) => [a.id, a]));
              definir_etat((precedent) => ({
                ...precedent,
                presences: precedent.presences.map((p) => carte_pres.get(p.id) ?? p),
                apprenants:
                  carte_apps.size > 0
                    ? precedent.apprenants.map((a) => {
                        const srv = carte_apps.get(a.id);
                        return srv ? { ...a, ...srv } : a;
                      })
                    : precedent.apprenants,
              }));
            },
          }
        );
      }

      ajouter_toast({
        titre: est_en_ligne
          ? t_ui("Appel enregistré ({p0})", { p0: horodatees.length })
          : t_ui("Appel sauvegardé hors-ligne ({p0})", { p0: horodatees.length }),
        description: est_en_ligne
          ? t_ui("Les taux d’assiduité ont été mis à jour.")
          : t_ui("En attente de synchronisation réseau."),
        variante: est_en_ligne ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      navigateur_en_ligne,
      hors_ligne_simule,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const synchroniser_file_hors_ligne = useCallback(() => {
    const items_etab = etat.file_hors_ligne.filter(
      (q) => q.id_etablissement === etablissement_actif.id
    );
    const nombre = items_etab.length;
    if (nombre === 0) return;

    if (EST_MODE_BACKEND) {
      definir_hors_ligne_simule(false);
      void executer_mutation_api(
        async () => {
          const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
          const ids_synchronises = new Set<string>();
          for (const item of items_etab) {
            if (item.type_action === 'NOTE' && item.charge_utile && typeof item.charge_utile === 'object') {
              const n = item.charge_utile as NoteEvaluation;
              await requete_api(`${base}/notes/`, {
                methode: 'POST',
                corps: {
                  id: n.id,
                  id_apprenant: n.id_apprenant,
                  id_element: n.id_element,
                  libelle_periode: n.libelle_periode,
                  type_evaluation: n.type_evaluation,
                  note: n.note,
                  note_maximale: n.note_maximale,
                },
                id_etablissement: etablissement_actif.id,
              });
              ids_synchronises.add(item.id);
            } else if (item.type_action === 'PRESENCE' && Array.isArray(item.charge_utile)) {
              for (const p of item.charge_utile as PresenceEnregistree[]) {
                await requete_api(`${base}/presences/`, {
                  methode: 'POST',
                  corps: {
                    id: p.id,
                    id_apprenant: p.id_apprenant,
                    id_unite: p.id_unite,
                    date: p.date,
                    statut: p.statut,
                    observation: p.observation ?? '',
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
              ids_synchronises.add(item.id);
            }
          }
          definir_etat((precedent) => ({
            ...precedent,
            file_hors_ligne: precedent.file_hors_ligne.filter(
              (q) => !ids_synchronises.has(q.id)
            ),
          }));
          await rafraichir_donnees_etablissement_courant(etablissement_actif.id);
          ajouter_toast({
            titre: t_ui("Synchronisation terminée"),
            description: t_ui("{p0} opération(s) locale(s) envoyée(s) avec succès.", {
              p0: ids_synchronises.size,
            }),
            variante: 'success',
          });
        },
        { id_etablissement_repli: etablissement_actif.id }
      );
      return;
    }

    definir_hors_ligne_simule(false);
    definir_etat((precedent) => ({
      ...precedent,
      file_hors_ligne: precedent.file_hors_ligne.filter(
        (q) => q.id_etablissement !== etablissement_actif.id
      ),
    }));
    ajouter_entree_audit({
      id_etablissement: etablissement_actif.id,
      nom_acteur: utilisateur_actif.nom_complet,
      role_acteur: ROLES[id_role_actif].libelle,
      action: `Synchronisation hors-ligne (${nombre} lot${nombre > 1 ? 's' : ''})`,
      cible: etablissement_actif.nom_court,
      categorie: 'PEDAGOGIE',
    });
    ajouter_toast({
      titre: t_ui("Synchronisation terminée"),
      description: t_ui("{p0} opération(s) locale(s) envoyée(s) avec succès.", { p0: nombre }),
      variante: 'success',
    });
  }, [
    etat.file_hors_ligne,
    etablissement_actif.id,
    etablissement_actif.nom_court,
    executer_mutation_api,
    rafraichir_donnees_etablissement_courant,
    utilisateur_actif.nom_complet,
    id_role_actif,
    ajouter_entree_audit,
    ajouter_toast,
  ]);

  const ajouter_creneau_emploi_du_temps = useCallback(
    (creneau: Omit<CreneauEmploiDuTemps, 'id' | 'id_etablissement'>) => {
      if (!a_permission('emplois_du_temps:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission emplois du temps requise"), variante: 'error' });
        return;
      }
      const nouveau_creneau: CreneauEmploiDuTemps = {
        ...creneau,
        id: `sch-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        emplois_du_temps: [...precedent.emplois_du_temps, nouveau_creneau],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/emplois-du-temps/`,
              {
                methode: 'POST',
                corps: {
                  id: nouveau_creneau.id,
                  id_unite: nouveau_creneau.id_unite,
                  id_element: nouveau_creneau.id_element,
                  id_enseignant: nouveau_creneau.id_enseignant,
                  salle: nouveau_creneau.salle,
                  jour_semaine: nouveau_creneau.jour_semaine,
                  heure_debut: nouveau_creneau.heure_debut,
                  heure_fin: nouveau_creneau.heure_fin,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Créneau ajouté à l’emploi du temps"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const modifier_creneau_emploi_du_temps = useCallback(
    (id_creneau: string, modifications: Partial<CreneauEmploiDuTemps>) => {
      if (!a_permission('emplois_du_temps:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission emplois du temps requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        emplois_du_temps: precedent.emplois_du_temps.map((c) =>
          c.id === id_creneau && c.id_etablissement === etablissement_actif.id
            ? { ...c, ...modifications }
            : c
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/emplois-du-temps/${encodeURIComponent(id_creneau)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Créneau horaire mis à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_creneau_emploi_du_temps = useCallback(
    (id_creneau: string) => {
      if (!a_permission('emplois_du_temps:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission emplois du temps requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        emplois_du_temps: precedent.emplois_du_temps.filter(
          (s) => !(s.id === id_creneau && s.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/emplois-du-temps/${encodeURIComponent(id_creneau)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Créneau supprimé"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_evenement_calendrier = useCallback(
    (
      evenement: Omit<EvenementCalendrierAcademique, 'id' | 'id_etablissement'>
    ): EvenementCalendrierAcademique | null => {
      if (
        (!a_permission('emplois_du_temps:gerer') && !a_permission('parametres:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Permission calendrier requise"), variante: 'error' });
        return null;
      }
      const cree: EvenementCalendrierAcademique = {
        ...evenement,
        id: `cal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        evenements_calendrier: [...precedent.evenements_calendrier, cree],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/calendrier/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  type: cree.type,
                  titre: cree.titre,
                  date_debut: cree.date_debut,
                  date_fin: cree.date_fin || null,
                  concerne_unites: cree.concerne_unites ?? '',
                  description: cree.description ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Ajout calendrier académique (${cree.type})`,
          cible: cree.titre,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({ titre: t_ui("Événement ajouté au calendrier académique"), variante: 'success' });
      return cree;
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_evenement_calendrier = useCallback(
    (id_evenement: string, modifications: Partial<EvenementCalendrierAcademique>) => {
      if (
        (!a_permission('emplois_du_temps:gerer') && !a_permission('parametres:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Permission calendrier requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        evenements_calendrier: precedent.evenements_calendrier.map((ev) =>
          ev.id === id_evenement && ev.id_etablissement === etablissement_actif.id
            ? { ...ev, ...modifications }
            : ev
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/calendrier/${encodeURIComponent(id_evenement)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ...modifications,
                  ...(modifications.date_fin !== undefined
                    ? { date_fin: modifications.date_fin || null }
                    : {}),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Événement du calendrier mis à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_evenement_calendrier = useCallback(
    (id_evenement: string) => {
      if (
        (!a_permission('emplois_du_temps:gerer') && !a_permission('parametres:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Permission calendrier requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        evenements_calendrier: precedent.evenements_calendrier.filter(
          (ev) => !(ev.id === id_evenement && ev.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/calendrier/${encodeURIComponent(id_evenement)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Événement supprimé du calendrier"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_entree_cahier_textes = useCallback(
    (entree: Omit<EntreeCahierTextes, 'id' | 'id_etablissement'>) => {
      if (
        (!a_permission('pedagogie:noter') && !a_permission('pedagogie:appel')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description: t_ui("La tenue du cahier de textes est réservée au corps enseignant."),
          variante: 'error',
        });
        return;
      }
      const cahier: EntreeCahierTextes = {
        ...entree,
        id: `tb-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        cahiers_textes: [cahier, ...precedent.cahiers_textes],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/cahiers-textes/`,
              {
                methode: 'POST',
                corps: {
                  id: cahier.id,
                  id_unite: cahier.id_unite,
                  id_element: cahier.id_element,
                  nom_enseignant: cahier.nom_enseignant,
                  date: cahier.date,
                  sujet: cahier.sujet,
                  devoir_donne: cahier.devoir_donne ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Séance ajoutée au cahier de textes"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const modifier_entree_cahier_textes = useCallback(
    (id_entree: string, modifications: Partial<EntreeCahierTextes>) => {
      if (
        (!a_permission('pedagogie:noter') && !a_permission('pedagogie:appel')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Action pédagogique réservée"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        cahiers_textes: precedent.cahiers_textes.map((tb) =>
          tb.id === id_entree && tb.id_etablissement === etablissement_actif.id
            ? { ...tb, ...modifications }
            : tb
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/cahiers-textes/${encodeURIComponent(id_entree)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Séance mise à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_entree_cahier_textes = useCallback(
    (id_entree: string) => {
      if (
        (!a_permission('pedagogie:noter') && !a_permission('pedagogie:appel')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Action pédagogique réservée"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        cahiers_textes: precedent.cahiers_textes.filter(
          (tb) => !(tb.id === id_entree && tb.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/cahiers-textes/${encodeURIComponent(id_entree)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Séance supprimée du cahier de textes"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const attribuer_stage = useCallback(
    (id_apprenant: string, nom_entreprise: string) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      const cible_app = etat.apprenants.find(
        (a) => a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
      );
      const nouvel_indice = cible_app
        ? nom_entreprise
          ? cible_app.indice_etape < 3
            ? 3
            : cible_app.indice_etape
          : cible_app.indice_etape
        : undefined;
      const nouveau_statut = cible_app
        ? nom_entreprise && etablissement_actif.type === 'PRO'
          ? 'EN_STAGE'
          : !nom_entreprise && cible_app.statut === 'EN_STAGE'
            ? 'ACTIF'
            : cible_app.statut
        : undefined;

      definir_etat((precedent) => ({
        ...precedent,
        apprenants: precedent.apprenants.map((a) =>
          a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
            ? {
                ...a,
                entreprise_stage: nom_entreprise || undefined,
                indice_etape: nom_entreprise ? (a.indice_etape < 3 ? 3 : a.indice_etape) : a.indice_etape,
                statut:
                  nom_entreprise && etablissement_actif.type === 'PRO'
                    ? 'EN_STAGE'
                    : !nom_entreprise && a.statut === 'EN_STAGE'
                      ? 'ACTIF'
                      : a.statut,
              }
            : a
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/apprenants/${encodeURIComponent(id_apprenant)}/`,
              {
                methode: 'PATCH',
                corps: {
                  entreprise_stage: nom_entreprise || '',
                  ...(nouvel_indice !== undefined ? { indice_etape: nouvel_indice } : {}),
                  ...(nouveau_statut !== undefined ? { statut: nouveau_statut } : {}),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: nom_entreprise ? `Attribution de stage (${nom_entreprise})` : 'Retrait affectation stage',
          cible: id_apprenant,
          categorie: 'PEDAGOGIE',
        });
      }
      ajouter_toast({
        titre: nom_entreprise ? t_ui("Stage attribué") : t_ui("Affectation stage retirée"),
        description: nom_entreprise || undefined,
        variante: 'success',
      });
    },
    [
      a_permission,
      etat.apprenants,
      etablissement_actif.id,
      etablissement_actif.type,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const ajouter_partenaire_stage = useCallback(
    (partenaire: Omit<PartenaireStage, 'id' | 'id_etablissement'>): PartenaireStage | null => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return null;
      }
      const cree: PartenaireStage = {
        ...partenaire,
        id: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        partenaires: [cree, ...precedent.partenaires],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/partenaires/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  nom_entreprise: cree.nom_entreprise,
                  secteur: cree.secteur,
                  ville: cree.ville,
                  nom_tuteur: cree.nom_tuteur,
                  telephone: cree.telephone,
                  places_disponibles: cree.places_disponibles,
                  stagiaires_actifs: cree.stagiaires_actifs,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Partenaire ajouté : {p0}", { p0: cree.nom_entreprise }), variante: 'success' });
      return cree;
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const modifier_partenaire_stage = useCallback(
    (id_partenaire: string, modifications: Partial<PartenaireStage>) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        partenaires: precedent.partenaires.map((p) =>
          p.id === id_partenaire && p.id_etablissement === etablissement_actif.id
            ? { ...p, ...modifications }
            : p
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/partenaires/${encodeURIComponent(id_partenaire)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Partenaire mis à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_partenaire_stage = useCallback(
    (id_partenaire: string) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        partenaires: precedent.partenaires.filter(
          (p) => !(p.id === id_partenaire && p.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/partenaires/${encodeURIComponent(id_partenaire)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Partenaire supprimé"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_soutenance = useCallback(
    (soutenance: Omit<SoutenanceMemoire, 'id' | 'id_etablissement'>) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      const element: SoutenanceMemoire = {
        ...soutenance,
        id: `def-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        soutenances: [element, ...precedent.soutenances],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/soutenances/`,
              {
                methode: 'POST',
                corps: {
                  id: element.id,
                  id_apprenant: element.id_apprenant,
                  titre: element.titre,
                  nom_directeur_memoire: element.nom_directeur_memoire,
                  membres_jury: element.membres_jury,
                  date_soutenance: element.date_soutenance,
                  note: element.note ?? null,
                  statut: element.statut,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Soutenance planifiée"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const mettre_a_jour_soutenance = useCallback(
    (id_soutenance: string, modifications: Partial<SoutenanceMemoire>) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        soutenances: precedent.soutenances.map((d) =>
          d.id === id_soutenance && d.id_etablissement === etablissement_actif.id
            ? { ...d, ...modifications }
            : d
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/soutenances/${encodeURIComponent(id_soutenance)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ...modifications,
                  ...(modifications.note !== undefined ? { note: modifications.note ?? null } : {}),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Procès-verbal mis à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_soutenance = useCallback(
    (id_soutenance: string) => {
      if (!a_permission('stages:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission stages requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        soutenances: precedent.soutenances.filter(
          (d) => !(d.id === id_soutenance && d.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/soutenances/${encodeURIComponent(id_soutenance)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Soutenance supprimée"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const enregistrer_depense = useCallback(
    (depense: Omit<DepenseEnregistree, 'id' | 'id_etablissement'>) => {
      if (!a_permission('finances:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const enregistrement: DepenseEnregistree = {
        ...depense,
        id: `exp-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        depenses: [enregistrement, ...precedent.depenses],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/depenses/`,
              {
                methode: 'POST',
                corps: {
                  id: enregistrement.id,
                  categorie: enregistrement.categorie,
                  description: enregistrement.description,
                  fournisseur: enregistrement.fournisseur,
                  montant_htg: enregistrement.montant_htg,
                  payee_le: enregistrement.payee_le,
                  enregistree_par: enregistrement.enregistree_par || utilisateur_actif.nom_complet,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        const montant_depense_formate = formater_montant(
          depense.montant_htg,
          etablissement_actif.devise_defaut,
          etablissement_actif.taux_change_usd
        );
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Dépense enregistrée (${montant_depense_formate})`,
          cible: depense.description,
          categorie: 'FINANCE',
        });
      }
      ajouter_toast({ titre: t_ui("Dépense enregistrée"), variante: 'success' });
    },
    [
      a_permission,
      etablissement_actif.id,
      etablissement_actif.devise_defaut,
      etablissement_actif.taux_change_usd,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_depense = useCallback(
    (id_depense: string, modifications: Partial<DepenseEnregistree>) => {
      if (!a_permission('finances:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        depenses: precedent.depenses.map((d) =>
          d.id === id_depense && d.id_etablissement === etablissement_actif.id
            ? { ...d, ...modifications }
            : d
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/depenses/${encodeURIComponent(id_depense)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Dépense mise à jour"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_depense = useCallback(
    (id_depense: string) => {
      if (!a_permission('finances:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        depenses: precedent.depenses.filter(
          (d) => !(d.id === id_depense && d.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/depenses/${encodeURIComponent(id_depense)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Dépense supprimée"), variante: 'info' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const creer_bulletin_paie = useCallback(
    (saisie: {
      id_personnel: string;
      nom_personnel: string;
      libelle_role: string;
      libelle_mois: string;
      heures_travaillees: number;
      salaire_base_htg: number;
      primes_htg: number;
      motif_primes?: string;
      retenues_htg: number;
      motif_retenues?: string;
      statut?: 'PAYE' | 'EN_ATTENTE';
      mode_paiement?: string;
      observations?: string;
    }): BulletinPaie | null => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return null;
      }
      const calc = calculer_bulletin_paie(
        saisie.salaire_base_htg,
        saisie.primes_htg,
        saisie.retenues_htg
      );
      if (!calc.valide) {
        ajouter_toast({
          titre: t_ui("Calcul de paie invalide"),
          description: calc.erreur,
          variante: 'error',
        });
        return null;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const statut_final = saisie.statut ?? 'EN_ATTENTE';
      const cree: BulletinPaie = {
        id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
        id_personnel: saisie.id_personnel,
        nom_personnel: saisie.nom_personnel.trim(),
        libelle_role: saisie.libelle_role.trim(),
        libelle_mois: saisie.libelle_mois.trim(),
        heures_travaillees: Math.max(0, saisie.heures_travaillees),
        salaire_base_htg: calc.salaire_base_htg,
        primes_htg: calc.primes_htg,
        motif_primes: saisie.motif_primes?.trim() || undefined,
        montant_brut_htg: calc.montant_brut_htg,
        retenues_htg: calc.retenues_htg,
        motif_retenues: saisie.motif_retenues?.trim() || undefined,
        montant_net_htg: calc.montant_net_htg,
        statut: statut_final,
        mode_paiement: saisie.mode_paiement?.trim() || 'Virement bancaire',
        observations: saisie.observations?.trim() || undefined,
        paye_le: statut_final === 'PAYE' ? aujourdhui : undefined,
        cree_le: aujourdhui,
      };
      definir_etat((precedent) => ({
        ...precedent,
        paie: [cree, ...precedent.paie],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<BulletinPaie>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/paies/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  id_personnel: cree.id_personnel,
                  nom_personnel: cree.nom_personnel,
                  libelle_role: cree.libelle_role,
                  libelle_mois: cree.libelle_mois,
                  heures_travaillees: cree.heures_travaillees,
                  salaire_base_htg: cree.salaire_base_htg,
                  primes_htg: cree.primes_htg,
                  motif_primes: cree.motif_primes ?? '',
                  retenues_htg: cree.retenues_htg,
                  motif_retenues: cree.motif_retenues ?? '',
                  statut: cree.statut,
                  mode_paiement: cree.mode_paiement ?? '',
                  observations: cree.observations ?? '',
                  paye_le: cree.paye_le ?? null,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                paie: precedent.paie.map((p) => (p.id === cree.id ? { ...p, ...srv } : p)),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Création fiche de paie (${cree.libelle_mois})`,
          cible: cree.nom_personnel,
          categorie: 'FINANCE',
        });
      }
      ajouter_toast({
        titre: t_ui("Fiche de paie créée : {p0}", { p0: cree.nom_personnel }),
        description: t_ui("{p0} · Net calculé enregistré", { p0: cree.libelle_mois }),
        variante: 'success',
      });
      return cree;
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_bulletin_paie = useCallback(
    (
      id_paie: string,
      saisie: {
        id_personnel?: string;
        nom_personnel?: string;
        libelle_role?: string;
        libelle_mois?: string;
        heures_travaillees?: number;
        salaire_base_htg: number;
        primes_htg: number;
        motif_primes?: string;
        retenues_htg: number;
        motif_retenues?: string;
        statut?: 'PAYE' | 'EN_ATTENTE';
        mode_paiement?: string;
        observations?: string;
      }
    ): boolean => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return false;
      }
      const calc = calculer_bulletin_paie(
        saisie.salaire_base_htg,
        saisie.primes_htg,
        saisie.retenues_htg
      );
      if (!calc.valide) {
        ajouter_toast({
          titre: t_ui("Calcul de paie invalide"),
          description: calc.erreur,
          variante: 'error',
        });
        return false;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const existant = etat.paie.find(
        (p) => p.id === id_paie && p.id_etablissement === etablissement_actif.id
      );
      const statut_final = saisie.statut ?? existant?.statut ?? 'EN_ATTENTE';
      const paye_le_final = statut_final === 'PAYE' ? existant?.paye_le ?? aujourdhui : undefined;

      definir_etat((precedent) => ({
        ...precedent,
        paie: precedent.paie.map((p) => {
          if (p.id !== id_paie || p.id_etablissement !== etablissement_actif.id) return p;
          return {
            ...p,
            id_personnel: saisie.id_personnel ?? p.id_personnel,
            nom_personnel: saisie.nom_personnel?.trim() ?? p.nom_personnel,
            libelle_role: saisie.libelle_role?.trim() ?? p.libelle_role,
            libelle_mois: saisie.libelle_mois?.trim() ?? p.libelle_mois,
            heures_travaillees:
              saisie.heures_travaillees !== undefined
                ? Math.max(0, saisie.heures_travaillees)
                : p.heures_travaillees,
            salaire_base_htg: calc.salaire_base_htg,
            primes_htg: calc.primes_htg,
            motif_primes: saisie.motif_primes?.trim() || undefined,
            montant_brut_htg: calc.montant_brut_htg,
            retenues_htg: calc.retenues_htg,
            motif_retenues: saisie.motif_retenues?.trim() || undefined,
            montant_net_htg: calc.montant_net_htg,
            statut: statut_final,
            mode_paiement: saisie.mode_paiement?.trim() || p.mode_paiement,
            observations: saisie.observations?.trim() || undefined,
            paye_le: paye_le_final,
          };
        }),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<BulletinPaie>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/paies/${encodeURIComponent(id_paie)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ...(saisie.id_personnel !== undefined ? { id_personnel: saisie.id_personnel } : {}),
                  ...(saisie.nom_personnel !== undefined ? { nom_personnel: saisie.nom_personnel.trim() } : {}),
                  ...(saisie.libelle_role !== undefined ? { libelle_role: saisie.libelle_role.trim() } : {}),
                  ...(saisie.libelle_mois !== undefined ? { libelle_mois: saisie.libelle_mois.trim() } : {}),
                  ...(saisie.heures_travaillees !== undefined
                    ? { heures_travaillees: Math.max(0, saisie.heures_travaillees) }
                    : {}),
                  salaire_base_htg: calc.salaire_base_htg,
                  primes_htg: calc.primes_htg,
                  motif_primes: saisie.motif_primes?.trim() ?? '',
                  retenues_htg: calc.retenues_htg,
                  motif_retenues: saisie.motif_retenues?.trim() ?? '',
                  statut: statut_final,
                  ...(saisie.mode_paiement !== undefined
                    ? { mode_paiement: saisie.mode_paiement.trim() }
                    : {}),
                  observations: saisie.observations?.trim() ?? '',
                  paye_le: paye_le_final ?? null,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                paie: precedent.paie.map((p) => (p.id === id_paie ? { ...p, ...srv } : p)),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche de paie modifiée"), variante: 'success' });
      return true;
    },
    [a_permission, etat.paie, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_bulletin_paie = useCallback(
    (id_paie: string) => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        paie: precedent.paie.filter(
          (p) => !(p.id === id_paie && p.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/paies/${encodeURIComponent(id_paie)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche de paie supprimée"), variante: 'info' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const marquer_paie_payee = useCallback(
    (id_paie: string) => {
      if (!a_permission('rh:gerer') && !a_permission('finances:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      definir_etat((precedent) => ({
        ...precedent,
        paie: precedent.paie.map((p) =>
          p.id === id_paie && p.id_etablissement === etablissement_actif.id
            ? { ...p, statut: 'PAYE', paye_le: aujourdhui }
            : p
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<BulletinPaie>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/paies/${encodeURIComponent(id_paie)}/`,
              {
                methode: 'PATCH',
                corps: { statut: 'PAYE', paye_le: aujourdhui },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                paie: precedent.paie.map((p) => (p.id === id_paie ? { ...p, ...srv } : p)),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche de paie validée et payée"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const emettre_document_officiel = useCallback(
    async (id_apprenant: string, type_document: string): Promise<DocumentOfficielEmis | null> => {
      if (!a_permission('documents:emettre') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Émission officielle réservée"),
          description:
            t_ui("La validation et l’émission des bulletins/documents officiels relèvent de la Direction ou de la Scolarité de l’établissement."),
          variante: 'error',
        });
        return null;
      }
      const numero_document = `DOC-${etablissement_actif.code}-${new Date().getFullYear()}-${String(
        Math.floor(1000 + Math.random() * 8999)
      )}`;
      const empreinte_verification = `HT-${etablissement_actif.code}-${Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase()}`;
      const doc: DocumentOfficielEmis = {
        id: `doc-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        numero_document,
        id_apprenant,
        type_document,
        emis_le: new Date().toISOString().slice(0, 10),
        emis_par: utilisateur_actif.nom_complet,
        empreinte_verification,
      };
      let doc_final = doc;
      if (EST_MODE_BACKEND) {
        try {
          doc_final = await requete_api<DocumentOfficielEmis>(
            `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/documents/`,
            {
              methode: 'POST',
              corps: {
                id: doc.id,
                id_apprenant: doc.id_apprenant,
                type_document: doc.type_document,
                emis_le: doc.emis_le,
              },
              id_etablissement: etablissement_actif.id,
            }
          );
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Émission bloquée"),
            description: err instanceof Error ? err.message : t_ui("Impossible d’émettre le document."),
            variante: 'error',
          });
          return null;
        }
      }
      definir_etat((precedent) => ({
        ...precedent,
        documents: [doc_final, ...precedent.documents],
      }));
      if (!EST_MODE_BACKEND) {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Émission document : ${type_document}`,
          cible: doc_final.numero_document,
          categorie: 'DOCUMENT',
        });
      }
      ajouter_toast({
        titre: t_ui("Document émis : {p0}", { p0: doc_final.numero_document }),
        description: doc_final.type_document,
        variante: 'success',
      });
      return doc_final;
    },
    [
      a_permission,
      etablissement_actif.id,
      etablissement_actif.code,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const envoyer_communication = useCallback(
    (message: Omit<MessageCommunication, 'id' | 'id_etablissement' | 'envoye_le' | 'envoye_par'>) => {
      if (!a_permission('communication:envoyer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission communication requise"), variante: 'error' });
        return;
      }
      const maintenant = new Date();
      const completer = (n: number) => String(n).padStart(2, '0');
      const envoye_le = `${maintenant.getFullYear()}-${completer(
        maintenant.getMonth() + 1
      )}-${completer(maintenant.getDate())} ${completer(maintenant.getHours())}:${completer(
        maintenant.getMinutes()
      )}`;
      const enregistrement: MessageCommunication = {
        ...message,
        id: `com-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        envoye_le,
        envoye_par: utilisateur_actif.nom_complet,
      };
      definir_etat((precedent) => ({
        ...precedent,
        communications: [enregistrement, ...precedent.communications],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/communications/`,
              {
                methode: 'POST',
                corps: {
                  id: enregistrement.id,
                  titre: enregistrement.titre,
                  contenu: enregistrement.contenu,
                  canal: enregistrement.canal,
                  audience: enregistrement.audience,
                  nombre_destinataires: enregistrement.nombre_destinataires,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({
        titre: t_ui("Message envoyé ({p0})", { p0: message.canal }),
        description: t_ui("{p0} destinataire(s) notifié(s).", { p0: message.nombre_destinataires }),
        variante: 'success',
      });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const ajouter_livre_bibliotheque = useCallback(
    (livre: Omit<LivreBibliotheque, 'id' | 'id_etablissement'>): LivreBibliotheque | null => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action réservée à la gestion bibliothèque"),
          description:
            t_ui("L’ajout d’ouvrages est réservé au personnel habilité de l’établissement."),
          variante: 'error',
        });
        return null;
      }
      const cree: LivreBibliotheque = {
        ...livre,
        id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
        exemplaires_totaux: Math.max(1, livre.exemplaires_totaux),
        exemplaires_disponibles: Math.min(
          Math.max(1, livre.exemplaires_totaux),
          Math.max(0, livre.exemplaires_disponibles)
        ),
      };
      definir_etat((precedent) => ({
        ...precedent,
        livres_bibliotheque: [cree, ...precedent.livres_bibliotheque],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<LivreBibliotheque>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/livres/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  isbn: cree.isbn ?? '',
                  titre: cree.titre,
                  auteur: cree.auteur,
                  categorie: cree.categorie,
                  exemplaires_totaux: cree.exemplaires_totaux,
                  exemplaires_disponibles: cree.exemplaires_disponibles,
                  cote_rayonnage: cree.cote_rayonnage ?? '',
                  emplacement: cree.emplacement ?? '',
                  editeur: cree.editeur ?? '',
                  annee_edition: cree.annee_edition ?? '',
                  type_support: cree.type_support ?? 'Ouvrage papier',
                  resume: cree.resume ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                livres_bibliotheque: precedent.livres_bibliotheque.map((b) =>
                  b.id === cree.id ? { ...b, ...srv } : b
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Ajout ouvrage bibliothèque',
          cible: `${cree.titre} (${cree.exemplaires_totaux} ex.)`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Ouvrage ajouté au catalogue"),
        description: t_ui("{p0} · {p1} exemplaire(s)", { p0: cree.titre, p1: cree.exemplaires_totaux }),
        variante: 'success',
      });
      return cree;
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_livre_bibliotheque = useCallback(
    (id_livre: string, modifications: Partial<LivreBibliotheque>) => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action réservée à la gestion bibliothèque"),
          variante: 'error',
        });
        return;
      }
      const existant = etat.livres_bibliotheque.find((b) => b.id === id_livre);
      const corps_patch = existant
        ? (() => {
            const fusionne = { ...existant, ...modifications };
            const totaux = Math.max(1, fusionne.exemplaires_totaux);
            const disponibles = Math.min(totaux, Math.max(0, fusionne.exemplaires_disponibles));
            return {
              ...modifications,
              exemplaires_totaux: totaux,
              exemplaires_disponibles: disponibles,
            };
          })()
        : modifications;

      definir_etat((precedent) => ({
        ...precedent,
        livres_bibliotheque: precedent.livres_bibliotheque.map((b) => {
          if (b.id !== id_livre) return b;
          const fusionne = { ...b, ...modifications };
          const totaux = Math.max(1, fusionne.exemplaires_totaux);
          const disponibles = Math.min(totaux, Math.max(0, fusionne.exemplaires_disponibles));
          return { ...fusionne, exemplaires_totaux: totaux, exemplaires_disponibles: disponibles };
        }),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<LivreBibliotheque>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/livres/${encodeURIComponent(id_livre)}/`,
              {
                methode: 'PATCH',
                corps: corps_patch,
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                livres_bibliotheque: precedent.livres_bibliotheque.map((b) =>
                  b.id === id_livre ? { ...b, ...srv } : b
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche ouvrage mise à jour"), variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etat.livres_bibliotheque,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const supprimer_livre_bibliotheque = useCallback(
    (id_livre: string): boolean => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Action réservée à la gestion bibliothèque"), variante: 'error' });
        return false;
      }
      const pret_actif = etat.emprunts_bibliotheque.some(
        (e) => e.id_livre === id_livre && !e.retourne_le
      );
      if (pret_actif) {
        ajouter_toast({
          titre: t_ui("Suppression bloquée"),
          description: t_ui("Cet ouvrage a au moins un emprunt en cours non retourné."),
          variante: 'warning',
        });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        livres_bibliotheque: precedent.livres_bibliotheque.filter((b) => b.id !== id_livre),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/livres/${encodeURIComponent(id_livre)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Ouvrage supprimé du catalogue"), variante: 'info' });
      return true;
    },
    [
      a_permission,
      id_role_actif,
      etat.emprunts_bibliotheque,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const emprunter_livre = useCallback(
    (id_livre: string, id_apprenant: string, retour_prevu_le?: string, remarque?: string) => {
      if (
        (!a_permission('bibliotheque_materiels:gerer') && !a_permission('services:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({
          titre: t_ui("Action réservée aux gestionnaires"),
          description: t_ui("Le Super-admin consulte la bibliothèque en lecture seule."),
          variante: 'error',
        });
        return;
      }
      const livre_cible = etat.livres_bibliotheque.find((b) => b.id === id_livre);
      if (!livre_cible || livre_cible.exemplaires_disponibles <= 0) {
        ajouter_toast({
          titre: t_ui("Exemplaire indisponible"),
          description: t_ui("Tous les exemplaires de cet ouvrage sont actuellement prêtés."),
          variante: 'warning',
        });
        return;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const echeance =
        retour_prevu_le || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const emprunt: EmpruntBibliotheque = {
        id: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
        id_etablissement: etablissement_actif.id,
        id_livre,
        id_apprenant,
        emprunte_le: aujourdhui,
        retour_prevu_le: echeance,
        remarque: remarque?.trim() || undefined,
      };
      definir_etat((precedent) => ({
        ...precedent,
        emprunts_bibliotheque: [emprunt, ...precedent.emprunts_bibliotheque],
        livres_bibliotheque: precedent.livres_bibliotheque.map((b) =>
          b.id === id_livre && b.exemplaires_disponibles > 0
            ? { ...b, exemplaires_disponibles: b.exemplaires_disponibles - 1 }
            : b
        ),
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const emprunt_serveur = await requete_api<EmpruntBibliotheque>(`${base}/emprunts/`, {
              methode: 'POST',
              corps: {
                id: emprunt.id,
                id_livre: emprunt.id_livre,
                id_apprenant: emprunt.id_apprenant,
                emprunte_le: emprunt.emprunte_le,
                retour_prevu_le: emprunt.retour_prevu_le,
                remarque: emprunt.remarque ?? '',
              },
              id_etablissement: etablissement_actif.id,
            });
            const livre_serveur = await requete_api<LivreBibliotheque>(
              `${base}/livres/${encodeURIComponent(id_livre)}/`,
              { id_etablissement: etablissement_actif.id }
            ).catch(() => null);
            return { emprunt_serveur, livre_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ emprunt_serveur, livre_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                emprunts_bibliotheque: precedent.emprunts_bibliotheque.map((e) =>
                  e.id === emprunt.id ? { ...e, ...emprunt_serveur } : e
                ),
                livres_bibliotheque: livre_serveur
                  ? precedent.livres_bibliotheque.map((b) =>
                      b.id === id_livre ? { ...b, ...livre_serveur } : b
                    )
                  : precedent.livres_bibliotheque,
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Prêt d’ouvrage bibliothèque',
          cible: `${livre_cible.titre} → ${id_apprenant}`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Prêt enregistré"),
        description: t_ui("Retour attendu le {p0}.", { p0: echeance }),
        variante: 'success',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.livres_bibliotheque,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const retourner_livre = useCallback(
    (
      id_emprunt: string,
      etat_retour: EmpruntBibliotheque['etat_retour'] = 'Bon état',
      remarque?: string
    ) => {
      if (
        (!a_permission('bibliotheque_materiels:gerer') && !a_permission('services:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({
          titre: t_ui("Action réservée aux gestionnaires"),
          variante: 'error',
        });
        return;
      }
      const emprunt = etat.emprunts_bibliotheque.find((e) => e.id === id_emprunt);
      if (!emprunt || emprunt.retourne_le) return;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      definir_etat((precedent) => ({
        ...precedent,
        emprunts_bibliotheque: precedent.emprunts_bibliotheque.map((e) =>
          e.id === id_emprunt
            ? {
                ...e,
                retourne_le: aujourdhui,
                etat_retour,
                remarque: remarque?.trim() || e.remarque,
              }
            : e
        ),
        livres_bibliotheque: precedent.livres_bibliotheque.map((b) =>
          b.id === emprunt.id_livre
            ? {
                ...b,
                exemplaires_disponibles:
                  etat_retour === 'Perdu'
                    ? b.exemplaires_disponibles
                    : Math.min(b.exemplaires_totaux, b.exemplaires_disponibles + 1),
              }
            : b
        ),
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const emprunt_serveur = await requete_api<EmpruntBibliotheque>(
              `${base}/emprunts/${encodeURIComponent(id_emprunt)}/`,
              {
                methode: 'PATCH',
                corps: {
                  retourne_le: aujourdhui,
                  etat_retour,
                  remarque: remarque?.trim() || emprunt.remarque || '',
                },
                id_etablissement: etablissement_actif.id,
              }
            );
            const livre_serveur = await requete_api<LivreBibliotheque>(
              `${base}/livres/${encodeURIComponent(emprunt.id_livre)}/`,
              { id_etablissement: etablissement_actif.id }
            ).catch(() => null);
            return { emprunt_serveur, livre_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ emprunt_serveur, livre_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                emprunts_bibliotheque: precedent.emprunts_bibliotheque.map((e) =>
                  e.id === id_emprunt ? { ...e, ...emprunt_serveur } : e
                ),
                livres_bibliotheque: livre_serveur
                  ? precedent.livres_bibliotheque.map((b) =>
                      b.id === emprunt.id_livre ? { ...b, ...livre_serveur } : b
                    )
                  : precedent.livres_bibliotheque,
              }));
            },
          }
        );
      }
      ajouter_toast({
        titre: t_ui('Retour de livre enregistré ({p0})', {
          p0: t_ui(etat_retour),
        }),
        variante: etat_retour === 'Bon état' ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.emprunts_bibliotheque,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const prolonger_emprunt_livre = useCallback(
    (id_emprunt: string, jours = 7) => {
      if (
        (!a_permission('bibliotheque_materiels:gerer') && !a_permission('services:gerer')) ||
        id_role_actif === 'SUPER_ADMIN'
      ) {
        ajouter_toast({ titre: t_ui("Action réservée aux gestionnaires"), variante: 'error' });
        return;
      }
      const emprunt = etat.emprunts_bibliotheque.find((e) => e.id === id_emprunt);
      if (!emprunt || emprunt.retourne_le) return;
      const base_date = new Date(`${emprunt.retour_prevu_le}T12:00:00Z`);
      const nouvelle_date = new Date(base_date.getTime() + jours * 86400000)
        .toISOString()
        .slice(0, 10);
      const nouveau_compteur = (emprunt.prolongation_compteur ?? 0) + 1;
      definir_etat((precedent) => ({
        ...precedent,
        emprunts_bibliotheque: precedent.emprunts_bibliotheque.map((e) =>
          e.id === id_emprunt
            ? {
                ...e,
                retour_prevu_le: nouvelle_date,
                prolongation_compteur: nouveau_compteur,
              }
            : e
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<EmpruntBibliotheque>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/emprunts/${encodeURIComponent(id_emprunt)}/`,
              {
                methode: 'PATCH',
                corps: {
                  retour_prevu_le: nouvelle_date,
                  prolongation_compteur: nouveau_compteur,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                emprunts_bibliotheque: precedent.emprunts_bibliotheque.map((e) =>
                  e.id === id_emprunt ? { ...e, ...srv } : e
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({
        titre: t_ui("Prêt prolongé (+{p0} jours)", { p0: jours }),
        description: t_ui("Nouvelle échéance : {p0}", { p0: nouvelle_date }),
        variante: 'info',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.emprunts_bibliotheque,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const ajouter_article_inventaire = useCallback(
    (article: Omit<ArticleInventaire, 'id' | 'id_etablissement'>): ArticleInventaire | null => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action réservée à la gestion des matériels"),
          variante: 'error',
        });
        return null;
      }
      const quantite_totale = Math.max(1, article.quantite);
      const quantite_dispo = Math.min(
        quantite_totale,
        Math.max(0, article.quantite_disponible ?? quantite_totale)
      );
      const cree: ArticleInventaire = {
        ...article,
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
        quantite: quantite_totale,
        quantite_disponible: quantite_dispo,
      };
      definir_etat((precedent) => ({
        ...precedent,
        inventaire: [cree, ...precedent.inventaire],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<ArticleInventaire>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inventaire/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  code: cree.code,
                  nom: cree.nom,
                  categorie: cree.categorie,
                  quantite: cree.quantite,
                  quantite_disponible: cree.quantite_disponible,
                  seuil_alerte: cree.seuil_alerte,
                  etat: cree.etat,
                  emplacement: cree.emplacement,
                  numero_serie: cree.numero_serie ?? '',
                  date_verification: cree.date_verification || null,
                  notes_maintenance: cree.notes_maintenance ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                inventaire: precedent.inventaire.map((item) =>
                  item.id === cree.id ? { ...item, ...srv } : item
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Ajout équipement / matériel',
          cible: `${cree.code} — ${cree.nom} (${cree.quantite} u.)`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Matériel enregistré dans l’inventaire"),
        description: t_ui("{p0} · {p1}", { p0: cree.code, p1: cree.nom }),
        variante: 'success',
      });
      return cree;
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_article_inventaire = useCallback(
    (id_article: string, modifications: Partial<ArticleInventaire>) => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action réservée à la gestion des matériels"),
          variante: 'error',
        });
        return;
      }
      const existant = etat.inventaire.find((i) => i.id === id_article);
      const corps_patch = existant
        ? (() => {
            const fusionne = { ...existant, ...modifications };
            const total = Math.max(0, fusionne.quantite);
            const dispo_courant = fusionne.quantite_disponible ?? existant.quantite_disponible ?? existant.quantite;
            const dispo = Math.min(total, Math.max(0, dispo_courant));
            return {
              ...modifications,
              ...(modifications.date_verification !== undefined
                ? { date_verification: modifications.date_verification || null }
                : {}),
              quantite: total,
              quantite_disponible: dispo,
            };
          })()
        : modifications;

      definir_etat((precedent) => ({
        ...precedent,
        inventaire: precedent.inventaire.map((item) => {
          if (item.id !== id_article) return item;
          const fusionne = { ...item, ...modifications };
          const total = Math.max(0, fusionne.quantite);
          const dispo_courant = fusionne.quantite_disponible ?? item.quantite_disponible ?? item.quantite;
          const dispo = Math.min(total, Math.max(0, dispo_courant));
          return { ...fusionne, quantite: total, quantite_disponible: dispo };
        }),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<ArticleInventaire>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inventaire/${encodeURIComponent(id_article)}/`,
              {
                methode: 'PATCH',
                corps: corps_patch,
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                inventaire: precedent.inventaire.map((item) =>
                  item.id === id_article ? { ...item, ...srv } : item
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche matériel mise à jour"), variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etat.inventaire,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const supprimer_article_inventaire = useCallback(
    (id_article: string): boolean => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Action réservée à la gestion des matériels"), variante: 'error' });
        return false;
      }
      const pret_actif = etat.prets_materiels.some(
        (p) => p.id_article === id_article && !p.retourne_le
      );
      if (pret_actif) {
        ajouter_toast({
          titre: t_ui("Suppression bloquée"),
          description: t_ui("Un prêt ou une affectation de ce matériel est toujours en cours."),
          variante: 'warning',
        });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        inventaire: precedent.inventaire.filter((item) => item.id !== id_article),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/inventaire/${encodeURIComponent(id_article)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Matériel supprimé de l’inventaire"), variante: 'info' });
      return true;
    },
    [
      a_permission,
      id_role_actif,
      etat.prets_materiels,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const preter_materiel = useCallback(
    async (
      pret: Omit<PretMateriel, 'id' | 'id_etablissement' | 'retourne_le' | 'etat_retour'>
    ): Promise<boolean> => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action réservée aux gestionnaires"),
          description: t_ui("Le Super-admin consulte l’inventaire en lecture seule."),
          variante: 'error',
        });
        return false;
      }
      const article = etat.inventaire.find((i) => i.id === pret.id_article);
      if (!article) return false;
      const dispo = article.quantite_disponible ?? article.quantite;
      if (pret.quantite <= 0 || pret.quantite > dispo) {
        ajouter_toast({
          titre: t_ui("Stock disponible insuffisant"),
          description: t_ui("{p0} unité(s) disponible(s) pour {p1}.", { p0: dispo, p1: article.nom }),
          variante: 'warning',
        });
        return false;
      }
      if (article.etat === 'Hors service') {
        ajouter_toast({
          titre: t_ui("Matériel hors service"),
          description: t_ui("Cet équipement est marqué hors service et ne peut pas être prêté."),
          variante: 'warning',
        });
        return false;
      }
      let nouveau_pret: PretMateriel = {
        ...pret,
        id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };
      let article_serveur: ArticleInventaire | null = null;
      if (EST_MODE_BACKEND) {
        try {
          const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
          nouveau_pret = await requete_api<PretMateriel>(`${base}/prets-materiels/`, {
            methode: 'POST',
            corps: {
              id: nouveau_pret.id,
              id_article: nouveau_pret.id_article,
              quantite: nouveau_pret.quantite,
              type_emprunteur: nouveau_pret.type_emprunteur,
              id_apprenant: nouveau_pret.id_apprenant || null,
              id_enseignant: nouveau_pret.id_enseignant || null,
              emprunteur_nom: nouveau_pret.emprunteur_nom,
              remis_le: nouveau_pret.remis_le,
              retour_prevu_le: nouveau_pret.retour_prevu_le,
              remarque: nouveau_pret.remarque ?? '',
            },
            id_etablissement: etablissement_actif.id,
          });
          article_serveur = await requete_api<ArticleInventaire>(
            `${base}/inventaire/${encodeURIComponent(pret.id_article)}/`,
            { id_etablissement: etablissement_actif.id }
          ).catch(() => null);
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Prêt refusé"),
            description: err instanceof Error ? err.message : t_ui("Impossible d’enregistrer ce prêt."),
            variante: 'error',
          });
          return false;
        }
      }
      definir_etat((precedent) => ({
        ...precedent,
        prets_materiels: [nouveau_pret, ...precedent.prets_materiels],
        inventaire: precedent.inventaire.map((item) => {
          if (item.id !== pret.id_article) return item;
          if (article_serveur) return { ...item, ...article_serveur };
          const courant = item.quantite_disponible ?? item.quantite;
          return { ...item, quantite_disponible: Math.max(0, courant - pret.quantite) };
        }),
      }));
      if (!EST_MODE_BACKEND) {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Prêt / affectation matériel',
          cible: `${pret.quantite} × ${article.nom} → ${pret.emprunteur_nom}`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Matériel prêté / affecté"),
        description: t_ui("{p0} × {p1} remis à {p2}", { p0: pret.quantite, p1: article.nom, p2: pret.emprunteur_nom }),
        variante: 'success',
      });
      return true;
    },
    [
      a_permission,
      id_role_actif,
      etat.inventaire,
      etablissement_actif.id,
      utilisateur_actif.nom_complet,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const retourner_materiel = useCallback(
    (id_pret: string, etat_retour: EtatMateriel = 'Bon état', remarque?: string) => {
      if (!a_permission('bibliotheque_materiels:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Action réservée aux gestionnaires"), variante: 'error' });
        return;
      }
      const pret = etat.prets_materiels.find((p) => p.id === id_pret);
      if (!pret || pret.retourne_le) return;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const est_degrade = etat_retour === 'À réparer' || etat_retour === 'Hors service';
      const note_maintenance = est_degrade
        ? `Signalé ${etat_retour.toLowerCase()} au retour (${aujourdhui})${
            remarque ? ` : ${remarque}` : ''
          }`
        : undefined;

      definir_etat((precedent) => ({
        ...precedent,
        prets_materiels: precedent.prets_materiels.map((p) =>
          p.id === id_pret
            ? {
                ...p,
                retourne_le: aujourdhui,
                etat_retour,
                remarque: remarque?.trim() || p.remarque,
              }
            : p
        ),
        inventaire: precedent.inventaire.map((item) => {
          if (item.id !== pret.id_article) return item;
          const courant = item.quantite_disponible ?? item.quantite;
          const nouveau_dispo = Math.min(item.quantite, courant + pret.quantite);
          return {
            ...item,
            quantite_disponible: nouveau_dispo,
            etat: est_degrade ? etat_retour : item.etat,
            notes_maintenance: note_maintenance ?? item.notes_maintenance,
          };
        }),
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const pret_serveur = await requete_api<PretMateriel>(
              `${base}/prets-materiels/${encodeURIComponent(id_pret)}/`,
              {
                methode: 'PATCH',
                corps: {
                  retourne_le: aujourdhui,
                  etat_retour,
                  remarque: remarque?.trim() || pret.remarque || '',
                },
                id_etablissement: etablissement_actif.id,
              }
            );
            const article_serveur = est_degrade
              ? await requete_api<ArticleInventaire>(
                  `${base}/inventaire/${encodeURIComponent(pret.id_article)}/`,
                  {
                    methode: 'PATCH',
                    corps: {
                      etat: etat_retour,
                      notes_maintenance: note_maintenance ?? '',
                    },
                    id_etablissement: etablissement_actif.id,
                  }
                )
              : await requete_api<ArticleInventaire>(
                  `${base}/inventaire/${encodeURIComponent(pret.id_article)}/`,
                  { id_etablissement: etablissement_actif.id }
                ).catch(() => null);
            return { pret_serveur, article_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ pret_serveur, article_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                prets_materiels: precedent.prets_materiels.map((p) =>
                  p.id === id_pret ? { ...p, ...pret_serveur } : p
                ),
                inventaire: article_serveur
                  ? precedent.inventaire.map((item) =>
                      item.id === pret.id_article ? { ...item, ...article_serveur } : item
                    )
                  : precedent.inventaire,
              }));
            },
          }
        );
      }
      ajouter_toast({
        titre: t_ui('Retour de matériel enregistré ({p0})', {
          p0: t_ui(etat_retour),
        }),
        variante: etat_retour === 'Bon état' || etat_retour === 'Neuf' ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.prets_materiels,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const ajouter_visite_infirmerie = useCallback(
    (visite: Omit<VisiteInfirmerie, 'id' | 'id_etablissement'>) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      const element: VisiteInfirmerie = {
        ...visite,
        id: `inf-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        visites_infirmerie: [element, ...precedent.visites_infirmerie],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/infirmerie/`,
              {
                methode: 'POST',
                corps: {
                  id: element.id,
                  id_apprenant: element.id_apprenant,
                  date: element.date,
                  motif: element.motif,
                  soin_apporte: element.soin_apporte,
                  note_allergies: element.note_allergies ?? '',
                  nom_infirmier: element.nom_infirmier,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Passage infirmerie enregistré"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_visite_infirmerie = useCallback(
    (id_visite: string) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        visites_infirmerie: precedent.visites_infirmerie.filter(
          (v) => !(v.id === id_visite && v.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/infirmerie/${encodeURIComponent(id_visite)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Passage infirmerie supprimé"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_incident_discipline = useCallback(
    (incident: Omit<IncidentDiscipline, 'id' | 'id_etablissement'>) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      const element: IncidentDiscipline = {
        ...incident,
        id: `dis-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        incidents_discipline: [element, ...precedent.incidents_discipline],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/discipline/`,
              {
                methode: 'POST',
                corps: {
                  id: element.id,
                  id_apprenant: element.id_apprenant,
                  date: element.date,
                  gravite: element.gravite,
                  description: element.description,
                  sanction: element.sanction,
                  parent_notifie: element.parent_notifie,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Incident disciplinaire consigné"), variante: 'warning' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_incident_discipline = useCallback(
    (id_incident: string) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        incidents_discipline: precedent.incidents_discipline.filter(
          (d) => !(d.id === id_incident && d.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/discipline/${encodeURIComponent(id_incident)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Incident disciplinaire supprimé"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_ancien_etudiant = useCallback(
    (ancien: Omit<FicheAncienEtudiant, 'id' | 'id_etablissement'>): FicheAncienEtudiant | null => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return null;
      }
      const cree: FicheAncienEtudiant = {
        ...ancien,
        id: `alu-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        anciens: [cree, ...precedent.anciens],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/anciens/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  nom_complet: cree.nom_complet,
                  promotion: cree.promotion,
                  nom_unite: cree.nom_unite,
                  poste_actuel: cree.poste_actuel,
                  employeur: cree.employeur,
                  ville: cree.ville,
                  telephone: cree.telephone,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche diplômé ajoutée : {p0}", { p0: cree.nom_complet }), variante: 'success' });
      return cree;
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const modifier_ancien_etudiant = useCallback(
    (id_ancien: string, modifications: Partial<FicheAncienEtudiant>) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        anciens: precedent.anciens.map((a) =>
          a.id === id_ancien && a.id_etablissement === etablissement_actif.id
            ? { ...a, ...modifications }
            : a
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/anciens/${encodeURIComponent(id_ancien)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche diplômé mise à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_ancien_etudiant = useCallback(
    (id_ancien: string) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        anciens: precedent.anciens.filter(
          (a) => !(a.id === id_ancien && a.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/anciens/${encodeURIComponent(id_ancien)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche diplômé supprimée"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_abonnement_service = useCallback(
    (id_abonnement: string) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        abonnements: precedent.abonnements.filter(
          (s) => !(s.id === id_abonnement && s.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/abonnements-services/${encodeURIComponent(id_abonnement)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Abonnement service supprimé"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const basculer_abonnement_service = useCallback(
    (
      id_apprenant: string,
      type_service: AbonnementService['type_service'],
      tarif: number,
      formule: string
    ) => {
      if (!a_permission('services:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission services annexes requise"), variante: 'error' });
        return;
      }
      const existant = etat.abonnements.find(
        (s) =>
          s.id_etablissement === etablissement_actif.id &&
          s.id_apprenant === id_apprenant &&
          s.type_service === type_service
      );
      const nouvel_id = `sub-${Date.now()}`;
      definir_etat((precedent) => {
        if (existant) {
          return {
            ...precedent,
            abonnements: precedent.abonnements.map((s) =>
              s.id === existant.id
                ? {
                    ...s,
                    actif: !s.actif,
                    tarif_mensuel_ou_annuel_htg: tarif || s.tarif_mensuel_ou_annuel_htg,
                    ligne_ou_formule: formule || s.ligne_ou_formule,
                  }
                : s
            ),
          };
        }
        const nouvel_abonnement: AbonnementService = {
          id: nouvel_id,
          id_etablissement: etablissement_actif.id,
          id_apprenant,
          type_service,
          tarif_mensuel_ou_annuel_htg: tarif,
          actif: true,
          ligne_ou_formule: formule,
        };
        return { ...precedent, abonnements: [nouvel_abonnement, ...precedent.abonnements] };
      });
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          () =>
            existant
              ? requete_api(`${base}/abonnements-services/${encodeURIComponent(existant.id)}/`, {
                  methode: 'PATCH',
                  corps: {
                    actif: !existant.actif,
                    tarif_mensuel_ou_annuel_htg: tarif || existant.tarif_mensuel_ou_annuel_htg,
                    ligne_ou_formule: formule || existant.ligne_ou_formule,
                  },
                  id_etablissement: etablissement_actif.id,
                })
              : requete_api(`${base}/abonnements-services/`, {
                  methode: 'POST',
                  corps: {
                    id: nouvel_id,
                    id_apprenant,
                    type_service,
                    tarif_mensuel_ou_annuel_htg: tarif,
                    actif: true,
                    ligne_ou_formule: formule,
                  },
                  id_etablissement: etablissement_actif.id,
                }),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Abonnement {p0} mis à jour", { p0: type_service }), variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etat.abonnements,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const ajouter_ressource_lms = useCallback(
    (ressource: Omit<RessourcePedagogiqueLms, 'id' | 'id_etablissement' | 'publie_le'>) => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description: t_ui("La publication de supports de cours est réservée aux enseignants."),
          variante: 'error',
        });
        return;
      }
      const entree: RessourcePedagogiqueLms = {
        ...ressource,
        id: `lms-r-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        publie_le: new Date().toISOString().slice(0, 10),
      };
      definir_etat((precedent) => ({
        ...precedent,
        ressources_lms: [entree, ...precedent.ressources_lms],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/lms-ressources/`,
              {
                methode: 'POST',
                corps: {
                  id: entree.id,
                  id_unite: entree.id_unite,
                  id_element: entree.id_element,
                  titre: entree.titre,
                  type_ressource: entree.type_ressource,
                  url_ou_code: entree.url_ou_code,
                  nom_fichier: entree.nom_fichier ?? '',
                  publie_le: entree.publie_le,
                  nom_auteur: entree.nom_auteur || utilisateur_actif.nom_complet,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Ressource publiée sur le Campus Numérique"), variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const ajouter_devoir_lms = useCallback(
    (saisie: {
      id_unite: string;
      id_element: string;
      titre: string;
      date_limite: string;
      points_max: number;
      total_attendu?: number;
      type_devoir?: TypeDevoirLms;
      theme_ou_chapitre?: string;
      consignes?: string;
      statut?: DevoirLms['statut'];
      pieces_jointes?: PieceJointeDevoirLms[];
      criteres_grille?: CritereGrilleDevoir[];
    }) => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description: t_ui("La création de devoirs est réservée aux enseignants."),
          variante: 'error',
        });
        return;
      }
      const apprenants_unite = etat.apprenants.filter(
        (a) => a.id_etablissement === etablissement_actif.id && a.id_unite === saisie.id_unite
      );
      const id_devoir = `lms-a-${Date.now()}`;
      const entree: DevoirLms = {
        id: id_devoir,
        id_etablissement: etablissement_actif.id,
        id_unite: saisie.id_unite,
        id_element: saisie.id_element,
        titre: saisie.titre.trim(),
        type_devoir: saisie.type_devoir ?? 'Devoir',
        theme_ou_chapitre: saisie.theme_ou_chapitre?.trim() || 'Général',
        consignes: saisie.consignes?.trim() || '',
        publie_le: new Date().toISOString().slice(0, 10),
        cree_par: utilisateur_actif.nom_complet,
        date_limite: saisie.date_limite,
        points_max: saisie.points_max,
        nombre_rendus: 0,
        total_attendu:
          apprenants_unite.length > 0 ? apprenants_unite.length : (saisie.total_attendu ?? 15),
        statut: saisie.statut ?? 'OUVERT',
        pieces_jointes: saisie.pieces_jointes ?? [],
        criteres_grille: saisie.criteres_grille ?? [],
        commentaires_classe: [],
      };
      const remises_initiales: RemiseDevoirLms[] = apprenants_unite.map((apprenant) => ({
        id: `rem-${id_devoir}-${apprenant.id}`,
        id_etablissement: etablissement_actif.id,
        id_devoir,
        id_apprenant: apprenant.id,
        statut: 'ASSIGNE',
      }));
      definir_etat((precedent) => ({
        ...precedent,
        devoirs_lms: [entree, ...precedent.devoirs_lms],
        remises_devoirs_lms: [...remises_initiales, ...precedent.remises_devoirs_lms],
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            await requete_api(`${base}/lms-devoirs/`, {
              methode: 'POST',
              corps: {
                id: entree.id,
                id_unite: entree.id_unite,
                id_element: entree.id_element,
                titre: entree.titre,
                type_devoir: entree.type_devoir,
                theme_ou_chapitre: entree.theme_ou_chapitre,
                consignes: entree.consignes,
                date_limite: entree.date_limite,
                points_max: entree.points_max,
                statut: entree.statut,
                pieces_jointes: entree.pieces_jointes ?? [],
                criteres_grille: entree.criteres_grille ?? [],
                commentaires_classe: [],
              },
              id_etablissement: etablissement_actif.id,
            });
            for (const rem of remises_initiales) {
              await requete_api(`${base}/lms-remises/`, {
                methode: 'POST',
                corps: {
                  id: rem.id,
                  id_devoir: rem.id_devoir,
                  id_apprenant: rem.id_apprenant,
                  statut: 'ASSIGNE',
                },
                id_etablissement: etablissement_actif.id,
              });
            }
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({
        titre: entree.statut === 'BROUILLON' ? t_ui("Brouillon de devoir enregistré") : t_ui("Devoir publié"),
        description: t_ui("{p0} apprenant(s) assigné(s).", { p0: apprenants_unite.length }),
        variante: 'success',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.apprenants,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const basculer_statut_devoir_lms = useCallback(
    (id_devoir: string, statut: DevoirLms['statut']) => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action pédagogique réservée"),
          description: t_ui("Seuls les enseignants peuvent modifier le statut d’un devoir."),
          variante: 'error',
        });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        devoirs_lms: precedent.devoirs_lms.map((d) =>
          d.id === id_devoir && d.id_etablissement === etablissement_actif.id
            ? { ...d, statut }
            : d
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/lms-devoirs/${encodeURIComponent(id_devoir)}/`,
              {
                methode: 'PATCH',
                corps: { statut },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({
        titre:
          statut === 'OUVERT'
            ? t_ui("Devoir ouvert aux remises")
            : statut === 'CLOTURE'
              ? t_ui("Devoir clôturé")
              : t_ui("Devoir replacé en brouillon"),
        variante: 'info',
      });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const deposer_travail_devoir_lms = useCallback(
    (saisie: {
      id_devoir: string;
      id_apprenant: string;
      lien_ou_fichier?: string;
      nom_fichier?: string;
      id_fichier_local?: string;
      taille_octets?: number;
      type_mime?: string;
      pieces_remises?: PieceJointeDevoirLms[];
      commentaire_apprenant?: string;
    }) => {
      if (id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Mode Super-administrateur en lecture seule"),
          description:
            t_ui("Un opérateur plateforme ne remet pas de copie à la place d’un apprenant."),
          variante: 'warning',
        });
        return;
      }
      const devoir = etat.devoirs_lms.find(
        (d) => d.id === saisie.id_devoir && d.id_etablissement === etablissement_actif.id
      );
      if (!devoir) return;
      if (devoir.statut === 'CLOTURE') {
        ajouter_toast({
          titre: t_ui("Remise impossible"),
          description: t_ui("Ce devoir est clôturé par l’enseignant."),
          variante: 'warning',
        });
        return;
      }
      const maintenant = new Date();
      const date_iso = maintenant.toISOString().slice(0, 10);
      const heure_iso = maintenant.toTimeString().slice(0, 5);
      const en_retard = date_iso > devoir.date_limite;
      const nouveau_statut: RemiseDevoirLms['statut'] = en_retard ? 'RENDU_EN_RETARD' : 'REMIS';

      const existante = etat.remises_devoirs_lms.find(
        (r) =>
          r.id_devoir === saisie.id_devoir &&
          r.id_apprenant === saisie.id_apprenant &&
          r.id_etablissement === etablissement_actif.id
      );
      const pieces_finales =
        saisie.pieces_remises && saisie.pieces_remises.length > 0
          ? saisie.pieces_remises
          : undefined;
      const premier_fichier = pieces_finales?.find((p) => p.id_fichier_local);
      const premier_lien = pieces_finales?.find((p) => !p.id_fichier_local && p.url);
      const nom_principal =
        saisie.nom_fichier?.trim() ||
        premier_fichier?.nom_fichier ||
        premier_fichier?.titre ||
        premier_lien?.titre;
      const nouvel_id_remise = existante?.id ?? `rem-${Date.now()}-${saisie.id_apprenant}`;
      const lien_final =
        saisie.lien_ou_fichier?.trim() ||
        premier_lien?.url ||
        nom_principal ||
        existante?.lien_ou_fichier ||
        '';
      const commentaire_final =
        saisie.commentaire_apprenant?.trim() ?? existante?.commentaire_apprenant ?? '';

      definir_etat((precedent) => {
        const remises_mises_a_jour: RemiseDevoirLms[] = existante
          ? precedent.remises_devoirs_lms.map((r) =>
              r.id === existante.id
                ? {
                    ...r,
                    statut: nouveau_statut,
                    remis_le: `${date_iso} ${heure_iso}`,
                    lien_ou_fichier: lien_final || r.lien_ou_fichier,
                    nom_fichier: nom_principal || r.nom_fichier || 'Travail_remis.pdf',
                    id_fichier_local:
                      saisie.id_fichier_local ?? premier_fichier?.id_fichier_local ?? r.id_fichier_local,
                    taille_octets:
                      saisie.taille_octets ?? premier_fichier?.taille_octets ?? r.taille_octets,
                    type_mime: saisie.type_mime ?? premier_fichier?.type_mime ?? r.type_mime,
                    pieces_remises: pieces_finales ?? r.pieces_remises,
                    commentaire_apprenant: commentaire_final || r.commentaire_apprenant,
                  }
                : r
            )
          : [
              {
                id: nouvel_id_remise,
                id_etablissement: etablissement_actif.id,
                id_devoir: saisie.id_devoir,
                id_apprenant: saisie.id_apprenant,
                statut: nouveau_statut,
                remis_le: `${date_iso} ${heure_iso}`,
                lien_ou_fichier: lien_final || undefined,
                nom_fichier: nom_principal || 'Travail_remis.pdf',
                id_fichier_local:
                  saisie.id_fichier_local ?? premier_fichier?.id_fichier_local ?? undefined,
                taille_octets: saisie.taille_octets ?? premier_fichier?.taille_octets ?? undefined,
                type_mime: saisie.type_mime ?? premier_fichier?.type_mime ?? undefined,
                pieces_remises: pieces_finales,
                commentaire_apprenant: commentaire_final || undefined,
              },
              ...precedent.remises_devoirs_lms,
            ];

        const nb_rendus_reels = remises_mises_a_jour.filter(
          (r) =>
            r.id_devoir === saisie.id_devoir &&
            r.id_etablissement === etablissement_actif.id &&
            r.statut !== 'ASSIGNE'
        ).length;

        return {
          ...precedent,
          remises_devoirs_lms: remises_mises_a_jour,
          devoirs_lms: precedent.devoirs_lms.map((d) =>
            d.id === saisie.id_devoir
              ? { ...d, nombre_rendus: Math.max(nb_rendus_reels, d.nombre_rendus) }
              : d
          ),
        };
      });

      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        const nom_fichier_srv = nom_principal || existante?.nom_fichier || 'Travail_remis.pdf';
        const id_fichier_srv =
          saisie.id_fichier_local ?? premier_fichier?.id_fichier_local ?? existante?.id_fichier_local ?? '';
        const taille_octets_srv =
          saisie.taille_octets ?? premier_fichier?.taille_octets ?? existante?.taille_octets ?? null;
        const type_mime_srv =
          saisie.type_mime ?? premier_fichier?.type_mime ?? existante?.type_mime ?? '';
        const pieces_remises_srv = pieces_finales ?? existante?.pieces_remises ?? [];
        const cible_id_remise = existante?.id ?? nouvel_id_remise;

        void executer_mutation_api(
          () =>
            existante
              ? requete_api<RemiseDevoirLms>(`${base}/lms-remises/${encodeURIComponent(existante.id)}/`, {
                  methode: 'PATCH',
                  corps: {
                    statut: nouveau_statut,
                    lien_ou_fichier: lien_final,
                    nom_fichier: nom_fichier_srv,
                    id_fichier_local: id_fichier_srv,
                    taille_octets: taille_octets_srv,
                    type_mime: type_mime_srv,
                    pieces_remises: pieces_remises_srv,
                    commentaire_apprenant: commentaire_final,
                  },
                  id_etablissement: etablissement_actif.id,
                })
              : requete_api<RemiseDevoirLms>(`${base}/lms-remises/`, {
                  methode: 'POST',
                  corps: {
                    id: nouvel_id_remise,
                    id_devoir: saisie.id_devoir,
                    id_apprenant: saisie.id_apprenant,
                    statut: nouveau_statut,
                    lien_ou_fichier: lien_final,
                    nom_fichier: nom_fichier_srv,
                    id_fichier_local: id_fichier_srv,
                    taille_octets: taille_octets_srv,
                    type_mime: type_mime_srv,
                    pieces_remises: pieces_remises_srv,
                    commentaire_apprenant: commentaire_final,
                  },
                  id_etablissement: etablissement_actif.id,
                }),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (remise_serveur) => {
              definir_etat((precedent) => ({
                ...precedent,
                remises_devoirs_lms: precedent.remises_devoirs_lms.map((r) =>
                  r.id === cible_id_remise ? { ...r, ...remise_serveur } : r
                ),
              }));
            },
          }
        );
      }

      ajouter_toast({
        titre: en_retard ? t_ui("Devoir remis (hors délai)") : t_ui("Devoir remis avec succès"),
        description: saisie.nom_fichier || saisie.lien_ou_fichier || devoir.titre,
        variante: en_retard ? 'warning' : 'success',
      });
    },
    [
      id_role_actif,
      etat.devoirs_lms,
      etat.remises_devoirs_lms,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const annuler_remise_devoir_lms = useCallback(
    (id_devoir: string, id_apprenant: string) => {
      if (id_role_actif === 'SUPER_ADMIN') return;
      const existante = etat.remises_devoirs_lms.find(
        (r) =>
          r.id_devoir === id_devoir &&
          r.id_apprenant === id_apprenant &&
          r.id_etablissement === etablissement_actif.id &&
          r.statut !== 'EVALUE'
      );
      definir_etat((precedent) => {
        const remises_mises_a_jour = precedent.remises_devoirs_lms.map((r) =>
          r.id_devoir === id_devoir &&
          r.id_apprenant === id_apprenant &&
          r.id_etablissement === etablissement_actif.id &&
          r.statut !== 'EVALUE'
            ? { ...r, statut: 'ASSIGNE' as const }
            : r
        );
        const nb_rendus = remises_mises_a_jour.filter(
          (r) =>
            r.id_devoir === id_devoir &&
            r.id_etablissement === etablissement_actif.id &&
            r.statut !== 'ASSIGNE'
        ).length;
        return {
          ...precedent,
          remises_devoirs_lms: remises_mises_a_jour,
          devoirs_lms: precedent.devoirs_lms.map((d) =>
            d.id === id_devoir ? { ...d, nombre_rendus: nb_rendus } : d
          ),
        };
      });
      if (EST_MODE_BACKEND && existante) {
        void executer_mutation_api(
          () =>
            requete_api<RemiseDevoirLms>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/lms-remises/${encodeURIComponent(existante.id)}/`,
              {
                methode: 'PATCH',
                corps: { statut: 'ASSIGNE' },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                remises_devoirs_lms: precedent.remises_devoirs_lms.map((r) =>
                  r.id === existante.id ? { ...r, ...srv } : r
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({
        titre: t_ui("Remise annulée"),
        description: t_ui("Vous pouvez modifier votre pièce jointe avant de rendre le devoir."),
        variante: 'info',
      });
    },
    [
      id_role_actif,
      etat.remises_devoirs_lms,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const evaluer_remise_devoir_lms = useCallback(
    (saisie: {
      id_devoir: string;
      id_apprenant: string;
      note_attribuee: number;
      points_par_critere?: Record<string, number>;
      commentaire_enseignant?: string;
      statut?: 'EVALUE' | 'A_REVOIR';
      synchroniser_bulletin?: boolean;
    }) => {
      if (!a_permission('pedagogie:noter') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Correction pédagogique réservée"),
          description:
            t_ui("La notation des travaux est réservée aux rôles Enseignant ou Direction des études."),
          variante: 'error',
        });
        return;
      }
      const devoir = etat.devoirs_lms.find(
        (d) => d.id === saisie.id_devoir && d.id_etablissement === etablissement_actif.id
      );
      if (!devoir) return;
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const note_bornee = Math.max(0, Math.min(devoir.points_max, saisie.note_attribuee));
      const statut_final = saisie.statut ?? 'EVALUE';
      const existante = etat.remises_devoirs_lms.find(
        (r) =>
          r.id_devoir === saisie.id_devoir &&
          r.id_apprenant === saisie.id_apprenant &&
          r.id_etablissement === etablissement_actif.id
      );
      const id_remise_cible = existante?.id ?? `rem-${Date.now()}-${saisie.id_apprenant}`;
      const id_note_sync = `gr-lms-${Date.now()}-${saisie.id_apprenant}`;
      const echelle = etablissement_actif.echelle_notation;
      const note_convertie =
        devoir.points_max > 0
          ? Number(
              ((note_bornee / devoir.points_max) * echelle).toFixed(echelle === 100 ? 0 : 2)
            )
          : 0;

      definir_etat((precedent) => {
        const remises_mises_a_jour: RemiseDevoirLms[] = existante
          ? precedent.remises_devoirs_lms.map((r) =>
              r.id === existante.id
                ? {
                    ...r,
                    statut: statut_final,
                    note_attribuee: note_bornee,
                    points_par_critere: saisie.points_par_critere ?? r.points_par_critere,
                    commentaire_enseignant:
                      saisie.commentaire_enseignant?.trim() ?? r.commentaire_enseignant,
                    evalue_le: aujourdhui,
                    evalue_par: utilisateur_actif.nom_complet,
                    synchronise_bulletin: Boolean(saisie.synchroniser_bulletin),
                  }
                : r
            )
          : [
              {
                id: id_remise_cible,
                id_etablissement: etablissement_actif.id,
                id_devoir: saisie.id_devoir,
                id_apprenant: saisie.id_apprenant,
                statut: statut_final,
                note_attribuee: note_bornee,
                points_par_critere: saisie.points_par_critere,
                commentaire_enseignant: saisie.commentaire_enseignant?.trim() || undefined,
                evalue_le: aujourdhui,
                evalue_par: utilisateur_actif.nom_complet,
                synchronise_bulletin: Boolean(saisie.synchroniser_bulletin),
              },
              ...precedent.remises_devoirs_lms,
            ];

        let notes_mises_a_jour = precedent.notes;
        let apprenants_mis_a_jour = precedent.apprenants;

        if (saisie.synchroniser_bulletin && statut_final === 'EVALUE') {
          const nouvelle_note: NoteEvaluation = {
            id: id_note_sync,
            id_etablissement: etablissement_actif.id,
            id_apprenant: saisie.id_apprenant,
            id_element: devoir.id_element,
            libelle_periode: etablissement_actif.libelle_periode_courante,
            type_evaluation: 'Devoir',
            note: note_convertie,
            note_maximale: echelle,
            verrouillee: false,
            enregistree_le: aujourdhui,
          };
          notes_mises_a_jour = [nouvelle_note, ...precedent.notes];
          const notes_apprenant = notes_mises_a_jour.filter(
            (n) => n.id_apprenant === saisie.id_apprenant
          );
          if (notes_apprenant.length > 0) {
            const moyenne = Number(
              (notes_apprenant.reduce((s, n) => s + n.note, 0) / notes_apprenant.length).toFixed(
                echelle === 100 ? 0 : 2
              )
            );
            apprenants_mis_a_jour = precedent.apprenants.map((a) =>
              a.id === saisie.id_apprenant ? { ...a, moyenne_generale: moyenne } : a
            );
          }
        }

        return {
          ...precedent,
          remises_devoirs_lms: remises_mises_a_jour,
          notes: notes_mises_a_jour,
          apprenants: apprenants_mis_a_jour,
        };
      });

      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const remise_serveur = existante
              ? await requete_api<RemiseDevoirLms>(
                  `${base}/lms-remises/${encodeURIComponent(existante.id)}/`,
                  {
                    methode: 'PATCH',
                    corps: {
                      statut: statut_final,
                      note_attribuee: note_bornee,
                      points_par_critere: saisie.points_par_critere ?? existante.points_par_critere ?? {},
                      commentaire_enseignant:
                        saisie.commentaire_enseignant?.trim() ?? existante.commentaire_enseignant ?? '',
                      synchronise_bulletin: Boolean(saisie.synchroniser_bulletin),
                    },
                    id_etablissement: etablissement_actif.id,
                  }
                )
              : await requete_api<RemiseDevoirLms>(`${base}/lms-remises/`, {
                  methode: 'POST',
                  corps: {
                    id: id_remise_cible,
                    id_devoir: saisie.id_devoir,
                    id_apprenant: saisie.id_apprenant,
                    statut: statut_final,
                    note_attribuee: note_bornee,
                    points_par_critere: saisie.points_par_critere ?? {},
                    commentaire_enseignant: saisie.commentaire_enseignant?.trim() ?? '',
                    synchronise_bulletin: Boolean(saisie.synchroniser_bulletin),
                  },
                  id_etablissement: etablissement_actif.id,
                });
            let note_serveur: NoteEvaluation | null = null;
            let apprenant_serveur: Apprenant | null = null;
            if (saisie.synchroniser_bulletin && statut_final === 'EVALUE') {
              note_serveur = await requete_api<NoteEvaluation>(`${base}/notes/`, {
                methode: 'POST',
                corps: {
                  id: id_note_sync,
                  id_apprenant: saisie.id_apprenant,
                  id_element: devoir.id_element,
                  libelle_periode: etablissement_actif.libelle_periode_courante,
                  type_evaluation: 'Devoir',
                  note: note_convertie,
                  note_maximale: echelle,
                },
                id_etablissement: etablissement_actif.id,
              });
              apprenant_serveur = await requete_api<Apprenant>(
                `${base}/apprenants/${encodeURIComponent(saisie.id_apprenant)}/`,
                { id_etablissement: etablissement_actif.id }
              ).catch(() => null);
            }
            return { remise_serveur, note_serveur, apprenant_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ remise_serveur, note_serveur, apprenant_serveur }) => {
              definir_etat((precedent) => ({
                ...precedent,
                remises_devoirs_lms: precedent.remises_devoirs_lms.map((r) =>
                  r.id === id_remise_cible ? { ...r, ...remise_serveur } : r
                ),
                notes: note_serveur
                  ? precedent.notes.map((n) => (n.id === id_note_sync ? { ...n, ...note_serveur } : n))
                  : precedent.notes,
                apprenants: apprenant_serveur
                  ? precedent.apprenants.map((a) =>
                      a.id === saisie.id_apprenant ? { ...a, ...apprenant_serveur } : a
                    )
                  : precedent.apprenants,
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action:
            statut_final === 'EVALUE'
              ? `Copie rendue (${note_bornee}/${devoir.points_max})`
              : 'Révision demandée sur devoir',
          cible: `${devoir.titre} · ${saisie.id_apprenant}`,
          categorie: 'PEDAGOGIE',
        });
      }

      ajouter_toast({
        titre:
          statut_final === 'EVALUE'
            ? t_ui("Copie notée et rendue ({p0}/{p1})", { p0: note_bornee, p1: devoir.points_max })
            : t_ui("Demande de révision envoyée"),
        description: saisie.synchroniser_bulletin
          ? t_ui("Note synchronisée avec le relevé officiel.")
          : undefined,
        variante: statut_final === 'EVALUE' ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      id_role_actif,
      etat.devoirs_lms,
      etat.remises_devoirs_lms,
      etablissement_actif.id,
      etablissement_actif.echelle_notation,
      etablissement_actif.libelle_periode_courante,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const ajouter_commentaire_devoir_lms = useCallback(
    (id_devoir: string, message: string) => {
      if (id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Mode lecture seule Super-admin"),
          description: t_ui("Les échanges pédagogiques de classe sont réservés aux acteurs du cours."),
          variante: 'warning',
        });
        return;
      }
      const texte = message.trim();
      if (!texte) return;
      const maintenant = new Date();
      const cree_le = `${maintenant.toISOString().slice(0, 10)} ${maintenant.toTimeString().slice(0, 5)}`;
      const devoir_cible = etat.devoirs_lms.find(
        (d) => d.id === id_devoir && d.id_etablissement === etablissement_actif.id
      );
      const nouveau_commentaire = {
        id: `com-${Date.now()}`,
        nom_auteur: utilisateur_actif.nom_complet,
        role_auteur: ROLES[id_role_actif].libelle_court,
        message: texte,
        cree_le,
      };
      const commentaires_maj = [
        ...(devoir_cible?.commentaires_classe ?? []),
        nouveau_commentaire,
      ];
      definir_etat((precedent) => ({
        ...precedent,
        devoirs_lms: precedent.devoirs_lms.map((d) =>
          d.id === id_devoir && d.id_etablissement === etablissement_actif.id
            ? {
                ...d,
                commentaires_classe: [...(d.commentaires_classe ?? []), nouveau_commentaire],
              }
            : d
        ),
      }));
      if (EST_MODE_BACKEND && devoir_cible) {
        void executer_mutation_api(
          () =>
            requete_api<DevoirLms>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/lms-devoirs/${encodeURIComponent(id_devoir)}/`,
              {
                methode: 'PATCH',
                corps: { commentaires_classe: commentaires_maj },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (srv) => {
              definir_etat((precedent) => ({
                ...precedent,
                devoirs_lms: precedent.devoirs_lms.map((d) =>
                  d.id === id_devoir ? { ...d, ...srv } : d
                ),
              }));
            },
          }
        );
      }
      ajouter_toast({ titre: t_ui("Commentaire publié sur le devoir"), variante: 'success' });
    },
    [
      id_role_actif,
      etat.devoirs_lms,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const promouvoir_annee_academique = useCallback(
    (nouveau_libelle_annee: string): number => {
      if (!a_permission('parametres:gerer')) {
        ajouter_toast({ titre: t_ui("Permission paramètres requise"), variante: 'error' });
        return 0;
      }
      const ids_promus: Array<{ id: string; indice_etape: Apprenant['indice_etape'] }> = [];
      etat.apprenants.forEach((a) => {
        if (
          a.id_etablissement === etablissement_actif.id &&
          a.moyenne_generale >= etablissement_actif.note_passage &&
          a.indice_etape < 5
        ) {
          ids_promus.push({
            id: a.id,
            indice_etape: (a.indice_etape + 1) as Apprenant['indice_etape'],
          });
        }
      });
      const promus = ids_promus.length;
      const carte_promus = new Map(ids_promus.map((p) => [p.id, p.indice_etape]));
      definir_etat((precedent) => ({
        ...precedent,
        etablissements: precedent.etablissements.map((e) =>
          e.id === etablissement_actif.id
            ? { ...e, annee_academique: nouveau_libelle_annee }
            : e
        ),
        apprenants: precedent.apprenants.map((a) => {
          const prochain = carte_promus.get(a.id);
          return prochain !== undefined ? { ...a, indice_etape: prochain } : a;
        }),
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            const etab_serveur = await requete_api<ConfigurationEtablissement>(`${base}/`, {
              methode: 'PATCH',
              corps: { annee_academique: nouveau_libelle_annee },
              id_etablissement: etablissement_actif.id,
            });
            const apprenants_serveur: Apprenant[] = [];
            for (const item of ids_promus) {
              const app_srv = await requete_api<Apprenant>(
                `${base}/apprenants/${encodeURIComponent(item.id)}/`,
                {
                  methode: 'PATCH',
                  corps: { indice_etape: item.indice_etape },
                  id_etablissement: etablissement_actif.id,
                }
              );
              apprenants_serveur.push(app_srv);
            }
            return { etab_serveur, apprenants_serveur };
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: ({ etab_serveur, apprenants_serveur }) => {
              const carte_apps = new Map(apprenants_serveur.map((a) => [a.id, a]));
              definir_etat((precedent) => ({
                ...precedent,
                etablissements: precedent.etablissements.map((e) =>
                  e.id === etablissement_actif.id ? { ...e, ...etab_serveur } : e
                ),
                apprenants:
                  carte_apps.size > 0
                    ? precedent.apprenants.map((a) => {
                        const srv = carte_apps.get(a.id);
                        return srv ? { ...a, ...srv } : a;
                      })
                    : precedent.apprenants,
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Passage année académique ${nouveau_libelle_annee}`,
          cible: `${promus} dossier(s) promu(s)`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Année {p0} activée", { p0: nouveau_libelle_annee }),
        description: t_ui("{p0} {p1} promu(s).", { p0: promus, p1: terminologie.apprenant_pluriel.toLowerCase() }),
        variante: 'success',
      });
      return promus;
    },
    [
      a_permission,
      etat.apprenants,
      etablissement_actif.id,
      etablissement_actif.note_passage,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      terminologie.apprenant_pluriel,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const reinitialiser_donnees_demo = useCallback(() => {
    if (EST_MODE_BACKEND) {
      ajouter_toast({
        titre: t_ui("Action désactivée en mode connecté au serveur"),
        description: t_ui("La réinitialisation des données de démonstration est disponible uniquement en mode aperçu autonome."),
        variante: 'warning',
      });
      return;
    }
    if (!EST_MODE_DEMO && !utilisateur_actif.est_super_admin_plateforme) {
      ajouter_toast({
        titre: t_ui("Action réservée à l’administration plateforme"),
        variante: 'error',
      });
      return;
    }
    localStorage.removeItem(CLE_STOCKAGE_ETAT);
    localStorage.removeItem(CLE_STOCKAGE_SESSION);
    definir_etat(obtenir_etat_persiste_defaut());
    definir_est_authentifie(false);
    definir_id_etablissement_actif(ETABLISSEMENTS_INITIAUX[0].id);
    definir_id_utilisateur_actif(UTILISATEURS_INITIAUX[1].id);
    definir_devise_active(ETABLISSEMENTS_INITIAUX[0].devise_defaut);
    definir_route_active_interne('tableau_de_bord');
    ajouter_toast({
      titre: t_ui("Données de démonstration réinitialisées"),
      description: t_ui("Les établissements internationaux et leurs jeux de données ont été restaurés."),
      variante: 'info',
    });
  }, [utilisateur_actif.est_super_admin_plateforme, ajouter_toast]);

  // Actions des modules complémentaires
  const ajouter_article_actualite = useCallback(
    (
      article: Omit<ArticleActualite, 'id' | 'id_etablissement' | 'publie_le' | 'nom_auteur'>
    ) => {
      if (!a_permission('actualites:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission actualités requise"), variante: 'error' });
        return;
      }
      const entree: ArticleActualite = {
        ...article,
        id: `news-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        publie_le: new Date().toISOString().slice(0, 10),
        nom_auteur: utilisateur_actif.nom_complet,
      };
      definir_etat((precedent) => ({
        ...precedent,
        articles_actualites: [entree, ...precedent.articles_actualites],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/actualites/`,
              {
                methode: 'POST',
                corps: {
                  id: entree.id,
                  titre: entree.titre,
                  categorie: entree.categorie,
                  resume: entree.resume,
                  contenu: entree.contenu,
                  publie_le: entree.publie_le,
                  date_evenement: entree.date_evenement || null,
                  lieu: entree.lieu ?? '',
                  epingle: entree.epingle,
                  audience: entree.audience,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Actualité publiée"), description: article.titre, variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const modifier_article_actualite = useCallback(
    (id_article: string, modifications: Partial<ArticleActualite>) => {
      if (!a_permission('actualites:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission actualités requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        articles_actualites: precedent.articles_actualites.map((n) =>
          n.id === id_article && n.id_etablissement === etablissement_actif.id
            ? { ...n, ...modifications }
            : n
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/actualites/${encodeURIComponent(id_article)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ...modifications,
                  ...(modifications.date_evenement !== undefined
                    ? { date_evenement: modifications.date_evenement || null }
                    : {}),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Actualité mise à jour"), variante: 'success' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const basculer_epingle_actualite = useCallback(
    (id_article: string) => {
      if (!a_permission('actualites:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission actualités requise"), variante: 'error' });
        return;
      }
      const existant = etat.articles_actualites.find(
        (n) => n.id === id_article && n.id_etablissement === etablissement_actif.id
      );
      definir_etat((precedent) => ({
        ...precedent,
        articles_actualites: precedent.articles_actualites.map((n) =>
          n.id === id_article && n.id_etablissement === etablissement_actif.id
            ? { ...n, epingle: !n.epingle }
            : n
        ),
      }));
      if (EST_MODE_BACKEND && existant) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/actualites/${encodeURIComponent(id_article)}/`,
              {
                methode: 'PATCH',
                corps: { epingle: !existant.epingle },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
    },
    [
      a_permission,
      id_role_actif,
      etat.articles_actualites,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const supprimer_article_actualite = useCallback(
    (id_article: string) => {
      if (!a_permission('actualites:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission actualités requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        articles_actualites: precedent.articles_actualites.filter(
          (n) => !(n.id === id_article && n.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/actualites/${encodeURIComponent(id_article)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Actualité supprimée"), variante: 'info' });
    },
    [a_permission, id_role_actif, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const mettre_a_jour_consentement_rgpd = useCallback(
    (
      id_apprenant: string,
      modifications: Partial<
        Pick<
          ConsentementRgpd,
          'droit_image' | 'traitement_donnees' | 'accord_parental' | 'consentement_sms_whatsapp'
        >
      >
    ) => {
      if (!a_permission('rgpd:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RGPD requise"), variante: 'error' });
        return;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const existe = etat.consentements_rgpd.find(
        (c) => c.id_etablissement === etablissement_actif.id && c.id_apprenant === id_apprenant
      );
      const nouvel_id = `rgpd-c-${Date.now()}`;
      definir_etat((precedent) => {
        if (existe) {
          return {
            ...precedent,
            consentements_rgpd: precedent.consentements_rgpd.map((c) =>
              c.id === existe.id
                ? {
                    ...c,
                    ...modifications,
                    mis_a_jour_le: aujourdhui,
                    mis_a_jour_par: utilisateur_actif.nom_complet,
                  }
                : c
            ),
          };
        }
        const cree: ConsentementRgpd = {
          id: nouvel_id,
          id_etablissement: etablissement_actif.id,
          id_apprenant,
          droit_image: modifications.droit_image ?? false,
          traitement_donnees: modifications.traitement_donnees ?? true,
          accord_parental: modifications.accord_parental ?? true,
          consentement_sms_whatsapp: modifications.consentement_sms_whatsapp ?? false,
          mis_a_jour_le: aujourdhui,
          mis_a_jour_par: utilisateur_actif.nom_complet,
        };
        return {
          ...precedent,
          consentements_rgpd: [cree, ...precedent.consentements_rgpd],
        };
      });
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          () =>
            existe
              ? requete_api(`${base}/rgpd-consentements/${encodeURIComponent(existe.id)}/`, {
                  methode: 'PATCH',
                  corps: {
                    ...modifications,
                    mis_a_jour_par: utilisateur_actif.nom_complet,
                  },
                  id_etablissement: etablissement_actif.id,
                })
              : requete_api(`${base}/rgpd-consentements/`, {
                  methode: 'POST',
                  corps: {
                    id: nouvel_id,
                    id_apprenant,
                    droit_image: modifications.droit_image ?? false,
                    traitement_donnees: modifications.traitement_donnees ?? true,
                    accord_parental: modifications.accord_parental ?? true,
                    consentement_sms_whatsapp: modifications.consentement_sms_whatsapp ?? false,
                    mis_a_jour_par: utilisateur_actif.nom_complet,
                  },
                  id_etablissement: etablissement_actif.id,
                }),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Consentement RGPD mis à jour"), variante: 'success' });
    },
    [
      a_permission,
      etat.consentements_rgpd,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const creer_demande_rgpd = useCallback(
    (demande: Omit<DemandeRgpd, 'id' | 'id_etablissement' | 'statut' | 'demandee_le'>) => {
      if (!a_permission('rgpd:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RGPD requise"), variante: 'error' });
        return;
      }
      const entree: DemandeRgpd = {
        ...demande,
        id: `rgpd-r-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        statut: 'EN_ATTENTE',
        demandee_le: new Date().toISOString().slice(0, 10),
      };
      definir_etat((precedent) => ({
        ...precedent,
        demandes_rgpd: [entree, ...precedent.demandes_rgpd],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/rgpd-demandes/`,
              {
                methode: 'POST',
                corps: {
                  id: entree.id,
                  id_apprenant: entree.id_apprenant,
                  type_demande: entree.type_demande,
                  statut: entree.statut,
                  demandee_le: entree.demandee_le,
                  observations: entree.observations ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Nouvelle requête RGPD (${demande.type_demande})`,
          cible: demande.id_apprenant,
          categorie: 'RBAC',
        });
      }
      ajouter_toast({ titre: t_ui("Demande RGPD enregistrée"), variante: 'info' });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const traiter_demande_rgpd = useCallback(
    (id_demande: string) => {
      if (!a_permission('rgpd:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RGPD requise"), variante: 'error' });
        return;
      }
      const aujourdhui = new Date().toISOString().slice(0, 10);
      definir_etat((precedent) => ({
        ...precedent,
        demandes_rgpd: precedent.demandes_rgpd.map((r) =>
          r.id === id_demande && r.id_etablissement === etablissement_actif.id
            ? { ...r, statut: 'TRAITEE', traitee_le: aujourdhui }
            : r
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/rgpd-demandes/${encodeURIComponent(id_demande)}/`,
              {
                methode: 'PATCH',
                corps: { statut: 'TRAITEE', traitee_le: aujourdhui },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Clôture requête RGPD',
          cible: id_demande,
          categorie: 'RBAC',
        });
      }
      ajouter_toast({ titre: t_ui("Demande RGPD marquée comme traitée"), variante: 'success' });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const anonymiser_apprenant_rgpd = useCallback(
    (id_apprenant: string) => {
      if (!a_permission('rgpd:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const etiquette = id_apprenant.slice(-4).toUpperCase();
      definir_etat((precedent) => ({
        ...precedent,
        apprenants: precedent.apprenants.map((a) =>
          a.id === id_apprenant && a.id_etablissement === etablissement_actif.id
            ? {
                ...a,
                prenom: 'Anonyme',
                nom: `RGPD-${etiquette}`,
                telephone: '0000-0000',
                courriel: undefined,
                adresse: 'Données effacées (Art. 17 RGPD)',
                lieu_naissance: 'Confidentiel',
                tuteurs: [],
                statut: 'SUSPENDU',
              }
            : a
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/apprenants/${encodeURIComponent(id_apprenant)}/anonymiser/`,
              {
                methode: 'POST',
                corps: {},
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Anonymisation RGPD (Droit à l’oubli Art. 17)',
          cible: id_apprenant,
          categorie: 'RBAC',
        });
      }
      ajouter_toast({
        titre: t_ui("Dossier anonymisé selon l’Art. 17 RGPD"),
        description: t_ui("Les données personnelles nominatives ont été effacées."),
        variante: 'warning',
      });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const creer_utilisateur_etablissement = useCallback(
    (saisie: {
      nom_complet: string;
      courriel: string;
      telephone: string;
      id_role: IdentifiantRole;
      fonction_locale: string;
      mot_de_passe_demo: string;
      double_facteur_actif: boolean;
      doit_changer_mot_de_passe?: boolean;
    }) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      if (saisie.id_role === 'SUPER_ADMIN') {
        ajouter_toast({
          titre: t_ui("Action refusée"),
          description: t_ui("Le rôle Super-Administrateur Plateforme ne peut pas être attribué ici."),
          variante: 'error',
        });
        return;
      }
      const initiales =
        saisie.nom_complet
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((m) => m[0]?.toUpperCase() ?? '')
          .join('') || 'US';

      const mot_de_passe_final = saisie.mot_de_passe_demo.trim() || 'Demo2026!';
      const fonction_finale = saisie.fonction_locale.trim() || ROLES[saisie.id_role].libelle;
      const nouvel_utilisateur: CompteUtilisateur = {
        id: `usr-${Date.now()}`,
        nom_complet: saisie.nom_complet.trim(),
        courriel: saisie.courriel.trim(),
        telephone: saisie.telephone.trim(),
        mot_de_passe_demo: EST_MODE_BACKEND ? '' : mot_de_passe_final,
        initiales_avatar: initiales,
        est_actif: true,
        double_facteur_actif: saisie.double_facteur_actif,
        doit_changer_mot_de_passe: saisie.doit_changer_mot_de_passe ?? false,
        mot_de_passe_mis_a_jour_le: new Date().toISOString().slice(0, 10),
        tentatives_connexion_echouees: 0,
        affiliations: [
          {
            id_etablissement: etablissement_actif.id,
            id_role: saisie.id_role,
            fonction_locale: fonction_finale,
          },
        ],
      };

      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: [nouvel_utilisateur, ...precedent.utilisateurs],
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            let cree = await requete_api<CompteUtilisateur>(`${base}/utilisateurs/`, {
              methode: 'POST',
              corps: {
                nom_complet: nouvel_utilisateur.nom_complet,
                courriel: nouvel_utilisateur.courriel,
                telephone: nouvel_utilisateur.telephone,
                mot_de_passe: mot_de_passe_final,
                id_role: saisie.id_role,
                fonction_locale: fonction_finale,
                ids_apprenants_lies: [],
              },
              id_etablissement: etablissement_actif.id,
            });
            if (saisie.double_facteur_actif) {
              cree = await requete_api<CompteUtilisateur>(
                `${base}/utilisateurs/${encodeURIComponent(cree.id)}/`,
                {
                  methode: 'PATCH',
                  corps: { double_facteur_actif: true },
                  id_etablissement: etablissement_actif.id,
                }
              );
            }
            return normaliser_utilisateur_api(cree);
          },
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (u_serveur) => {
              definir_etat((precedent) => ({
                ...precedent,
                utilisateurs: precedent.utilisateurs.map((u) =>
                  u.id === nouvel_utilisateur.id ? u_serveur : u
                ),
              }));
            },
          }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Création compte utilisateur (${ROLES[saisie.id_role].libelle_court})`,
          cible: `${nouvel_utilisateur.nom_complet} · ${nouvel_utilisateur.courriel}`,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui('Compte créé : {p0}', { p0: nouvel_utilisateur.nom_complet }),
        description: t_ui('Accès {p0} activé.', {
          p0: obtenir_role_localise(saisie.id_role, obtenir_langue_globale()).libelle,
        }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_utilisateur_etablissement = useCallback(
    (
      id_utilisateur: string,
      modifications: {
        nom_complet?: string;
        courriel?: string;
        telephone?: string;
        fonction_locale?: string;
      }
    ) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (
        !cible ||
        cible.est_super_admin_plateforme ||
        !cible.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ) {
        ajouter_toast({ titre: t_ui("Compte introuvable dans cet établissement"), variante: 'error' });
        return;
      }
      const est_multi_etab = cible.affiliations.length > 1 && !utilisateur_actif.est_super_admin_plateforme;
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => {
          if (u.id !== id_utilisateur) return u;
          const nom_final = est_multi_etab ? u.nom_complet : modifications.nom_complet?.trim() || u.nom_complet;
          const initiales =
            nom_final
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((m) => m[0]?.toUpperCase() ?? '')
              .join('') || u.initiales_avatar;
          return {
            ...u,
            nom_complet: nom_final,
            courriel: est_multi_etab ? u.courriel : modifications.courriel?.trim() || u.courriel,
            telephone: est_multi_etab ? u.telephone : modifications.telephone?.trim() || u.telephone,
            initiales_avatar: initiales,
            affiliations:
              modifications.fonction_locale !== undefined
                ? u.affiliations.map((aff) =>
                    aff.id_etablissement === etablissement_actif.id
                      ? { ...aff, fonction_locale: modifications.fonction_locale!.trim() || aff.fonction_locale }
                      : aff
                  )
                : u.affiliations,
          };
        }),
      }));
      if (EST_MODE_BACKEND) {
        const corps: Record<string, unknown> = {};
        if (modifications.fonction_locale !== undefined) {
          corps.fonction_locale = modifications.fonction_locale.trim();
        }
        if (!est_multi_etab) {
          if (modifications.nom_complet?.trim()) corps.nom_complet = modifications.nom_complet.trim();
          if (modifications.telephone !== undefined) corps.telephone = modifications.telephone.trim();
        }
        if (Object.keys(corps).length > 0) {
          void executer_mutation_api(
            () =>
              requete_api(
                `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
                {
                  methode: 'PATCH',
                  corps,
                  id_etablissement: etablissement_actif.id,
                }
              ),
            { id_etablissement_repli: etablissement_actif.id }
          );
        }
      }
      ajouter_toast({ titre: t_ui("Compte utilisateur mis à jour"), variante: 'success' });
    },
    [
      a_permission,
      etat.utilisateurs,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.est_super_admin_plateforme,
      ajouter_toast,
    ]
  );

  const supprimer_utilisateur_etablissement = useCallback(
    (id_utilisateur: string): boolean => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return false;
      }
      if (id_utilisateur === utilisateur_actif.id) {
        ajouter_toast({
          titre: t_ui("Suppression refusée"),
          description: t_ui("Vous ne pouvez pas supprimer votre propre compte actif."),
          variante: 'warning',
        });
        return false;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (cible?.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Compte protégé"),
          description: t_ui("Le compte Super-admin plateforme ne peut pas être supprimé."),
          variante: 'error',
        });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs
          .map((u) => {
            if (u.id !== id_utilisateur) return u;
            const restantes = u.affiliations.filter(
              (a) => a.id_etablissement !== etablissement_actif.id
            );
            return { ...u, affiliations: restantes };
          })
          .filter((u) => u.est_super_admin_plateforme || u.affiliations.length > 0),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Suppression accès utilisateur',
          cible: cible?.courriel ?? id_utilisateur,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({ titre: t_ui("Compte retiré de l’établissement"), variante: 'info' });
      return true;
    },
    [
      a_permission,
      utilisateur_actif.id,
      utilisateur_actif.nom_complet,
      etat.utilisateurs,
      etablissement_actif.id,
      executer_mutation_api,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_role_utilisateur = useCallback(
    (id_utilisateur: string, id_role: IdentifiantRole) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      if (id_role === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Rôle Super-Administrateur réservé"), variante: 'error' });
        return;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (
        !cible ||
        cible.est_super_admin_plateforme ||
        !cible.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ) {
        ajouter_toast({ titre: t_ui("Compte non rattaché à cet établissement"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => {
          if (u.id !== id_utilisateur) return u;
          return {
            ...u,
            affiliations: u.affiliations.map((a) =>
              a.id_etablissement === etablissement_actif.id ? { ...a, id_role } : a
            ),
          };
        }),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
              {
                methode: 'PATCH',
                corps: { id_role },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({
        titre: t_ui('Rôle mis à jour : {p0}', {
          p0: obtenir_role_localise(id_role, obtenir_langue_globale()).libelle_court,
        }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etat.utilisateurs,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const basculer_actif_utilisateur = useCallback(
    (id_utilisateur: string) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      if (id_utilisateur === utilisateur_actif.id) {
        ajouter_toast({
          titre: t_ui("Action impossible"),
          description: t_ui("Vous ne pouvez pas suspendre votre propre compte actif."),
          variante: 'warning',
        });
        return;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (!cible || cible.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Compte protégé"), variante: 'error' });
        return;
      }
      if (cible.affiliations.length > 1 && !utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Compte multi-établissements"),
          description: t_ui("Révoquez uniquement son accès local au lieu de désactiver le compte global."),
          variante: 'warning',
        });
        return;
      }
      const prochain_statut = cible.est_actif === false ? true : false;
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) =>
          u.id === id_utilisateur ? { ...u, est_actif: prochain_statut } : u
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
              {
                methode: 'PATCH',
                corps: { est_actif: prochain_statut },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Statut du compte modifié"), variante: 'info' });
    },
    [
      a_permission,
      utilisateur_actif.id,
      utilisateur_actif.est_super_admin_plateforme,
      etat.utilisateurs,
      etablissement_actif.id,
      executer_mutation_api,
      ajouter_toast,
    ]
  );

  const basculer_2fa_utilisateur = useCallback(
    (id_utilisateur: string) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (
        !cible ||
        cible.est_super_admin_plateforme ||
        !cible.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ) {
        return;
      }
      const prochain_2fa = !cible.double_facteur_actif;
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) =>
          u.id === id_utilisateur
            ? { ...u, double_facteur_actif: prochain_2fa }
            : u
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
              {
                methode: 'PATCH',
                corps: { double_facteur_actif: prochain_2fa },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Politique 2FA mise à jour"), variante: 'success' });
    },
    [a_permission, etat.utilisateurs, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const reinitialiser_mot_de_passe_utilisateur = useCallback(
    async (
      id_utilisateur: string,
      nouveau_mot_de_passe: string,
      options?: { doit_changer_mot_de_passe?: boolean }
    ): Promise<boolean> => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return false;
      }
      const utilisateur_cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (
        !utilisateur_cible ||
        utilisateur_cible.est_super_admin_plateforme ||
        !utilisateur_cible.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ) {
        ajouter_toast({ titre: t_ui("Compte introuvable dans cet établissement"), variante: 'error' });
        return false;
      }
      if (
        utilisateur_cible.affiliations.length > 1 &&
        !utilisateur_actif.est_super_admin_plateforme
      ) {
        ajouter_toast({
          titre: t_ui("Compte multi-établissements"),
          description: t_ui("Seul l’utilisateur ou l’opérateur SaaS peut réinitialiser ce mot de passe partagé."),
          variante: 'warning',
        });
        return false;
      }
      const politique = valider_politique_mot_de_passe(nouveau_mot_de_passe);
      if (!politique.valide) {
        ajouter_toast({
          titre: t_ui("Mot de passe non conforme"),
          description: politique.message,
          variante: 'warning',
        });
        return false;
      }
      const doit_changer =
        options?.doit_changer_mot_de_passe ?? utilisateur_cible.doit_changer_mot_de_passe ?? false;
      if (EST_MODE_BACKEND) {
        try {
          const maj = await requete_api<CompteUtilisateur>(
            `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/reinitialiser-mot-de-passe/`,
            {
              methode: 'POST',
              corps: {
                nouveau_mot_de_passe: nouveau_mot_de_passe.trim(),
                doit_changer_mot_de_passe: doit_changer,
              },
              id_etablissement: etablissement_actif.id,
            }
          );
          const u_norm = normaliser_utilisateur_api(maj);
          definir_etat((precedent) => ({
            ...precedent,
            utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? u_norm : u)),
          }));
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Réinitialisation impossible"),
            description:
              err instanceof ErreurApiDjango ? err.message : t_ui("Erreur lors de la réinitialisation."),
            variante: 'error',
          });
          return false;
        }
      } else {
        const aujourdhui = new Date().toISOString().slice(0, 10);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === id_utilisateur
              ? {
                  ...u,
                  mot_de_passe_demo: nouveau_mot_de_passe.trim(),
                  mot_de_passe_mis_a_jour_le: aujourdhui,
                  doit_changer_mot_de_passe: doit_changer,
                  tentatives_connexion_echouees: 0,
                  verrouille_jusqua: undefined,
                }
              : u
          ),
        }));
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: options?.doit_changer_mot_de_passe
            ? 'Réinitialisation mot de passe (changement exigé)'
            : 'Réinitialisation mot de passe utilisateur',
          cible: utilisateur_cible.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui("Mot de passe réinitialisé"),
        description: options?.doit_changer_mot_de_passe
          ? t_ui("L’utilisateur devra définir un nouveau mot de passe à sa prochaine connexion.")
          : t_ui("Le nouveau mot de passe est actif immédiatement."),
        variante: 'success',
      });
      return true;
    },
    [
      a_permission,
      etablissement_actif.id,
      utilisateur_actif.nom_complet,
      utilisateur_actif.est_super_admin_plateforme,
      id_role_actif,
      etat.utilisateurs,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const deverrouiller_compte_utilisateur = useCallback(
    (id_utilisateur: string) => {
      if (!a_permission('comptes:gerer')) {
        ajouter_toast({ titre: t_ui("Permission requise"), variante: 'error' });
        return;
      }
      const utilisateur_cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (
        !utilisateur_cible ||
        !utilisateur_cible.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ) {
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) =>
          u.id === id_utilisateur
            ? { ...u, tentatives_connexion_echouees: 0, verrouille_jusqua: undefined }
            : u
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/utilisateurs/${encodeURIComponent(id_utilisateur)}/debloquer/`,
              {
                methode: 'POST',
                corps: {},
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Déblocage manuel de compte verrouillé',
          cible: utilisateur_cible.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui("Compte déverrouillé"),
        description: t_ui("{p0} peut se reconnecter immédiatement.", { p0: utilisateur_cible.nom_complet }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      etat.utilisateurs,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const creer_invitation_individuelle = useCallback(
    async (saisie: {
      id_etablissement?: string;
      nom_complet: string;
      courriel: string;
      telephone?: string;
      id_role: IdentifiantRole;
      fonction_locale: string;
      double_facteur_actif?: boolean;
    }): Promise<{ ok: boolean; invitation?: InvitationUtilisateur; erreur?: string }> => {
      if (!a_permission('comptes:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        const erreur = t_ui("Permission gestion des comptes requise.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, erreur };
      }
      const id_etab_cible = saisie.id_etablissement || etablissement_actif.id;
      const etab_cible = etat.etablissements.find((e) => e.id === id_etab_cible);
      if (!etab_cible) {
        const erreur = t_ui("Établissement cible introuvable.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, erreur };
      }

      if (
        !utilisateur_actif.est_super_admin_plateforme &&
        !etablissements_accessibles.some((e) => e.id === etab_cible.id)
      ) {
        const erreur = t_ui("Vous n’avez pas accès à cet établissement.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, erreur };
      }

      const nom_propre = saisie.nom_complet.trim();
      const courriel_norm = saisie.courriel.trim().toLowerCase();
      if (!nom_propre || !valider_courriel(courriel_norm)) {
        const erreur = t_ui("Nom complet et adresse courriel valide requis.");
        ajouter_toast({ titre: erreur, variante: 'warning' });
        return { ok: false, erreur };
      }

      if (saisie.id_role === 'SUPER_ADMIN') {
        const erreur = t_ui("Le rôle Super-administrateur ne peut pas être attribué par invitation.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, erreur };
      }

      const deja_affilie = etat.utilisateurs.some(
        (u) =>
          u.courriel.trim().toLowerCase() === courriel_norm &&
          u.affiliations.some((aff) => aff.id_etablissement === etab_cible.id)
      );
      if (deja_affilie) {
        const erreur = t_ui("{p0} est déjà rattaché à {p1}.", {
          p0: courriel_norm,
          p1: etab_cible.nom_court,
        });
        ajouter_toast({ titre: t_ui("Compte déjà membre"), description: erreur, variante: 'warning' });
        return { ok: false, erreur };
      }

      const role_libelle = obtenir_role_localise(saisie.id_role, langue_active).libelle;
      const fonction_finale = saisie.fonction_locale.trim() || role_libelle;

      if (EST_MODE_BACKEND) {
        try {
          type ReponseInv = InvitationUtilisateur & {
            apercu_local?: { sujet?: string; corps?: string; lien_activation?: string };
          };
          const res = await requete_api<ReponseInv>(
            `/api/etablissements/${encodeURIComponent(etab_cible.id)}/invitations/`,
            {
              methode: 'POST',
              corps: {
                nom_complet: nom_propre,
                courriel: courriel_norm,
                telephone: (saisie.telephone ?? '').trim(),
                id_role: saisie.id_role,
                fonction_locale: fonction_finale,
                double_facteur_actif: saisie.double_facteur_actif ?? false,
              },
              id_etablissement: etab_cible.id,
            }
          );
          let jeton_extrait = res.jeton ?? '';
          if (!jeton_extrait && res.apercu_local?.lien_activation) {
            try {
              jeton_extrait =
                new URL(
                  res.apercu_local.lien_activation,
                  typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
                ).searchParams.get(PARAMETRE_URL_INVITATION) ?? '';
            } catch {
              jeton_extrait = '';
            }
          }
          const nouvelle_invitation: InvitationUtilisateur = {
            ...res,
            jeton: jeton_extrait,
            invite_par_id: res.invite_par_id ?? utilisateur_actif.id,
            sujet_courriel: res.apercu_local?.sujet ?? res.sujet_courriel ?? '',
            apercu_texte_courriel: res.apercu_local?.corps ?? res.apercu_texte_courriel ?? '',
          };
          const maintenant_iso = new Date().toISOString();
          definir_etat((precedent) => ({
            ...precedent,
            invitations_utilisateurs: [
              nouvelle_invitation,
              ...precedent.invitations_utilisateurs.map((inv) =>
                inv.id_etablissement === etab_cible.id &&
                inv.courriel.trim().toLowerCase() === courriel_norm &&
                inv.statut === 'EN_ATTENTE'
                  ? { ...inv, statut: 'REVOQUEE' as const, revoquee_le: maintenant_iso }
                  : inv
              ),
            ],
          }));
          ajouter_toast({
            titre: t_ui("Invitation envoyée (valide 48h)"),
            description: t_ui("Lien unique préparé pour {p0} sur {p1}.", {
              p0: courriel_norm,
              p1: etab_cible.nom_court,
            }),
            variante: 'success',
          });
          return { ok: true, invitation: nouvelle_invitation };
        } catch (err) {
          const erreur =
            err instanceof ErreurApiDjango ? err.message : t_ui("Erreur lors de l'envoi de l'invitation.");
          ajouter_toast({ titre: t_ui("Envoi impossible"), description: erreur, variante: 'error' });
          return { ok: false, erreur };
        }
      }

      const maintenant_ms = Date.now();
      const maintenant_iso = new Date(maintenant_ms).toISOString();
      const expire_le = calculer_expiration_48h_iso(maintenant_ms);
      const jeton = generer_jeton_invitation_securise();
      const contenu = construire_contenu_courriel_invitation({
        nom_complet: nom_propre,
        nom_etablissement: etab_cible.nom,
        nom_plateforme: etat.configuration_plateforme.nom_plateforme,
        nom_inviteur: utilisateur_actif.nom_complet,
        role_libelle,
        fonction_locale: fonction_finale,
        jeton,
        expire_le,
        langue: langue_active,
      });

      const nouvelle_invitation: InvitationUtilisateur = {
        id: `inv-${maintenant_ms}-${Math.random().toString(36).slice(2, 7)}`,
        jeton,
        id_etablissement: etab_cible.id,
        nom_etablissement: etab_cible.nom,
        nom_complet: nom_propre,
        courriel: courriel_norm,
        telephone: (saisie.telephone ?? '').trim(),
        id_role: saisie.id_role,
        fonction_locale: fonction_finale,
        double_facteur_actif: saisie.double_facteur_actif ?? false,
        statut: 'EN_ATTENTE',
        cree_le: maintenant_iso,
        expire_le,
        dernier_envoi_le: maintenant_iso,
        nombre_envois: 1,
        invite_par_id: utilisateur_actif.id,
        invite_par_nom: utilisateur_actif.nom_complet,
        origine: 'INDIVIDUELLE',
        sujet_courriel: contenu.sujet,
        apercu_texte_courriel: contenu.corps_texte,
      };

      definir_etat((precedent) => ({
        ...precedent,
        invitations_utilisateurs: [
          nouvelle_invitation,
          ...precedent.invitations_utilisateurs.map((inv) =>
            inv.id_etablissement === etab_cible.id &&
            inv.courriel.trim().toLowerCase() === courriel_norm &&
            calculer_statut_effectif_invitation(inv, maintenant_ms) === 'EN_ATTENTE'
              ? { ...inv, statut: 'REVOQUEE' as const, revoquee_le: maintenant_iso }
              : inv
          ),
        ],
      }));

      ajouter_entree_audit({
        id_etablissement: etab_cible.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: `Envoi d’invitation 48h (${ROLES[saisie.id_role].libelle_court})`,
        cible: `${nom_propre} · ${courriel_norm}`,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("Invitation générée (valide 48h)"),
        description: t_ui("Lien unique préparé pour {p0} sur {p1}.", {
          p0: courriel_norm,
          p1: etab_cible.nom_court,
        }),
        variante: 'success',
      });

      return { ok: true, invitation: nouvelle_invitation };
    },
    [
      a_permission,
      etablissement_actif.id,
      etat.etablissements,
      etat.utilisateurs,
      etat.configuration_plateforme.nom_plateforme,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.id,
      utilisateur_actif.nom_complet,
      etablissements_accessibles,
      langue_active,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const creer_invitations_groupe = useCallback(
    async (saisie: {
      id_etablissement?: string;
      origine: Extract<OrigineInvitation, 'GROUPE_TEXTE' | 'GROUPE_EXCEL'>;
      double_facteur_actif?: boolean;
      lignes: {
        nom_complet: string;
        courriel: string;
        telephone?: string;
        id_role: IdentifiantRole;
        fonction_locale: string;
      }[];
    }): Promise<{
      ok: boolean;
      creees: number;
      ignorees: number;
      invitations: InvitationUtilisateur[];
      erreur?: string;
    }> => {
      if (!a_permission('comptes:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        const erreur = t_ui("Permission gestion des comptes requise.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, creees: 0, ignorees: saisie.lignes.length, invitations: [], erreur };
      }
      const id_etab_cible = saisie.id_etablissement || etablissement_actif.id;
      const etab_cible = etat.etablissements.find((e) => e.id === id_etab_cible);
      if (!etab_cible) {
        const erreur = t_ui("Établissement cible introuvable.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, creees: 0, ignorees: saisie.lignes.length, invitations: [], erreur };
      }

      if (
        !utilisateur_actif.est_super_admin_plateforme &&
        !etablissements_accessibles.some((e) => e.id === etab_cible.id)
      ) {
        const erreur = t_ui("Vous n’avez pas accès à cet établissement.");
        ajouter_toast({ titre: erreur, variante: 'error' });
        return { ok: false, creees: 0, ignorees: saisie.lignes.length, invitations: [], erreur };
      }

      if (EST_MODE_BACKEND) {
        try {
          type ItemInv = InvitationUtilisateur & {
            apercu_local?: { sujet?: string; corps?: string; lien_activation?: string };
          };
          const res = await requete_api<{
            creees: number;
            ignorees: number;
            invitations: ItemInv[];
          }>(`/api/etablissements/${encodeURIComponent(etab_cible.id)}/invitations/groupe/`, {
            methode: 'POST',
            corps: {
              origine: saisie.origine,
              double_facteur_actif: saisie.double_facteur_actif ?? false,
              lignes: saisie.lignes,
            },
            id_etablissement: etab_cible.id,
          });
          const invitations_mappees: InvitationUtilisateur[] = (res.invitations ?? []).map((item) => {
            let jeton_extrait = item.jeton ?? '';
            if (!jeton_extrait && item.apercu_local?.lien_activation) {
              try {
                jeton_extrait =
                  new URL(
                    item.apercu_local.lien_activation,
                    typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
                  ).searchParams.get(PARAMETRE_URL_INVITATION) ?? '';
              } catch {
                jeton_extrait = '';
              }
            }
            return {
              ...item,
              jeton: jeton_extrait,
              invite_par_id: item.invite_par_id ?? utilisateur_actif.id,
              sujet_courriel: item.apercu_local?.sujet ?? item.sujet_courriel ?? '',
              apercu_texte_courriel: item.apercu_local?.corps ?? item.apercu_texte_courriel ?? '',
            };
          });
          const courriels_crees = new Set(
            invitations_mappees.map((i) => i.courriel.trim().toLowerCase())
          );
          const maintenant_iso = new Date().toISOString();
          definir_etat((precedent) => ({
            ...precedent,
            invitations_utilisateurs: [
              ...invitations_mappees,
              ...precedent.invitations_utilisateurs.map((inv) =>
                inv.id_etablissement === etab_cible.id &&
                courriels_crees.has(inv.courriel.trim().toLowerCase()) &&
                inv.statut === 'EN_ATTENTE'
                  ? { ...inv, statut: 'REVOQUEE' as const, revoquee_le: maintenant_iso }
                  : inv
              ),
            ],
          }));
          if (invitations_mappees.length === 0) {
            const erreur = t_ui("Aucune ligne valide à inviter dans ce lot.");
            ajouter_toast({ titre: erreur, variante: 'warning' });
            return { ok: false, creees: 0, ignorees: res.ignorees, invitations: [], erreur };
          }
          ajouter_toast({
            titre: t_ui("{p0} invitation(s) envoyée(s)", { p0: res.creees }),
            description:
              res.ignorees > 0
                ? t_ui("Validité 48h · {p0} ligne(s) ignorée(s) (doublon ou déjà membre).", {
                    p0: res.ignorees,
                  })
                : t_ui("Liens d’activation uniques valides pendant 48 heures."),
            variante: 'success',
          });
          return {
            ok: true,
            creees: res.creees,
            ignorees: res.ignorees,
            invitations: invitations_mappees,
          };
        } catch (err) {
          const erreur =
            err instanceof ErreurApiDjango ? err.message : t_ui("Erreur lors de l'envoi groupé.");
          ajouter_toast({ titre: t_ui("Envoi groupé impossible"), description: erreur, variante: 'error' });
          return {
            ok: false,
            creees: 0,
            ignorees: saisie.lignes.length,
            invitations: [],
            erreur,
          };
        }
      }

      const maintenant_ms = Date.now();
      const maintenant_iso = new Date(maintenant_ms).toISOString();
      const expire_le = calculer_expiration_48h_iso(maintenant_ms);
      const courriels_deja_affilies = new Set(
        etat.utilisateurs
          .filter((u) => u.affiliations.some((aff) => aff.id_etablissement === etab_cible.id))
          .map((u) => u.courriel.trim().toLowerCase())
      );

      const vus = new Set<string>();
      const nouvelles: InvitationUtilisateur[] = [];
      let ignorees = 0;

      saisie.lignes.forEach((ligne, idx) => {
        const courriel_norm = ligne.courriel.trim().toLowerCase();
        const nom_propre = ligne.nom_complet.trim();
        if (
          !nom_propre ||
          !valider_courriel(courriel_norm) ||
          vus.has(courriel_norm) ||
          courriels_deja_affilies.has(courriel_norm) ||
          ligne.id_role === 'SUPER_ADMIN'
        ) {
          ignorees += 1;
          return;
        }
        vus.add(courriel_norm);
        const jeton = generer_jeton_invitation_securise();
        const role_libelle = obtenir_role_localise(ligne.id_role, langue_active).libelle;
        const fonction_finale = ligne.fonction_locale.trim() || role_libelle;
        const contenu = construire_contenu_courriel_invitation({
          nom_complet: nom_propre,
          nom_etablissement: etab_cible.nom,
          nom_plateforme: etat.configuration_plateforme.nom_plateforme,
          nom_inviteur: utilisateur_actif.nom_complet,
          role_libelle,
          fonction_locale: fonction_finale,
          jeton,
          expire_le,
          langue: langue_active,
        });

        nouvelles.push({
          id: `inv-${maintenant_ms}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          jeton,
          id_etablissement: etab_cible.id,
          nom_etablissement: etab_cible.nom,
          nom_complet: nom_propre,
          courriel: courriel_norm,
          telephone: (ligne.telephone ?? '').trim(),
          id_role: ligne.id_role,
          fonction_locale: fonction_finale,
          double_facteur_actif: saisie.double_facteur_actif ?? false,
          statut: 'EN_ATTENTE',
          cree_le: maintenant_iso,
          expire_le,
          dernier_envoi_le: maintenant_iso,
          nombre_envois: 1,
          invite_par_id: utilisateur_actif.id,
          invite_par_nom: utilisateur_actif.nom_complet,
          origine: saisie.origine,
          sujet_courriel: contenu.sujet,
          apercu_texte_courriel: contenu.corps_texte,
        });
      });

      if (nouvelles.length === 0) {
        const erreur = t_ui("Aucune ligne valide à inviter dans ce lot.");
        ajouter_toast({ titre: erreur, variante: 'warning' });
        return { ok: false, creees: 0, ignorees, invitations: [], erreur };
      }

      definir_etat((precedent) => ({
        ...precedent,
        invitations_utilisateurs: [
          ...nouvelles,
          ...precedent.invitations_utilisateurs.map((inv) =>
            inv.id_etablissement === etab_cible.id &&
            vus.has(inv.courriel.trim().toLowerCase()) &&
            calculer_statut_effectif_invitation(inv, maintenant_ms) === 'EN_ATTENTE'
              ? { ...inv, statut: 'REVOQUEE' as const, revoquee_le: maintenant_iso }
              : inv
          ),
        ],
      }));

      ajouter_entree_audit({
        id_etablissement: etab_cible.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action:
          saisie.origine === 'GROUPE_EXCEL'
            ? `Envoi groupé d’invitations Excel (.xlsx) : ${nouvelles.length}`
            : `Envoi groupé d’invitations multi-lignes : ${nouvelles.length}`,
        cible: etab_cible.nom_court,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("{p0} invitation(s) envoyée(s)", { p0: nouvelles.length }),
        description:
          ignorees > 0
            ? t_ui("Validité 48h · {p0} ligne(s) ignorée(s) (doublon ou déjà membre).", {
                p0: ignorees,
              })
            : t_ui("Liens d’activation uniques valides pendant 48 heures."),
        variante: 'success',
      });

      return { ok: true, creees: nouvelles.length, ignorees, invitations: nouvelles };
    },
    [
      a_permission,
      etablissement_actif.id,
      etat.etablissements,
      etat.utilisateurs,
      etat.configuration_plateforme.nom_plateforme,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.id,
      utilisateur_actif.nom_complet,
      etablissements_accessibles,
      langue_active,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const renvoyer_invitation = useCallback(
    async (id_invitation: string): Promise<InvitationUtilisateur | null> => {
      if (!a_permission('comptes:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Permission gestion des comptes requise."), variante: 'error' });
        return null;
      }
      const cible = etat.invitations_utilisateurs.find((inv) => inv.id === id_invitation);
      if (!cible) return null;
      if (cible.statut === 'ACCEPTEE') {
        ajouter_toast({
          titre: t_ui("Invitation déjà acceptée"),
          variante: 'info',
        });
        return null;
      }

      if (EST_MODE_BACKEND) {
        try {
          type ReponseInv = InvitationUtilisateur & {
            apercu_local?: { sujet?: string; corps?: string; lien_activation?: string };
          };
          const res = await requete_api<ReponseInv>(
            `/api/etablissements/${encodeURIComponent(cible.id_etablissement)}/invitations/${encodeURIComponent(id_invitation)}/renvoyer/`,
            {
              methode: 'POST',
              corps: {},
              id_etablissement: cible.id_etablissement,
            }
          );
          let jeton_extrait = res.jeton ?? cible.jeton ?? '';
          if (res.apercu_local?.lien_activation) {
            try {
              jeton_extrait =
                new URL(
                  res.apercu_local.lien_activation,
                  typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
                ).searchParams.get(PARAMETRE_URL_INVITATION) ?? jeton_extrait;
            } catch {
              // conserve jeton_extrait existant
            }
          }
          const mise_a_jour: InvitationUtilisateur = {
            ...res,
            jeton: jeton_extrait,
            invite_par_id: res.invite_par_id ?? cible.invite_par_id ?? utilisateur_actif.id,
            sujet_courriel: res.apercu_local?.sujet ?? res.sujet_courriel ?? '',
            apercu_texte_courriel: res.apercu_local?.corps ?? res.apercu_texte_courriel ?? '',
          };
          definir_etat((precedent) => ({
            ...precedent,
            invitations_utilisateurs: precedent.invitations_utilisateurs.map((inv) =>
              inv.id === id_invitation ? mise_a_jour : inv
            ),
          }));
          ajouter_toast({
            titre: t_ui("Invitation renvoyée"),
            description: t_ui("Nouvelle échéance de 48h définie pour {p0}.", { p0: cible.courriel }),
            variante: 'success',
          });
          return mise_a_jour;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Renvoi impossible"),
            description: err instanceof ErreurApiDjango ? err.message : t_ui("Erreur serveur."),
            variante: 'error',
          });
          return null;
        }
      }

      const maintenant_ms = Date.now();
      const maintenant_iso = new Date(maintenant_ms).toISOString();
      const nouvelle_expiration = calculer_expiration_48h_iso(maintenant_ms);
      const nouveau_jeton =
        cible.statut === 'REVOQUEE' ? generer_jeton_invitation_securise() : cible.jeton;
      const role_libelle = obtenir_role_localise(cible.id_role, langue_active).libelle;
      const contenu = construire_contenu_courriel_invitation({
        nom_complet: cible.nom_complet,
        nom_etablissement: cible.nom_etablissement,
        nom_plateforme: etat.configuration_plateforme.nom_plateforme,
        nom_inviteur: utilisateur_actif.nom_complet,
        role_libelle,
        fonction_locale: cible.fonction_locale,
        jeton: nouveau_jeton,
        expire_le: nouvelle_expiration,
        langue: langue_active,
      });

      const mise_a_jour: InvitationUtilisateur = {
        ...cible,
        jeton: nouveau_jeton,
        statut: 'EN_ATTENTE',
        expire_le: nouvelle_expiration,
        revoquee_le: undefined,
        dernier_envoi_le: maintenant_iso,
        nombre_envois: cible.nombre_envois + 1,
        sujet_courriel: contenu.sujet,
        apercu_texte_courriel: contenu.corps_texte,
      };

      definir_etat((precedent) => ({
        ...precedent,
        invitations_utilisateurs: precedent.invitations_utilisateurs.map((inv) =>
          inv.id === id_invitation ? mise_a_jour : inv
        ),
      }));

      ajouter_entree_audit({
        id_etablissement: cible.id_etablissement,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: 'Renvoi d’invitation utilisateur (validité prolongée 48h)',
        cible: cible.courriel,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("Invitation renvoyée"),
        description: t_ui("Nouvelle échéance de 48h définie pour {p0}.", { p0: cible.courriel }),
        variante: 'success',
      });

      return mise_a_jour;
    },
    [
      a_permission,
      etat.invitations_utilisateurs,
      etat.configuration_plateforme.nom_plateforme,
      langue_active,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.id,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const revoquer_invitation = useCallback(
    async (id_invitation: string): Promise<boolean> => {
      if (!a_permission('comptes:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Permission gestion des comptes requise."), variante: 'error' });
        return false;
      }
      const cible = etat.invitations_utilisateurs.find((inv) => inv.id === id_invitation);
      if (!cible) return false;
      if (cible.statut === 'ACCEPTEE') {
        ajouter_toast({
          titre: t_ui("Action impossible"),
          description: t_ui("Cette invitation a déjà été activée."),
          variante: 'warning',
        });
        return false;
      }
      if (EST_MODE_BACKEND) {
        try {
          const maj = await requete_api<InvitationUtilisateur>(
            `/api/etablissements/${encodeURIComponent(cible.id_etablissement)}/invitations/${encodeURIComponent(id_invitation)}/revoquer/`,
            {
              methode: 'POST',
              corps: {},
              id_etablissement: cible.id_etablissement,
            }
          );
          definir_etat((precedent) => ({
            ...precedent,
            invitations_utilisateurs: precedent.invitations_utilisateurs.map((inv) =>
              inv.id === id_invitation ? { ...inv, ...maj } : inv
            ),
          }));
          ajouter_toast({
            titre: t_ui("Invitation révoquée"),
            description: t_ui("Le lien de {p0} n’est plus utilisable.", { p0: cible.courriel }),
            variante: 'info',
          });
          return true;
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Révocation impossible"),
            description: err instanceof ErreurApiDjango ? err.message : t_ui("Erreur serveur."),
            variante: 'error',
          });
          return false;
        }
      }
      const maintenant_iso = new Date().toISOString();
      definir_etat((precedent) => ({
        ...precedent,
        invitations_utilisateurs: precedent.invitations_utilisateurs.map((inv) =>
          inv.id === id_invitation
            ? { ...inv, statut: 'REVOQUEE', revoquee_le: maintenant_iso }
            : inv
        ),
      }));
      ajouter_entree_audit({
        id_etablissement: cible.id_etablissement,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: 'Révocation de lien d’invitation',
        cible: cible.courriel,
        categorie: 'AUTH',
      });
      ajouter_toast({
        titre: t_ui("Invitation révoquée"),
        description: t_ui("Le lien de {p0} n’est plus utilisable.", { p0: cible.courriel }),
        variante: 'info',
      });
      return true;
    },
    [
      a_permission,
      etat.invitations_utilisateurs,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const supprimer_invitation = useCallback(
    (id_invitation: string) => {
      if (!a_permission('comptes:gerer') && !utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Permission gestion des comptes requise."), variante: 'error' });
        return;
      }
      const cible = etat.invitations_utilisateurs.find((inv) => inv.id === id_invitation);
      definir_etat((precedent) => ({
        ...precedent,
        invitations_utilisateurs: precedent.invitations_utilisateurs.filter(
          (inv) => inv.id !== id_invitation
        ),
      }));
      if (EST_MODE_BACKEND && cible) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(cible.id_etablissement)}/invitations/${encodeURIComponent(id_invitation)}/`,
              {
                methode: 'DELETE',
                id_etablissement: cible.id_etablissement,
              }
            ),
          { id_etablissement_repli: cible.id_etablissement }
        );
      } else if (cible) {
        ajouter_entree_audit({
          id_etablissement: cible.id_etablissement,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Suppression d’historique d’invitation',
          cible: cible.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({ titre: t_ui("Invitation supprimée"), variante: 'info' });
    },
    [
      a_permission,
      etat.invitations_utilisateurs,
      executer_mutation_api,
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const resoudre_invitation_par_jeton = useCallback(
    (jeton: string) => {
      const propre = (jeton || '').trim();
      if (!propre) return { trouve: false };
      const invitation = etat.invitations_utilisateurs.find((inv) => inv.jeton === propre);
      if (!invitation) return { trouve: false };
      const etablissement = etat.etablissements.find(
        (e) => e.id === invitation.id_etablissement
      );
      const statut_effectif = calculer_statut_effectif_invitation(invitation);
      const utilisateur_existant = etat.utilisateurs.some(
        (u) => u.courriel.trim().toLowerCase() === invitation.courriel.trim().toLowerCase()
      );
      return {
        trouve: true,
        statut_effectif,
        invitation,
        etablissement,
        utilisateur_existant,
      };
    },
    [etat.invitations_utilisateurs, etat.etablissements, etat.utilisateurs]
  );

  const activer_invitation_avec_mot_de_passe = useCallback(
    async (
      jeton: string,
      mot_de_passe: string,
      mot_de_passe_actuel?: string
    ): Promise<{ ok: boolean; erreur?: string }> => {
      const propre = (jeton || '').trim();
      if (!propre) {
        return { ok: false, erreur: t_ui("Lien d’invitation introuvable ou invalide.") };
      }

      if (EST_MODE_BACKEND) {
        if (mot_de_passe.trim()) {
          const politique = valider_politique_mot_de_passe(mot_de_passe, langue_active);
          if (!politique.valide) {
            return { ok: false, erreur: politique.message };
          }
        } else if (!mot_de_passe_actuel) {
          return { ok: false, erreur: t_ui("Mot de passe requis pour activer votre accès.") };
        }
        try {
          const verif = await verifier_invitation_api(propre).catch(() => null);
          const session_api = await activer_invitation_api(propre, {
            ...(mot_de_passe.trim() ? { mot_de_passe: mot_de_passe.trim() } : {}),
            ...(mot_de_passe_actuel ? { mot_de_passe_actuel } : {}),
          });
          const utilisateur = session_api.utilisateur;
          const etabs = Array.isArray(session_api.etablissements) ? session_api.etablissements : [];
          const id_etab_invite =
            verif?.etablissement?.id ??
            utilisateur.affiliations[utilisateur.affiliations.length - 1]?.id_etablissement ??
            etabs[0]?.id;
          const etab_cible = etabs.find((e) => e.id === id_etab_invite) ?? etabs[0];
          const affiliation = utilisateur.affiliations.find(
            (a) => a.id_etablissement === etab_cible?.id
          );
          const role_cible =
            verif?.invitation?.id_role ?? affiliation?.id_role ?? 'APPRENANT';

          definir_etat((precedent) => ({
            ...precedent,
            utilisateurs: [utilisateur],
            etablissements: etabs,
            surcharges_permissions: extraire_surcharges_permissions_etablissements(
              etabs,
              precedent.surcharges_permissions
            ),
          }));
          definir_id_utilisateur_actif(utilisateur.id);
          definir_surcharge_role(null);
          definir_id_apprenant_selectionne(null);
          if (etab_cible) {
            definir_id_etablissement_actif(etab_cible.id);
            definir_devise_active(etab_cible.devise_defaut);
          }

          if (role_cible === 'PARENT') {
            definir_route_active_interne('portail_parent');
          } else if (role_cible === 'APPRENANT') {
            definir_route_active_interne('portail_apprenant');
          } else if (role_cible === 'ENSEIGNANT') {
            definir_route_active_interne('portail_enseignant');
          } else {
            definir_route_active_interne('tableau_de_bord');
          }

          definir_est_authentifie(true);
          definir_mode_affichage('espace_travail');
          definir_ecran_connexion_ouvert(false);
          ouvrir_activation_invitation(null);
          if (etab_cible) {
            void rafraichir_donnees_etablissement_courant(etab_cible.id, role_cible, utilisateur);
          }
          ajouter_toast({
            titre: t_ui("Compte activé avec succès"),
            description: etab_cible
              ? t_ui("Bienvenue sur {p0} ({p1}).", {
                  p0: etab_cible.nom,
                  p1: affiliation?.fonction_locale ?? role_cible,
                })
              : undefined,
            variante: 'success',
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            erreur:
              err instanceof ErreurApiDjango
                ? err.message
                : t_ui("Impossible d’activer cette invitation."),
          };
        }
      }

      const invitation = etat.invitations_utilisateurs.find((inv) => inv.jeton === propre);
      if (!invitation) {
        return { ok: false, erreur: t_ui("Lien d’invitation introuvable ou invalide.") };
      }

      if (invitation.id_role === 'SUPER_ADMIN') {
        return { ok: false, erreur: t_ui("Rôle non autorisé sur cette invitation.") };
      }

      const statut_effectif = calculer_statut_effectif_invitation(invitation);
      if (statut_effectif === 'ACCEPTEE') {
        return {
          ok: false,
          erreur: t_ui("Ce lien d’invitation a déjà été utilisé. Connectez-vous avec votre mot de passe."),
        };
      }
      if (statut_effectif === 'REVOQUEE') {
        return {
          ok: false,
          erreur: t_ui("Cette invitation a été révoquée par un administrateur."),
        };
      }
      if (statut_effectif === 'EXPIREE') {
        return {
          ok: false,
          erreur: t_ui("Ce lien d’invitation a expiré (validité 48h dépassée). Demandez un renvoi à votre établissement."),
        };
      }

      const politique = valider_politique_mot_de_passe(mot_de_passe, langue_active);
      if (!politique.valide) {
        return { ok: false, erreur: politique.message };
      }

      const etab_cible = etat.etablissements.find((e) => e.id === invitation.id_etablissement);
      if (!etab_cible) {
        return { ok: false, erreur: t_ui("L’établissement associé n’existe plus.") };
      }

      const maintenant_iso = new Date().toISOString();
      const aujourdhui = maintenant_iso.slice(0, 10);
      const courriel_norm = invitation.courriel.trim().toLowerCase();
      const utilisateur_existant = etat.utilisateurs.find(
        (u) => u.courriel.trim().toLowerCase() === courriel_norm
      );

      if (utilisateur_existant) {
        if (utilisateur_existant.est_super_admin_plateforme) {
          return {
            ok: false,
            erreur: t_ui("Ce compte opérateur plateforme ne peut pas être modifié par invitation."),
          };
        }
        const session_correspondante =
          est_authentifie &&
          utilisateur_actif.courriel.trim().toLowerCase() === courriel_norm;
        if (
          !session_correspondante &&
          (!mot_de_passe_actuel || mot_de_passe_actuel !== utilisateur_existant.mot_de_passe_demo)
        ) {
          return {
            ok: false,
            erreur: t_ui("Mot de passe actuel requis ou incorrect pour associer ce compte existant."),
          };
        }
      }

      let id_utilisateur_cible = utilisateur_existant?.id ?? `usr-inv-${Date.now()}`;

      const nouvelle_affiliation = {
        id_etablissement: invitation.id_etablissement,
        id_role: invitation.id_role,
        fonction_locale: invitation.fonction_locale,
      };

      definir_etat((precedent) => {
        const existe_encore = precedent.utilisateurs.find(
          (u) => u.courriel.trim().toLowerCase() === courriel_norm
        );

        let utilisateurs_suivants: CompteUtilisateur[];
        if (existe_encore) {
          id_utilisateur_cible = existe_encore.id;
          const a_deja_aff = existe_encore.affiliations.some(
            (aff) => aff.id_etablissement === invitation.id_etablissement
          );
          utilisateurs_suivants = precedent.utilisateurs.map((u) =>
            u.id === existe_encore.id
              ? {
                  ...u,
                  est_actif: true,
                  mot_de_passe_demo: mot_de_passe.trim(),
                  mot_de_passe_mis_a_jour_le: aujourdhui,
                  doit_changer_mot_de_passe: false,
                  tentatives_connexion_echouees: 0,
                  verrouille_jusqua: undefined,
                  double_facteur_actif:
                    u.double_facteur_actif || invitation.double_facteur_actif,
                  affiliations: a_deja_aff
                    ? u.affiliations.map((aff) =>
                        aff.id_etablissement === invitation.id_etablissement
                          ? nouvelle_affiliation
                          : aff
                      )
                    : [...u.affiliations, nouvelle_affiliation],
                }
              : u
          );
        } else {
          const initiales =
            invitation.nom_complet
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((m) => m[0]?.toUpperCase() ?? '')
              .join('') || 'UT';

          const nouveau_compte: CompteUtilisateur = {
            id: id_utilisateur_cible,
            nom_complet: invitation.nom_complet,
            courriel: courriel_norm,
            telephone: invitation.telephone || etab_cible.telephone || '',
            mot_de_passe_demo: mot_de_passe.trim(),
            initiales_avatar: initiales,
            est_actif: true,
            double_facteur_actif: invitation.double_facteur_actif,
            doit_changer_mot_de_passe: false,
            mot_de_passe_mis_a_jour_le: aujourdhui,
            tentatives_connexion_echouees: 0,
            affiliations: [nouvelle_affiliation],
          };
          utilisateurs_suivants = [nouveau_compte, ...precedent.utilisateurs];
        }

        return {
          ...precedent,
          utilisateurs: utilisateurs_suivants,
          invitations_utilisateurs: precedent.invitations_utilisateurs.map((inv) =>
            inv.id === invitation.id
              ? { ...inv, statut: 'ACCEPTEE', acceptee_le: maintenant_iso }
              : inv
          ),
        };
      });

      definir_id_utilisateur_actif(id_utilisateur_cible);
      definir_surcharge_role(null);
      definir_id_apprenant_selectionne(null);
      definir_id_etablissement_actif(etab_cible.id);
      definir_devise_active(etab_cible.devise_defaut);

      if (invitation.id_role === 'PARENT') {
        definir_route_active_interne('portail_parent');
      } else if (invitation.id_role === 'APPRENANT') {
        definir_route_active_interne('portail_apprenant');
      } else if (invitation.id_role === 'ENSEIGNANT') {
        definir_route_active_interne('portail_enseignant');
      } else {
        definir_route_active_interne('tableau_de_bord');
      }

      definir_est_authentifie(true);
      definir_mode_affichage('espace_travail');
      definir_ecran_connexion_ouvert(false);
      ouvrir_activation_invitation(null);

      ajouter_entree_audit({
        id_etablissement: etab_cible.id,
        nom_acteur: invitation.nom_complet,
        role_acteur: ROLES[invitation.id_role].libelle,
        action: 'Activation de compte via lien d’invitation sécurisé',
        cible: courriel_norm,
        categorie: 'AUTH',
      });

      ajouter_toast({
        titre: t_ui("Compte activé avec succès"),
        description: t_ui("Bienvenue sur {p0} ({p1}).", {
          p0: etab_cible.nom,
          p1: invitation.fonction_locale,
        }),
        variante: 'success',
      });

      return { ok: true };
    },
    [
      etat.invitations_utilisateurs,
      etat.etablissements,
      etat.utilisateurs,
      est_authentifie,
      utilisateur_actif.courriel,
      langue_active,
      ouvrir_activation_invitation,
      rafraichir_donnees_etablissement_courant,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const importer_donnees_lot = useCallback(
    (saisie: {
      cible: LotImportation['cible'];
      nom_fichier: string;
      apprenants?: Apprenant[];
      notes?: Omit<NoteEvaluation, 'id' | 'id_etablissement'>[];
      paiements?: {
        id_apprenant: string;
        montant_htg: number;
        mode_paiement: PaiementEnregistre['mode_paiement'];
        libelle: string;
      }[];
      unites?: UniteAcademique[];
    }) => {
      if (!a_permission('importations:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission importations requise"), variante: 'error' });
        return;
      }
      let nombre = 0;
      const maintenant = new Date();
      const completer = (n: number) => String(n).padStart(2, '0');
      const horodatage = `${maintenant.getFullYear()}-${completer(
        maintenant.getMonth() + 1
      )}-${completer(maintenant.getDate())} ${completer(maintenant.getHours())}:${completer(
        maintenant.getMinutes()
      )}`;
      const base_ts = Date.now();
      const notes_horodatees: NoteEvaluation[] =
        saisie.cible === 'NOTES' && saisie.notes?.length
          ? saisie.notes.map((n, index) => ({
              ...n,
              id: `gr-imp-${base_ts}-${index}`,
              id_etablissement: etablissement_actif.id,
            }))
          : [];
      const aujourdhui = maintenant.toISOString().slice(0, 10);
      const paiements_horodates: PaiementEnregistre[] =
        saisie.cible === 'PAIEMENTS' && saisie.paiements?.length
          ? saisie.paiements.map((p, index) => ({
              id: `pay-imp-${base_ts}-${index}`,
              id_etablissement: etablissement_actif.id,
              numero_recu: `REC-${etablissement_actif.code}-IMP-${String(1000 + index)}`,
              id_apprenant: p.id_apprenant,
              montant_htg: p.montant_htg,
              mode_paiement: p.mode_paiement,
              libelle: p.libelle,
              paye_le: aujourdhui,
              encaisse_par: `${utilisateur_actif.nom_complet} (Import CSV)`,
              statut: 'VALIDE',
            }))
          : [];

      if (saisie.cible === 'APPRENANTS' && saisie.apprenants?.length) {
        nombre = saisie.apprenants.length;
      } else if (saisie.cible === 'NOTES' && notes_horodatees.length) {
        nombre = notes_horodatees.length;
      } else if (saisie.cible === 'PAIEMENTS' && paiements_horodates.length) {
        nombre = paiements_horodates.length;
      } else if (saisie.cible === 'UNITES' && saisie.unites?.length) {
        nombre = saisie.unites.length;
      }

      const id_lot = `imp-${base_ts}`;

      definir_etat((precedent) => {
        let apprenants_suivants = precedent.apprenants;
        let notes_suivantes = precedent.notes;
        let paiements_suivants = precedent.paiements;
        let unites_suivantes = precedent.unites;

        if (saisie.cible === 'APPRENANTS' && saisie.apprenants?.length) {
          apprenants_suivants = [...saisie.apprenants, ...precedent.apprenants];
        } else if (saisie.cible === 'NOTES' && notes_horodatees.length) {
          notes_suivantes = [...notes_horodatees, ...precedent.notes];
        } else if (saisie.cible === 'PAIEMENTS' && paiements_horodates.length) {
          paiements_suivants = [...paiements_horodates, ...precedent.paiements];
          apprenants_suivants = precedent.apprenants.map((a) => {
            const ajoute = saisie.paiements!
              .filter((p) => p.id_apprenant === a.id)
              .reduce((somme, p) => somme + p.montant_htg, 0);
            if (!ajoute) return a;
            const nouveau_paye = a.total_paye_htg + ajoute;
            const statut_paiement: Apprenant['statut_paiement'] =
              nouveau_paye >= a.total_du_htg
                ? 'A_JOUR'
                : nouveau_paye >= a.total_du_htg * 0.4
                  ? 'PARTIEL'
                  : 'EN_RETARD';
            return { ...a, total_paye_htg: nouveau_paye, statut_paiement };
          });
        } else if (saisie.cible === 'UNITES' && saisie.unites?.length) {
          unites_suivantes = [...precedent.unites, ...saisie.unites];
        }

        const journal: LotImportation = {
          id: id_lot,
          id_etablissement: etablissement_actif.id,
          cible: saisie.cible,
          nom_fichier: saisie.nom_fichier,
          lignes_importees: nombre,
          importe_le: horodatage,
          importe_par: utilisateur_actif.nom_complet,
        };

        return {
          ...precedent,
          apprenants: apprenants_suivants,
          notes: notes_suivantes,
          paiements: paiements_suivants,
          unites: unites_suivantes,
          journaux_importations: [journal, ...precedent.journaux_importations],
        };
      });

      if (EST_MODE_BACKEND && nombre > 0) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            if (saisie.cible === 'APPRENANTS' && saisie.apprenants?.length) {
              for (const a of saisie.apprenants) {
                await requete_api(`${base}/apprenants/`, {
                  methode: 'POST',
                  corps: {
                    id: a.id,
                    matricule: a.matricule,
                    prenom: a.prenom,
                    nom: a.nom,
                    sexe: a.sexe,
                    date_naissance: a.date_naissance,
                    lieu_naissance: a.lieu_naissance,
                    telephone: a.telephone,
                    courriel: a.courriel ?? '',
                    adresse: a.adresse,
                    id_unite: a.id_unite,
                    libelle_niveau: a.libelle_niveau,
                    date_inscription: a.date_inscription,
                    indice_etape: a.indice_etape,
                    statut: a.statut,
                    total_du_htg: a.total_du_htg,
                    pourcentage_bourse: a.pourcentage_bourse ?? 0,
                    dossier_complet: a.dossier_complet,
                    pieces_manquantes: a.pieces_manquantes ?? [],
                    tuteurs: a.tuteurs ?? [],
                    echeancier: a.echeancier ?? [],
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
            } else if (saisie.cible === 'NOTES' && notes_horodatees.length) {
              for (const n of notes_horodatees) {
                await requete_api(`${base}/notes/`, {
                  methode: 'POST',
                  corps: {
                    id: n.id,
                    id_apprenant: n.id_apprenant,
                    id_element: n.id_element,
                    libelle_periode: n.libelle_periode,
                    type_evaluation: n.type_evaluation,
                    note: n.note,
                    note_maximale: n.note_maximale,
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
            } else if (saisie.cible === 'PAIEMENTS' && paiements_horodates.length) {
              for (const p of paiements_horodates) {
                await requete_api(`${base}/paiements/`, {
                  methode: 'POST',
                  corps: {
                    id: p.id,
                    id_apprenant: p.id_apprenant,
                    montant_htg: p.montant_htg,
                    mode_paiement: p.mode_paiement,
                    libelle: p.libelle,
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
            } else if (saisie.cible === 'UNITES' && saisie.unites?.length) {
              for (const u of saisie.unites) {
                await requete_api(`${base}/unites/`, {
                  methode: 'POST',
                  corps: {
                    id: u.id,
                    code: u.code,
                    nom: u.nom,
                    categorie: u.categorie,
                    niveau_ou_duree: u.niveau_ou_duree,
                    indication_horaire: u.indication_horaire ?? '',
                    capacite: u.capacite,
                    frais_scolarite_htg: u.frais_scolarite_htg,
                    frais_inscription_htg: u.frais_inscription_htg,
                    repartition_facturation: u.repartition_facturation,
                    responsable_nom: u.responsable_nom ?? '',
                  },
                  id_etablissement: etablissement_actif.id,
                });
              }
            }
            await requete_api(`${base}/importations/`, {
              methode: 'POST',
              corps: {
                id: id_lot,
                cible: saisie.cible,
                nom_fichier: saisie.nom_fichier,
                lignes_importees: nombre,
                importe_par: utilisateur_actif.nom_complet,
              },
              id_etablissement: etablissement_actif.id,
            });
            await rafraichir_donnees_etablissement_courant(etablissement_actif.id);
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Importation CSV [${saisie.cible}]`,
          cible: `${saisie.nom_fichier} (${nombre} lignes)`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Import {p0} réussi", { p0: saisie.cible }),
        description: t_ui("{p0} ligne(s) intégrée(s) depuis {p1}.", { p0: nombre, p1: saisie.nom_fichier }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etablissement_actif.id,
      etablissement_actif.code,
      executer_mutation_api,
      rafraichir_donnees_etablissement_courant,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const attribuer_badge_apprenant = useCallback(
    (
      attribution: Omit<
        AttributionBadge,
        'id' | 'id_etablissement' | 'attribue_le' | 'attribue_par'
      >
    ) => {
      if (!a_permission('badges:gerer') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Permission badges requise"), variante: 'error' });
        return;
      }
      const entree: AttributionBadge = {
        ...attribution,
        id: `bdg-${Date.now()}`,
        id_etablissement: etablissement_actif.id,
        attribue_le: new Date().toISOString().slice(0, 10),
        attribue_par: utilisateur_actif.nom_complet,
      };
      definir_etat((precedent) => ({
        ...precedent,
        badges_attribues: [entree, ...precedent.badges_attribues],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/badges/`,
              {
                methode: 'POST',
                corps: {
                  id: entree.id,
                  id_apprenant: entree.id_apprenant,
                  titre_badge: entree.titre_badge,
                  categorie: entree.categorie,
                  attribue_le: entree.attribue_le,
                  attribue_par: entree.attribue_par,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Badge attribué : {p0}", { p0: attribution.titre_badge }), variante: 'success' });
    },
    [
      a_permission,
      id_role_actif,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      ajouter_toast,
    ]
  );

  const journaliser_scan_badge = useCallback(
    (id_apprenant: string, resultat: 'AUTORISE' | 'ALERTE_SOLDE' | 'SUSPENDU') => {
      if (!a_permission('badges:gerer') || id_role_actif === 'SUPER_ADMIN') {
        return;
      }
      if (EST_MODE_BACKEND) return;
      const apprenant = etat.apprenants.find(
        (item) => item.id === id_apprenant && item.id_etablissement === etablissement_actif.id
      );
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: `Contrôle d’accès QR (${resultat})`,
        cible: apprenant
          ? `${apprenant.matricule} · ${apprenant.prenom} ${apprenant.nom}`
          : id_apprenant,
        categorie: 'DOCUMENT',
      });
    },
    [
      a_permission,
      etat.apprenants,
      etablissement_actif.id,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
    ]
  );

  const creer_fil_discussion = useCallback(
    async (saisie: {
      sujet: string;
      nom_interlocuteur: string;
      role_interlocuteur: string;
      categorie: FilDiscussionDirecte['categorie'];
      message_initial: string;
    }): Promise<string> => {
      if (!a_permission('messagerie:utiliser') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Messagerie non autorisée pour ce profil"), variante: 'error' });
        return '';
      }
      const id = `thr-${Date.now()}`;
      const libelle_heure = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const contenu_initial = saisie.message_initial.trim();
      const fil: FilDiscussionDirecte = {
        id,
        id_etablissement: etablissement_actif.id,
        sujet: saisie.sujet.trim(),
        nom_interlocuteur: saisie.nom_interlocuteur.trim(),
        role_interlocuteur: saisie.role_interlocuteur.trim(),
        categorie: saisie.categorie,
        messages_non_lus: 0,
        mis_a_jour_le: `Aujourd’hui ${libelle_heure}`,
        messages: [
          {
            id: `m-${Date.now()}`,
            nom_expediteur: utilisateur_actif.nom_complet,
            role_expediteur: ROLES[id_role_actif].libelle_court,
            contenu: contenu_initial,
            envoye_le: `Aujourd’hui ${libelle_heure}`,
            est_de_moi: true,
          },
        ],
      };
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        const res = await executer_mutation_api(
          async () => {
            const fil_cree = await requete_api<FilDiscussionDirecte>(`${base}/messagerie/`, {
              methode: 'POST',
              corps: {
                id,
                sujet: fil.sujet,
                nom_interlocuteur: fil.nom_interlocuteur,
                role_interlocuteur: fil.role_interlocuteur,
                categorie: fil.categorie,
                messages_non_lus: 0,
              },
              id_etablissement: etablissement_actif.id,
            });
            const msg_cree = contenu_initial
              ? await requete_api<MessageDirect>(`${base}/messagerie/${encodeURIComponent(id)}/repondre/`, {
                  methode: 'POST',
                  corps: { contenu: contenu_initial },
                  id_etablissement: etablissement_actif.id,
                })
              : null;
            return {
              ...fil_cree,
              messages: msg_cree ? [{ ...msg_cree, est_de_moi: true }] : [],
            } as FilDiscussionDirecte;
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
        if (!res) return '';
        definir_etat((precedent) => ({
          ...precedent,
          fils_discussion: [res, ...precedent.fils_discussion],
        }));
        ajouter_toast({ titre: t_ui("Nouvelle discussion ouverte"), variante: 'success' });
        return res.id;
      }
      definir_etat((precedent) => ({
        ...precedent,
        fils_discussion: [fil, ...precedent.fils_discussion],
      }));
      ajouter_toast({ titre: t_ui("Nouvelle discussion ouverte"), variante: 'success' });
      return id;
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const envoyer_message_direct = useCallback(
    (id_fil: string, contenu: string) => {
      if (!a_permission('messagerie:utiliser') || id_role_actif === 'SUPER_ADMIN') {
        ajouter_toast({ titre: t_ui("Messagerie non autorisée pour ce profil"), variante: 'error' });
        return;
      }
      const texte = contenu.trim();
      if (!texte) return;
      const libelle_heure = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const id_msg_temp = `m-${Date.now()}`;
      definir_etat((precedent) => ({
        ...precedent,
        fils_discussion: precedent.fils_discussion.map((f) =>
          f.id === id_fil && f.id_etablissement === etablissement_actif.id
            ? {
                ...f,
                messages_non_lus: 0,
                mis_a_jour_le: `Aujourd’hui ${libelle_heure}`,
                messages: [
                  ...f.messages,
                  {
                    id: id_msg_temp,
                    nom_expediteur: utilisateur_actif.nom_complet,
                    role_expediteur: ROLES[id_role_actif].libelle_court,
                    contenu: texte,
                    envoye_le: `Aujourd’hui ${libelle_heure}`,
                    est_de_moi: true,
                  },
                ],
              }
            : f
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api<MessageDirect>(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/messagerie/${encodeURIComponent(id_fil)}/repondre/`,
              {
                methode: 'POST',
                corps: { contenu: texte },
                id_etablissement: etablissement_actif.id,
              }
            ),
          {
            id_etablissement_repli: etablissement_actif.id,
            onSuccess: (msg_serveur) => {
              definir_etat((precedent) => ({
                ...precedent,
                fils_discussion: precedent.fils_discussion.map((f) =>
                  f.id === id_fil
                    ? {
                        ...f,
                        messages: f.messages.map((m) =>
                          m.id === id_msg_temp ? { ...msg_serveur, est_de_moi: true } : m
                        ),
                      }
                    : f
                ),
              }));
            },
          }
        );
      }
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_toast,
    ]
  );

  const marquer_fil_lu = useCallback(
    (id_fil: string) => {
      const fil = etat.fils_discussion.find((f) => f.id === id_fil);
      definir_etat((precedent) => ({
        ...precedent,
        fils_discussion: precedent.fils_discussion.map((f) =>
          f.id === id_fil ? { ...f, messages_non_lus: 0 } : f
        ),
      }));
      if (EST_MODE_BACKEND && fil && fil.messages_non_lus > 0) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(fil.id_etablissement)}/messagerie/${encodeURIComponent(id_fil)}/`,
              {
                methode: 'PATCH',
                corps: { messages_non_lus: 0 },
                id_etablissement: fil.id_etablissement,
              }
            ),
          { id_etablissement_repli: fil.id_etablissement }
        );
      }
    },
    [etat.fils_discussion, executer_mutation_api]
  );

  const mettre_a_jour_profil_utilisateur = useCallback(
    (
      modifications: Partial<
        Pick<
          CompteUtilisateur,
          | 'nom_complet'
          | 'courriel'
          | 'nom_utilisateur'
          | 'telephone'
          | 'url_avatar'
          | 'initiales_avatar'
          | 'biographie'
          | 'poste'
          | 'departement'
          | 'ville'
          | 'pays'
          | 'url_linkedin'
          | 'langue_preferee'
          | 'preferences_notifications'
          | 'double_facteur_actif'
        >
      >
    ) => {
      const initiales_suivantes =
        modifications.nom_complet !== undefined
          ? modifications.nom_complet
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((m) => m[0]?.toUpperCase() ?? '')
              .join('') || utilisateur_actif.initiales_avatar
          : modifications.initiales_avatar ?? utilisateur_actif.initiales_avatar;

      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) =>
          u.id === utilisateur_actif.id
            ? {
                ...u,
                ...modifications,
                initiales_avatar: initiales_suivantes,
              }
            : u
        ),
      }));

      if (EST_MODE_BACKEND) {
        const corps: Record<string, unknown> = {};
        const cles_autorisees = [
          'nom_complet',
          'nom_utilisateur',
          'telephone',
          'url_avatar',
          'biographie',
          'poste',
          'departement',
          'ville',
          'pays',
          'url_linkedin',
          'langue_preferee',
          'preferences_notifications',
          'double_facteur_actif',
        ] as const;
        for (const cle of cles_autorisees) {
          if (modifications[cle] !== undefined) {
            corps[cle] = modifications[cle] ?? '';
          }
        }
        if (Object.keys(corps).length > 0) {
          void executer_mutation_api(
            () =>
              requete_api<{ utilisateur: CompteUtilisateur }>('/api/auth/me/', {
                methode: 'PATCH',
                corps,
              }),
            {
              onSuccess: (res) => {
                const u_norm = normaliser_utilisateur_api(res.utilisateur);
                definir_etat((precedent) => ({
                  ...precedent,
                  utilisateurs: precedent.utilisateurs.map((u) =>
                    u.id === u_norm.id ? u_norm : u
                  ),
                }));
              },
            }
          );
        }
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: modifications.nom_complet?.trim() || utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action:
            modifications.url_avatar !== undefined
              ? 'Mise à jour photo de profil'
              : 'Mise à jour du profil personnel',
          cible: utilisateur_actif.courriel,
          categorie: 'AUTH',
        });
      }

      ajouter_toast({
        titre: t_ui("Profil mis à jour"),
        description: t_ui("Vos informations personnelles ont été enregistrées."),
        variante: 'success',
      });
    },
    [
      utilisateur_actif.id,
      utilisateur_actif.initiales_avatar,
      utilisateur_actif.nom_complet,
      utilisateur_actif.courriel,
      etablissement_actif.id,
      executer_mutation_api,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_mon_mot_de_passe = useCallback(
    async (mot_de_passe_actuel: string, nouveau_mot_de_passe: string): Promise<boolean> => {
      if (!EST_MODE_BACKEND && mot_de_passe_actuel !== utilisateur_actif.mot_de_passe_demo) {
        ajouter_toast({
          titre: t_ui("Mot de passe actuel incorrect"),
          description: t_ui("Veuillez vérifier votre mot de passe actuel."),
          variante: 'error',
        });
        return false;
      }
      if (nouveau_mot_de_passe.trim() === mot_de_passe_actuel) {
        ajouter_toast({
          titre: t_ui("Mot de passe identique"),
          description: t_ui("Le nouveau mot de passe doit être différent de l’actuel."),
          variante: 'warning',
        });
        return false;
      }
      const politique = valider_politique_mot_de_passe(nouveau_mot_de_passe);
      if (!politique.valide) {
        ajouter_toast({
          titre: t_ui("Politique de sécurité"),
          description: politique.message,
          variante: 'warning',
        });
        return false;
      }
      if (EST_MODE_BACKEND) {
        try {
          const u_maj = await changer_mot_de_passe_api(
            nouveau_mot_de_passe.trim(),
            mot_de_passe_actuel
          );
          definir_etat((precedent) => ({
            ...precedent,
            utilisateurs: precedent.utilisateurs.map((u) =>
              u.id === utilisateur_actif.id ? u_maj : u
            ),
          }));
        } catch (err) {
          ajouter_toast({
            titre: t_ui("Modification impossible"),
            description:
              err instanceof ErreurApiDjango ? err.message : t_ui("Erreur lors de la mise à jour."),
            variante: 'error',
          });
          return false;
        }
      } else {
        const aujourdhui = new Date().toISOString().slice(0, 10);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === utilisateur_actif.id
              ? {
                  ...u,
                  mot_de_passe_demo: nouveau_mot_de_passe.trim(),
                  mot_de_passe_mis_a_jour_le: aujourdhui,
                  doit_changer_mot_de_passe: false,
                }
              : u
          ),
        }));
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Changement de mot de passe personnel',
          cible: utilisateur_actif.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui("Mot de passe modifié"),
        description: t_ui("Votre nouveau mot de passe est actif immédiatement."),
        variante: 'success',
      });
      return true;
    },
    [
      utilisateur_actif.id,
      utilisateur_actif.mot_de_passe_demo,
      utilisateur_actif.nom_complet,
      utilisateur_actif.courriel,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const finaliser_changement_mot_de_passe_obligatoire = useCallback(
    async (nouveau_mot_de_passe: string): Promise<{ ok: boolean; erreur?: string }> => {
      if (!EST_MODE_BACKEND && nouveau_mot_de_passe.trim() === utilisateur_actif.mot_de_passe_demo) {
        return {
          ok: false,
          erreur: t_ui("Choisissez un nouveau mot de passe différent du mot de passe temporaire."),
        };
      }
      const politique = valider_politique_mot_de_passe(nouveau_mot_de_passe);
      if (!politique.valide) {
        return { ok: false, erreur: politique.message };
      }
      if (EST_MODE_BACKEND) {
        try {
          const u_maj = await changer_mot_de_passe_api(nouveau_mot_de_passe.trim());
          definir_etat((precedent) => ({
            ...precedent,
            utilisateurs: precedent.utilisateurs.map((u) =>
              u.id === utilisateur_actif.id ? u_maj : u
            ),
          }));
        } catch (err) {
          return {
            ok: false,
            erreur:
              err instanceof ErreurApiDjango ? err.message : t_ui("Erreur lors de la mise à jour."),
          };
        }
      } else {
        const aujourdhui = new Date().toISOString().slice(0, 10);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === utilisateur_actif.id
              ? {
                  ...u,
                  mot_de_passe_demo: nouveau_mot_de_passe.trim(),
                  mot_de_passe_mis_a_jour_le: aujourdhui,
                  doit_changer_mot_de_passe: false,
                }
              : u
          ),
        }));
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Validation du mot de passe personnel obligatoire',
          cible: utilisateur_actif.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui("Sécurité confirmée"),
        description: t_ui("Votre mot de passe personnel a été enregistré."),
        variante: 'success',
      });
      return { ok: true };
    },
    [
      utilisateur_actif.id,
      utilisateur_actif.mot_de_passe_demo,
      utilisateur_actif.nom_complet,
      utilisateur_actif.courriel,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const actualiser_donnees_plateforme = useCallback(async () => {
    if (!EST_MODE_BACKEND) return true;
    if (!utilisateur_actif.est_super_admin_plateforme) {
      ajouter_toast({
        titre: t_ui("Accès réservé au Super-administrateur de plateforme"),
        variante: 'error',
      });
      return false;
    }

    try {
      const [etablissements_plateforme, configuration] = await Promise.all([
        charger_etablissements_plateforme_api(true),
        requete_api<ConfigurationPlateforme>('/api/plateforme/config/'),
      ]);
      definir_etat((precedent) => ({
        ...precedent,
        etablissements: etablissements_plateforme,
        surcharges_permissions: extraire_surcharges_permissions_etablissements(
          etablissements_plateforme,
          precedent.surcharges_permissions
        ),
        configuration_plateforme: {
          ...CONFIGURATION_PLATEFORME_DEFAUT,
          ...precedent.configuration_plateforme,
          ...configuration,
        },
      }));
      return true;
    } catch (erreur) {
      ajouter_toast({
        titre: t_ui("Actualisation de la plateforme impossible"),
        description:
          erreur instanceof ErreurApiDjango
            ? erreur.message
            : t_ui("Erreur de synchronisation avec le serveur."),
        variante: 'error',
      });
      return false;
    }
  }, [utilisateur_actif.est_super_admin_plateforme, ajouter_toast]);

  const mettre_a_jour_configuration_plateforme = useCallback(
    async (modifications: Partial<ConfigurationPlateforme>) => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Accès réservé au Super-administrateur de plateforme"),
          variante: 'error',
        });
        return false;
      }
      if (EST_MODE_BACKEND) {
        const configuration = await executer_mutation_api(
          () =>
            requete_api<ConfigurationPlateforme>('/api/plateforme/config/', {
              methode: 'PATCH',
              corps: modifications,
            })
        );
        if (!configuration) return false;
        definir_etat((precedent) => ({
          ...precedent,
          configuration_plateforme: { ...precedent.configuration_plateforme, ...configuration },
        }));
      } else {
        definir_etat((precedent) => ({
          ...precedent,
          configuration_plateforme: { ...precedent.configuration_plateforme, ...modifications },
        }));
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Mise à jour configuration marque blanche plateforme',
          cible:
            modifications.nom_plateforme ?? etat.configuration_plateforme.nom_plateforme,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Configuration plateforme enregistrée"),
        description: t_ui("Les paramètres et les forfaits ont été mis à jour."),
        variante: 'success',
      });
      return true;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      etat.configuration_plateforme.nom_plateforme,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const reinitialiser_configuration_plateforme = useCallback(async () => {
    if (!utilisateur_actif.est_super_admin_plateforme) {
      ajouter_toast({
        titre: t_ui("Accès réservé au Super-administrateur de plateforme"),
        variante: 'error',
      });
      return;
    }
    const config_precedente = etat.configuration_plateforme;
    definir_etat((precedent) => ({
      ...precedent,
      configuration_plateforme: CONFIGURATION_PLATEFORME_DEFAUT,
    }));
    if (EST_MODE_BACKEND) {
      const configuration = await executer_mutation_api(() =>
        requete_api<ConfigurationPlateforme>('/api/plateforme/config/', {
          methode: 'PATCH',
          corps: CONFIGURATION_PLATEFORME_DEFAUT,
        })
      );
      if (!configuration) {
        definir_etat((precedent) => ({
          ...precedent,
          configuration_plateforme: config_precedente,
        }));
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        configuration_plateforme: { ...CONFIGURATION_PLATEFORME_DEFAUT, ...configuration },
      }));
    }
    ajouter_toast({
      titre: t_ui("Configuration plateforme réinitialisée"),
      variante: 'info',
    });
  }, [
    utilisateur_actif.est_super_admin_plateforme,
    etat.configuration_plateforme,
    executer_mutation_api,
    ajouter_toast,
  ]);

  const modifier_utilisateur_plateforme = useCallback(
    async (
      id_utilisateur: string,
      modifications: {
        nom_complet?: string;
        telephone?: string;
        poste?: string;
        langue_preferee?: CompteUtilisateur['langue_preferee'];
        double_facteur_actif?: boolean;
      }
    ): Promise<CompteUtilisateur | null> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Accès réservé au Super-administrateur de plateforme"),
          variante: 'error',
        });
        return null;
      }
      if (EST_MODE_BACKEND) {
        const res = await executer_mutation_api(() =>
          requete_api<CompteUtilisateur>(
            `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/`,
            {
              methode: 'PATCH',
              corps: modifications,
            }
          )
        );
        if (!res) return null;
        const u_norm = normaliser_utilisateur_api(res);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? { ...u, ...u_norm } : u)),
        }));
        ajouter_toast({ titre: t_ui("Utilisateur global mis à jour"), variante: 'success' });
        return u_norm;
      }
      let resultat: CompteUtilisateur | null = null;
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => {
          if (u.id !== id_utilisateur) return u;
          const nom_final = modifications.nom_complet?.trim() || u.nom_complet;
          const initiales =
            nom_final
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((m) => m[0]?.toUpperCase() ?? '')
              .join('') || u.initiales_avatar;
          resultat = {
            ...u,
            ...modifications,
            nom_complet: nom_final,
            telephone:
              modifications.telephone !== undefined ? modifications.telephone.trim() : u.telephone,
            poste:
              modifications.poste !== undefined ? modifications.poste.trim() : u.poste,
            initiales_avatar: initiales,
          };
          return resultat;
        }),
      }));
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: 'Mise à jour utilisateur global (Console SaaS)',
        cible: resultat ? (resultat as CompteUtilisateur).courriel : id_utilisateur,
        categorie: 'AUTH',
      });
      ajouter_toast({ titre: t_ui("Utilisateur global mis à jour"), variante: 'success' });
      return resultat;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      executer_mutation_api,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const basculer_actif_utilisateur_plateforme = useCallback(
    async (id_utilisateur: string): Promise<CompteUtilisateur | null> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Accès réservé au Super-administrateur de plateforme"), variante: 'error' });
        return null;
      }
      if (id_utilisateur === utilisateur_actif.id) {
        ajouter_toast({
          titre: t_ui("Action impossible"),
          description: t_ui("Vous ne pouvez pas suspendre votre propre compte actif."),
          variante: 'warning',
        });
        return null;
      }
      if (EST_MODE_BACKEND) {
        const res = await executer_mutation_api(() =>
          requete_api<CompteUtilisateur>(
            `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/basculer-actif/`,
            { methode: 'POST', corps: {} }
          )
        );
        if (!res) return null;
        const u_norm = normaliser_utilisateur_api(res);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? { ...u, ...u_norm } : u)),
        }));
        ajouter_toast({
          titre: u_norm.est_actif ? t_ui("Compte réactivé") : t_ui("Compte suspendu"),
          variante: 'info',
        });
        return u_norm;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (!cible) return null;
      if (cible.est_super_admin_plateforme) {
        ajouter_toast({
          titre: t_ui("Compte protégé"),
          description: t_ui("Le compte Super-admin plateforme ne peut pas être suspendu."),
          variante: 'error',
        });
        return null;
      }
      const prochain_statut = cible.est_actif === false;
      const mis_a_jour: CompteUtilisateur = { ...cible, est_actif: prochain_statut };
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? mis_a_jour : u)),
      }));
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: prochain_statut
          ? 'Réactivation compte global (Console SaaS)'
          : 'Suspension compte global (Console SaaS)',
        cible: cible.courriel,
        categorie: 'AUTH',
      });
      ajouter_toast({
        titre: prochain_statut ? t_ui("Compte réactivé") : t_ui("Compte suspendu"),
        variante: 'info',
      });
      return mis_a_jour;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.id,
      utilisateur_actif.nom_complet,
      etat.utilisateurs,
      executer_mutation_api,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const basculer_2fa_utilisateur_plateforme = useCallback(
    async (id_utilisateur: string): Promise<CompteUtilisateur | null> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Accès réservé au Super-administrateur de plateforme"), variante: 'error' });
        return null;
      }
      if (EST_MODE_BACKEND) {
        const res = await executer_mutation_api(() =>
          requete_api<CompteUtilisateur>(
            `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/basculer-2fa/`,
            { methode: 'POST', corps: {} }
          )
        );
        if (!res) return null;
        const u_norm = normaliser_utilisateur_api(res);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? { ...u, ...u_norm } : u)),
        }));
        ajouter_toast({ titre: t_ui("Politique 2FA mise à jour"), variante: 'success' });
        return u_norm;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (!cible) return null;
      const prochain_2fa = !cible.double_facteur_actif;
      const mis_a_jour: CompteUtilisateur = { ...cible, double_facteur_actif: prochain_2fa };
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? mis_a_jour : u)),
      }));
      ajouter_entree_audit({
        id_etablissement: etablissement_actif.id,
        nom_acteur: utilisateur_actif.nom_complet,
        role_acteur: ROLES[id_role_actif].libelle,
        action: prochain_2fa ? 'Activation 2FA globale' : 'Désactivation 2FA globale',
        cible: cible.courriel,
        categorie: 'AUTH',
      });
      ajouter_toast({ titre: t_ui("Politique 2FA mise à jour"), variante: 'success' });
      return mis_a_jour;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      etat.utilisateurs,
      executer_mutation_api,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const reinitialiser_mot_de_passe_plateforme = useCallback(
    async (
      id_utilisateur: string,
      nouveau_mot_de_passe: string,
      options?: { doit_changer_mot_de_passe?: boolean }
    ): Promise<boolean> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Accès réservé au Super-administrateur de plateforme"), variante: 'error' });
        return false;
      }
      const politique = valider_politique_mot_de_passe(nouveau_mot_de_passe);
      if (!politique.valide) {
        ajouter_toast({
          titre: t_ui("Mot de passe non conforme"),
          description: politique.message,
          variante: 'warning',
        });
        return false;
      }
      const doit_changer = options?.doit_changer_mot_de_passe ?? true;
      if (EST_MODE_BACKEND) {
        const res = await executer_mutation_api(() =>
          requete_api<CompteUtilisateur>(
            `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/reinitialiser-mot-de-passe/`,
            {
              methode: 'POST',
              corps: {
                nouveau_mot_de_passe: nouveau_mot_de_passe.trim(),
                doit_changer_mot_de_passe: doit_changer,
              },
            }
          )
        );
        if (!res) return false;
        const u_norm = normaliser_utilisateur_api(res);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? { ...u, ...u_norm } : u)),
        }));
      } else {
        const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
        if (!cible) return false;
        const aujourdhui = new Date().toISOString().slice(0, 10);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) =>
            u.id === id_utilisateur
              ? {
                  ...u,
                  mot_de_passe_demo: nouveau_mot_de_passe.trim(),
                  mot_de_passe_mis_a_jour_le: aujourdhui,
                  doit_changer_mot_de_passe: doit_changer,
                  tentatives_connexion_echouees: 0,
                  verrouille_jusqua: undefined,
                }
              : u
          ),
        }));
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Réinitialisation mot de passe global (Console SaaS)',
          cible: cible.courriel,
          categorie: 'AUTH',
        });
      }
      ajouter_toast({
        titre: t_ui("Mot de passe réinitialisé"),
        description: doit_changer
          ? t_ui("L’utilisateur devra définir un nouveau mot de passe à sa prochaine connexion.")
          : t_ui("Le nouveau mot de passe est actif immédiatement."),
        variante: 'success',
      });
      return true;
    },
    [
      utilisateur_actif.est_super_admin_plateforme,
      utilisateur_actif.nom_complet,
      etat.utilisateurs,
      executer_mutation_api,
      etablissement_actif.id,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const deverrouiller_utilisateur_plateforme = useCallback(
    async (id_utilisateur: string): Promise<CompteUtilisateur | null> => {
      if (!utilisateur_actif.est_super_admin_plateforme) {
        ajouter_toast({ titre: t_ui("Accès réservé au Super-administrateur de plateforme"), variante: 'error' });
        return null;
      }
      if (EST_MODE_BACKEND) {
        const res = await executer_mutation_api(() =>
          requete_api<CompteUtilisateur>(
            `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/debloquer/`,
            { methode: 'POST', corps: {} }
          )
        );
        if (!res) return null;
        const u_norm = normaliser_utilisateur_api(res);
        definir_etat((precedent) => ({
          ...precedent,
          utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? { ...u, ...u_norm } : u)),
        }));
        ajouter_toast({ titre: t_ui("Compte déverrouillé"), variante: 'success' });
        return u_norm;
      }
      const cible = etat.utilisateurs.find((u) => u.id === id_utilisateur);
      if (!cible) return null;
      const mis_a_jour: CompteUtilisateur = {
        ...cible,
        tentatives_connexion_echouees: 0,
        verrouille_jusqua: undefined,
      };
      definir_etat((precedent) => ({
        ...precedent,
        utilisateurs: precedent.utilisateurs.map((u) => (u.id === id_utilisateur ? mis_a_jour : u)),
      }));
      ajouter_toast({ titre: t_ui("Compte déverrouillé"), variante: 'success' });
      return mis_a_jour;
    },
    [utilisateur_actif.est_super_admin_plateforme, etat.utilisateurs, executer_mutation_api, ajouter_toast]
  );

  const ajouter_unite_academique = useCallback(
    (unite: Omit<UniteAcademique, 'id' | 'id_etablissement'>): UniteAcademique | null => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return null;
      }
      const creee: UniteAcademique = {
        ...unite,
        id: `unit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        unites: [...precedent.unites, creee],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/unites/`,
              {
                methode: 'POST',
                corps: {
                  id: creee.id,
                  code: creee.code,
                  nom: creee.nom,
                  categorie: creee.categorie,
                  niveau_ou_duree: creee.niveau_ou_duree,
                  indication_horaire: creee.indication_horaire ?? '',
                  capacite: creee.capacite,
                  frais_scolarite_htg: creee.frais_scolarite_htg,
                  frais_inscription_htg: creee.frais_inscription_htg,
                  repartition_facturation: creee.repartition_facturation,
                  responsable_nom: creee.responsable_nom ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Création unité / programme',
          cible: `${creee.code} — ${creee.nom}`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("{p0} ajoutée", { p0: creee.nom }),
        description: t_ui("Unité pédagogique et grille tarifaire enregistrées."),
        variante: 'success',
      });
      return creee;
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_unite_academique = useCallback(
    (id_unite: string, modifications: Partial<UniteAcademique>) => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        unites: precedent.unites.map((u) =>
          u.id === id_unite && u.id_etablissement === etablissement_actif.id
            ? { ...u, ...modifications }
            : u
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/unites/${encodeURIComponent(id_unite)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Unité pédagogique mise à jour"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_unite_academique = useCallback(
    (id_unite: string): boolean => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return false;
      }
      const inscrits = etat.apprenants.filter(
        (a) => a.id_etablissement === etablissement_actif.id && a.id_unite === id_unite
      ).length;
      if (inscrits > 0) {
        ajouter_toast({
          titre: t_ui("Suppression impossible"),
          description: t_ui("{p0} apprenant(s) sont encore rattachés à cette unité.", { p0: inscrits }),
          variante: 'warning',
        });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        unites: precedent.unites.filter(
          (u) => !(u.id === id_unite && u.id_etablissement === etablissement_actif.id)
        ),
        elements: precedent.elements.filter(
          (el) => !(el.id_unite === id_unite && el.id_etablissement === etablissement_actif.id)
        ),
        emplois_du_temps: precedent.emplois_du_temps.filter(
          (c) => !(c.id_unite === id_unite && c.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/unites/${encodeURIComponent(id_unite)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Unité pédagogique supprimée"), variante: 'info' });
      return true;
    },
    [a_permission, etat.apprenants, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const dupliquer_unite_academique = useCallback(
    (id_unite: string): UniteAcademique | null => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return null;
      }
      const source = etat.unites.find(
        (u) => u.id === id_unite && u.id_etablissement === etablissement_actif.id
      );
      if (!source) return null;
      const codes_existants = new Set(
        etat.unites
          .filter((u) => u.id_etablissement === etablissement_actif.id)
          .map((u) => u.code)
      );
      let index = 2;
      let code_candidat = `${source.code}-BIS`;
      while (codes_existants.has(code_candidat)) {
        code_candidat = `${source.code}-${index}`;
        index += 1;
      }
      const dupliquee: UniteAcademique = {
        ...source,
        id: `unit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        code: code_candidat,
        nom: `${source.nom} (Copie)`,
      };
      definir_etat((precedent) => ({
        ...precedent,
        unites: [...precedent.unites, dupliquee],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/unites/`,
              {
                methode: 'POST',
                corps: {
                  id: dupliquee.id,
                  code: dupliquee.code,
                  nom: dupliquee.nom,
                  categorie: dupliquee.categorie,
                  niveau_ou_duree: dupliquee.niveau_ou_duree,
                  indication_horaire: dupliquee.indication_horaire ?? '',
                  capacite: dupliquee.capacite,
                  frais_scolarite_htg: dupliquee.frais_scolarite_htg,
                  frais_inscription_htg: dupliquee.frais_inscription_htg,
                  repartition_facturation: dupliquee.repartition_facturation,
                  responsable_nom: dupliquee.responsable_nom ?? '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Duplication unité (${source.code} → ${dupliquee.code})`,
          cible: dupliquee.nom,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("{p0} créée", { p0: dupliquee.nom }),
        description: t_ui("Duplication de {p0} effectuée.", { p0: source.code }),
        variante: 'success',
      });
      return dupliquee;
    },
    [
      a_permission,
      etat.unites,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const deployer_pack_cycle = useCallback(
    (
      titre_pack: string,
      unites_pack: (Omit<UniteAcademique, 'id' | 'id_etablissement'> & {
        elements_initiaux?: Omit<ElementPedagogique, 'id' | 'id_etablissement' | 'id_unite'>[];
      })[]
    ): number => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return 0;
      }
      const codes_existants = new Set(
        etat.unites
          .filter((u) => u.id_etablissement === etablissement_actif.id)
          .map((u) => u.code.toUpperCase())
      );
      const unites_creees: UniteAcademique[] = [];
      const elements_crees: ElementPedagogique[] = [];
      const base_temps = Date.now();

      unites_pack.forEach((pu, u_idx) => {
        if (codes_existants.has(pu.code.toUpperCase())) return;
        const id_unite = `unit-${base_temps}-${u_idx}-${Math.random().toString(36).slice(2, 5)}`;
        const { elements_initiaux, ...donnees_unite } = pu;
        unites_creees.push({
          ...donnees_unite,
          id: id_unite,
          id_etablissement: etablissement_actif.id,
        });
        if (elements_initiaux && elements_initiaux.length > 0) {
          elements_initiaux.forEach((ei, i_idx) => {
            elements_crees.push({
              ...ei,
              id: `item-${base_temps}-${u_idx}-${i_idx}-${Math.random().toString(36).slice(2, 4)}`,
              id_etablissement: etablissement_actif.id,
              id_unite,
            });
          });
        }
      });

      if (unites_creees.length === 0) {
        ajouter_toast({
          titre: t_ui("Cycle déjà présent"),
          description: t_ui("Toutes les unités de ce pack existent déjà dans cet établissement."),
          variante: 'info',
        });
        return 0;
      }

      definir_etat((precedent) => ({
        ...precedent,
        unites: [...precedent.unites, ...unites_creees],
        elements: [...precedent.elements, ...elements_crees],
      }));

      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            for (const u of unites_creees) {
              await requete_api(`${base}/unites/`, {
                methode: 'POST',
                corps: {
                  id: u.id,
                  code: u.code,
                  nom: u.nom,
                  categorie: u.categorie,
                  niveau_ou_duree: u.niveau_ou_duree,
                  indication_horaire: u.indication_horaire ?? '',
                  capacite: u.capacite,
                  frais_scolarite_htg: u.frais_scolarite_htg,
                  frais_inscription_htg: u.frais_inscription_htg,
                  repartition_facturation: u.repartition_facturation,
                  responsable_nom: u.responsable_nom ?? '',
                },
                id_etablissement: etablissement_actif.id,
              });
            }
            for (const el of elements_crees) {
              await requete_api(`${base}/elements/`, {
                methode: 'POST',
                corps: {
                  id: el.id,
                  id_unite: el.id_unite,
                  code: el.code,
                  nom: el.nom,
                  nature: el.nature,
                  coefficient_ou_credits: el.coefficient_ou_credits,
                  volume_horaire_total: el.volume_horaire_total,
                  id_enseignant: el.id_enseignant || null,
                  libelle_periode: el.libelle_periode,
                },
                id_etablissement: etablissement_actif.id,
              });
            }
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Déploiement pack « ${titre_pack} »`,
          cible: `${unites_creees.length} unité(s), ${elements_crees.length} élément(s)`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Pack déployé : {p0}", { p0: titre_pack }),
        description: t_ui("{p0} unité(s) et {p1} matière(s)/UE ajoutées.", { p0: unites_creees.length, p1: elements_crees.length }),
        variante: 'success',
      });
      return unites_creees.length;
    },
    [
      a_permission,
      etat.unites,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const creer_demande_conge = useCallback(
    (demande: Omit<DemandeConge, 'id' | 'id_etablissement' | 'statut' | 'demande_le'>) => {
      if (!a_permission('rh:gerer') && !a_permission('rh:voir')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return;
      }
      const entree: DemandeConge = {
        ...demande,
        id: `lv-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
        id_etablissement: etablissement_actif.id,
        statut: 'EN_ATTENTE',
        demande_le: new Date().toISOString().slice(0, 10),
      };
      definir_etat((precedent) => ({
        ...precedent,
        demandes_conge: [entree, ...precedent.demandes_conge],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/conges/`,
              {
                methode: 'POST',
                corps: {
                  id: entree.id,
                  nom_personnel: entree.nom_personnel,
                  libelle_role: entree.libelle_role,
                  type_conge: entree.type_conge,
                  date_debut: entree.date_debut,
                  date_fin: entree.date_fin,
                  motif: entree.motif,
                  statut: entree.statut,
                  demande_le: entree.demande_le,
                  traite_par: '',
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Demande de congé (${demande.type_conge})`,
          cible: `${demande.nom_personnel} (${demande.date_debut} → ${demande.date_fin})`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("Demande de congé enregistrée"),
        description: t_ui("{p0} · {p1}", { p0: demande.nom_personnel, p1: demande.type_conge }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const mettre_a_jour_statut_conge = useCallback(
    (id_conge: string, statut: 'APPROUVE' | 'REFUSE') => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return;
      }
      const cible = etat.demandes_conge.find(
        (c) => c.id === id_conge && c.id_etablissement === etablissement_actif.id
      );
      definir_etat((precedent) => ({
        ...precedent,
        demandes_conge: precedent.demandes_conge.map((c) =>
          c.id === id_conge && c.id_etablissement === etablissement_actif.id
            ? { ...c, statut, traite_par: utilisateur_actif.nom_complet }
            : c
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/conges/${encodeURIComponent(id_conge)}/`,
              {
                methode: 'PATCH',
                corps: { statut, traite_par: utilisateur_actif.nom_complet },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else if (cible) {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: statut === 'APPROUVE' ? 'Congé RH approuvé' : 'Congé RH refusé',
          cible: `${cible.nom_personnel} (${cible.date_debut})`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: statut === 'APPROUVE' ? t_ui("Demande approuvée") : t_ui("Demande refusée"),
        variante: statut === 'APPROUVE' ? 'success' : 'warning',
      });
    },
    [
      a_permission,
      etat.demandes_conge,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_demande_conge = useCallback(
    (id_conge: string, modifications: Partial<DemandeConge>) => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        demandes_conge: precedent.demandes_conge.map((c) =>
          c.id === id_conge && c.id_etablissement === etablissement_actif.id
            ? { ...c, ...modifications }
            : c
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/conges/${encodeURIComponent(id_conge)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Demande de congé mise à jour"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_demande_conge = useCallback(
    (id_conge: string) => {
      if (!a_permission('rh:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        demandes_conge: precedent.demandes_conge.filter(
          (c) => !(c.id === id_conge && c.id_etablissement === etablissement_actif.id)
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/conges/${encodeURIComponent(id_conge)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Demande de congé supprimée"), variante: 'info' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_element_pedagogique = useCallback(
    (element: Omit<ElementPedagogique, 'id' | 'id_etablissement'>): ElementPedagogique | null => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return null;
      }
      const cree: ElementPedagogique = {
        ...element,
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };
      const enseignant_cible = cree.id_enseignant
        ? etat.enseignants.find(
            (t) => t.id === cree.id_enseignant && t.id_etablissement === etablissement_actif.id
          )
        : undefined;
      const unites_ens_maj = enseignant_cible
        ? Array.from(new Set([...enseignant_cible.ids_unites_assignees, cree.id_unite]))
        : [];
      const elements_ens_maj = enseignant_cible
        ? Array.from(new Set([...(enseignant_cible.ids_elements_assignes ?? []), cree.id]))
        : [];

      definir_etat((precedent) => ({
        ...precedent,
        elements: [...precedent.elements, cree],
        enseignants: cree.id_enseignant
          ? precedent.enseignants.map((t) =>
              t.id === cree.id_enseignant
                ? {
                    ...t,
                    ids_unites_assignees: Array.from(
                      new Set([...t.ids_unites_assignees, cree.id_unite])
                    ),
                    ids_elements_assignes: Array.from(
                      new Set([...(t.ids_elements_assignes ?? []), cree.id])
                    ),
                  }
                : t
            )
          : precedent.enseignants,
      }));
      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            await requete_api(`${base}/elements/`, {
              methode: 'POST',
              corps: {
                id: cree.id,
                id_unite: cree.id_unite,
                code: cree.code,
                nom: cree.nom,
                nature: cree.nature,
                coefficient_ou_credits: cree.coefficient_ou_credits,
                volume_horaire_total: cree.volume_horaire_total,
                id_enseignant: cree.id_enseignant || null,
                libelle_periode: cree.libelle_periode,
              },
              id_etablissement: etablissement_actif.id,
            });
            if (enseignant_cible) {
              await requete_api(
                `${base}/enseignants/${encodeURIComponent(enseignant_cible.id)}/`,
                {
                  methode: 'PATCH',
                  corps: {
                    ids_unites_assignees: unites_ens_maj,
                    ids_elements_assignes: elements_ens_maj,
                  },
                  id_etablissement: etablissement_actif.id,
                }
              );
            }
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Ajout contenu pédagogique',
          cible: `${cree.code} — ${cree.nom}`,
          categorie: 'PEDAGOGIE',
        });
      }
      ajouter_toast({
        titre: t_ui("{p0} ajoutée", { p0: cree.nom }),
        variante: 'success',
      });
      return cree;
    },
    [
      a_permission,
      etat.enseignants,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_element_pedagogique = useCallback(
    (id_element: string, modifications: Partial<ElementPedagogique>) => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        elements: precedent.elements.map((el) =>
          el.id === id_element && el.id_etablissement === etablissement_actif.id
            ? { ...el, ...modifications }
            : el
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/elements/${encodeURIComponent(id_element)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ...modifications,
                  ...(modifications.id_enseignant !== undefined
                    ? { id_enseignant: modifications.id_enseignant || null }
                    : {}),
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Matière / module mis à jour"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_element_pedagogique = useCallback(
    (id_element: string): boolean => {
      if (!a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission structure académique requise"), variante: 'error' });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        elements: precedent.elements.filter(
          (el) => !(el.id === id_element && el.id_etablissement === etablissement_actif.id)
        ),
        emplois_du_temps: precedent.emplois_du_temps.filter(
          (c) => !(c.id_element === id_element && c.id_etablissement === etablissement_actif.id)
        ),
        enseignants: precedent.enseignants.map((t) =>
          t.id_etablissement === etablissement_actif.id
            ? {
                ...t,
                ids_elements_assignes: (t.ids_elements_assignes ?? []).filter((id) => id !== id_element),
              }
            : t
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/elements/${encodeURIComponent(id_element)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Matière / module supprimé"), variante: 'info' });
      return true;
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const ajouter_personnel_enseignant = useCallback(
    (enseignant: Omit<PersonnelEnseignant, 'id' | 'id_etablissement'>): PersonnelEnseignant | null => {
      if (!a_permission('rh:gerer') && !a_permission('parametres:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return null;
      }
      const cree: PersonnelEnseignant = {
        ...enseignant,
        id: `tch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        id_etablissement: etablissement_actif.id,
      };
      definir_etat((precedent) => ({
        ...precedent,
        enseignants: [...precedent.enseignants, cree],
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/enseignants/`,
              {
                methode: 'POST',
                corps: {
                  id: cree.id,
                  code: cree.code,
                  nom_complet: cree.nom_complet,
                  specialite: cree.specialite,
                  type_contrat: cree.type_contrat,
                  telephone: cree.telephone,
                  courriel: cree.courriel,
                  ids_unites_assignees: cree.ids_unites_assignees ?? [],
                  ids_elements_assignes: cree.ids_elements_assignes ?? [],
                  heures_mensuelles: cree.heures_mensuelles,
                  taux_horaire_ou_mensuel_htg: cree.taux_horaire_ou_mensuel_htg,
                },
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: 'Ajout intervenant / enseignant',
          cible: `${cree.code} — ${cree.nom_complet}`,
          categorie: 'CONFIG',
        });
      }
      ajouter_toast({
        titre: t_ui("{p0} ajouté", { p0: cree.nom_complet }),
        variante: 'success',
      });
      return cree;
    },
    [
      a_permission,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  const modifier_personnel_enseignant = useCallback(
    (id_enseignant: string, modifications: Partial<PersonnelEnseignant>) => {
      if (!a_permission('rh:gerer') && !a_permission('parametres:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return;
      }
      definir_etat((precedent) => ({
        ...precedent,
        enseignants: precedent.enseignants.map((t) =>
          t.id === id_enseignant && t.id_etablissement === etablissement_actif.id
            ? { ...t, ...modifications }
            : t
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/enseignants/${encodeURIComponent(id_enseignant)}/`,
              {
                methode: 'PATCH',
                corps: modifications,
                id_etablissement: etablissement_actif.id,
              }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Fiche enseignant mise à jour"), variante: 'success' });
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const supprimer_personnel_enseignant = useCallback(
    (id_enseignant: string): boolean => {
      if (!a_permission('rh:gerer') && !a_permission('parametres:gerer')) {
        ajouter_toast({ titre: t_ui("Permission RH requise"), variante: 'error' });
        return false;
      }
      definir_etat((precedent) => ({
        ...precedent,
        enseignants: precedent.enseignants.filter(
          (t) => !(t.id === id_enseignant && t.id_etablissement === etablissement_actif.id)
        ),
        elements: precedent.elements.map((el) =>
          el.id_enseignant === id_enseignant && el.id_etablissement === etablissement_actif.id
            ? { ...el, id_enseignant: '' }
            : el
        ),
      }));
      if (EST_MODE_BACKEND) {
        void executer_mutation_api(
          () =>
            requete_api(
              `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}/enseignants/${encodeURIComponent(id_enseignant)}/`,
              { methode: 'DELETE', id_etablissement: etablissement_actif.id }
            ),
          { id_etablissement_repli: etablissement_actif.id }
        );
      }
      ajouter_toast({ titre: t_ui("Enseignant supprimé"), variante: 'info' });
      return true;
    },
    [a_permission, etablissement_actif.id, executer_mutation_api, ajouter_toast]
  );

  const affecter_enseignant_pedagogie = useCallback(
    (id_enseignant: string, ids_unites: string[], ids_elements: string[]) => {
      if (!a_permission('rh:gerer') && !a_permission('parametres:gerer') && !a_permission('pedagogie:noter')) {
        ajouter_toast({ titre: t_ui("Permission RH ou pédagogique requise"), variante: 'error' });
        return;
      }
      const ens = etat.enseignants.find(
        (t) => t.id === id_enseignant && t.id_etablissement === etablissement_actif.id
      );
      if (!ens) return;
      const set_elements = new Set(ids_elements);
      const unites_derivees = new Set(ids_unites);
      etat.elements.forEach((el) => {
        if (set_elements.has(el.id)) unites_derivees.add(el.id_unite);
      });
      const unites_finales = Array.from(unites_derivees);

      const autres_enseignants_maj = etat.enseignants
        .filter(
          (t) =>
            t.id !== id_enseignant &&
            t.id_etablissement === etablissement_actif.id &&
            t.ids_elements_assignes?.some((eid) => set_elements.has(eid))
        )
        .map((t) => ({
          id: t.id,
          ids_elements_assignes: (t.ids_elements_assignes ?? []).filter(
            (eid) => !set_elements.has(eid)
          ),
        }));

      const elements_modifies: Array<{ id: string; id_enseignant: string | null }> = [];
      etat.elements.forEach((el) => {
        if (el.id_etablissement !== etablissement_actif.id) return;
        if (set_elements.has(el.id) && el.id_enseignant !== id_enseignant) {
          elements_modifies.push({ id: el.id, id_enseignant });
        } else if (el.id_enseignant === id_enseignant && !set_elements.has(el.id)) {
          elements_modifies.push({ id: el.id, id_enseignant: null });
        }
      });

      definir_etat((precedent) => ({
        ...precedent,
        enseignants: precedent.enseignants.map((t) => {
          if (t.id === id_enseignant) {
            return {
              ...t,
              ids_unites_assignees: unites_finales,
              ids_elements_assignes: ids_elements,
            };
          }
          // Retirer les éléments réassignés à cet enseignant de la liste explicite des autres enseignants
          if (t.ids_elements_assignes?.some((eid) => set_elements.has(eid))) {
            return {
              ...t,
              ids_elements_assignes: t.ids_elements_assignes.filter((eid) => !set_elements.has(eid)),
            };
          }
          return t;
        }),
        elements: precedent.elements.map((el) => {
          if (el.id_etablissement !== etablissement_actif.id) return el;
          if (set_elements.has(el.id)) {
            return { ...el, id_enseignant };
          }
          if (el.id_enseignant === id_enseignant && !set_elements.has(el.id)) {
            return { ...el, id_enseignant: '' };
          }
          return el;
        }),
      }));

      if (EST_MODE_BACKEND) {
        const base = `/api/etablissements/${encodeURIComponent(etablissement_actif.id)}`;
        void executer_mutation_api(
          async () => {
            await requete_api(
              `${base}/enseignants/${encodeURIComponent(id_enseignant)}/`,
              {
                methode: 'PATCH',
                corps: {
                  ids_unites_assignees: unites_finales,
                  ids_elements_assignes: ids_elements,
                },
                id_etablissement: etablissement_actif.id,
              }
            );
            for (const autre of autres_enseignants_maj) {
              await requete_api(`${base}/enseignants/${encodeURIComponent(autre.id)}/`, {
                methode: 'PATCH',
                corps: { ids_elements_assignes: autre.ids_elements_assignes },
                id_etablissement: etablissement_actif.id,
              });
            }
            for (const el_maj of elements_modifies) {
              await requete_api(`${base}/elements/${encodeURIComponent(el_maj.id)}/`, {
                methode: 'PATCH',
                corps: { id_enseignant: el_maj.id_enseignant },
                id_etablissement: etablissement_actif.id,
              });
            }
          },
          { id_etablissement_repli: etablissement_actif.id }
        );
      } else {
        ajouter_entree_audit({
          id_etablissement: etablissement_actif.id,
          nom_acteur: utilisateur_actif.nom_complet,
          role_acteur: ROLES[id_role_actif].libelle,
          action: `Affectation pédagogique (${ids_elements.length} matière(s), ${unites_finales.length} unité(s))`,
          cible: ens.nom_complet,
          categorie: 'PEDAGOGIE',
        });
      }
      ajouter_toast({
        titre: t_ui("Affectations enregistrées pour {p0}", { p0: ens.nom_complet }),
        description: t_ui("{p0} matière(s)/module(s) et {p1} unité(s) attribué(e)s.", { p0: ids_elements.length, p1: unites_finales.length }),
        variante: 'success',
      });
    },
    [
      a_permission,
      etat.enseignants,
      etat.elements,
      etablissement_actif.id,
      executer_mutation_api,
      utilisateur_actif.nom_complet,
      id_role_actif,
      ajouter_entree_audit,
      ajouter_toast,
    ]
  );

  // Vues strictement filtrées par etablissement_actif.id (isolation multi-établissements)
  const unites_etablissement = useMemo(
    () => etat.unites.filter((u) => u.id_etablissement === etablissement_actif.id),
    [etat.unites, etablissement_actif.id]
  );
  const elements_etablissement = useMemo(
    () => etat.elements.filter((e) => e.id_etablissement === etablissement_actif.id),
    [etat.elements, etablissement_actif.id]
  );
  const enseignants_etablissement = useMemo(
    () => etat.enseignants.filter((t) => t.id_etablissement === etablissement_actif.id),
    [etat.enseignants, etablissement_actif.id]
  );
  const apprenants_etablissement = useMemo(
    () => etat.apprenants.filter((a) => a.id_etablissement === etablissement_actif.id),
    [etat.apprenants, etablissement_actif.id]
  );
  const inscriptions_etablissement = useMemo(
    () => etat.inscriptions.filter((i) => i.id_etablissement === etablissement_actif.id),
    [etat.inscriptions, etablissement_actif.id]
  );
  const paiements_etablissement = useMemo(
    () => etat.paiements.filter((p) => p.id_etablissement === etablissement_actif.id),
    [etat.paiements, etablissement_actif.id]
  );
  const notes_etablissement = useMemo(
    () => etat.notes.filter((n) => n.id_etablissement === etablissement_actif.id),
    [etat.notes, etablissement_actif.id]
  );
  const presences_etablissement = useMemo(
    () => etat.presences.filter((p) => p.id_etablissement === etablissement_actif.id),
    [etat.presences, etablissement_actif.id]
  );
  const emplois_du_temps_etablissement = useMemo(
    () => etat.emplois_du_temps.filter((c) => c.id_etablissement === etablissement_actif.id),
    [etat.emplois_du_temps, etablissement_actif.id]
  );
  const evenements_calendrier_etablissement = useMemo(
    () => etat.evenements_calendrier.filter((ev) => ev.id_etablissement === etablissement_actif.id),
    [etat.evenements_calendrier, etablissement_actif.id]
  );
  const documents_etablissement = useMemo(
    () => etat.documents.filter((d) => d.id_etablissement === etablissement_actif.id),
    [etat.documents, etablissement_actif.id]
  );
  const partenaires_etablissement = useMemo(
    () => etat.partenaires.filter((p) => p.id_etablissement === etablissement_actif.id),
    [etat.partenaires, etablissement_actif.id]
  );
  const depenses_etablissement = useMemo(
    () => etat.depenses.filter((d) => d.id_etablissement === etablissement_actif.id),
    [etat.depenses, etablissement_actif.id]
  );
  const paie_etablissement = useMemo(
    () => etat.paie.filter((p) => p.id_etablissement === etablissement_actif.id),
    [etat.paie, etablissement_actif.id]
  );
  const communications_etablissement = useMemo(
    () => etat.communications.filter((c) => c.id_etablissement === etablissement_actif.id),
    [etat.communications, etablissement_actif.id]
  );
  const cahiers_textes_etablissement = useMemo(
    () => etat.cahiers_textes.filter((t) => t.id_etablissement === etablissement_actif.id),
    [etat.cahiers_textes, etablissement_actif.id]
  );
  const soutenances_etablissement = useMemo(
    () => etat.soutenances.filter((s) => s.id_etablissement === etablissement_actif.id),
    [etat.soutenances, etablissement_actif.id]
  );
  const livres_bibliotheque_etablissement = useMemo(
    () => etat.livres_bibliotheque.filter((b) => b.id_etablissement === etablissement_actif.id),
    [etat.livres_bibliotheque, etablissement_actif.id]
  );
  const emprunts_bibliotheque_etablissement = useMemo(
    () => etat.emprunts_bibliotheque.filter((l) => l.id_etablissement === etablissement_actif.id),
    [etat.emprunts_bibliotheque, etablissement_actif.id]
  );
  const infirmerie_etablissement = useMemo(
    () => etat.visites_infirmerie.filter((v) => v.id_etablissement === etablissement_actif.id),
    [etat.visites_infirmerie, etablissement_actif.id]
  );
  const discipline_etablissement = useMemo(
    () => etat.incidents_discipline.filter((d) => d.id_etablissement === etablissement_actif.id),
    [etat.incidents_discipline, etablissement_actif.id]
  );
  const abonnements_etablissement = useMemo(
    () => etat.abonnements.filter((s) => s.id_etablissement === etablissement_actif.id),
    [etat.abonnements, etablissement_actif.id]
  );
  const inventaire_etablissement = useMemo(
    () => etat.inventaire.filter((i) => i.id_etablissement === etablissement_actif.id),
    [etat.inventaire, etablissement_actif.id]
  );
  const prets_materiels_etablissement = useMemo(
    () => etat.prets_materiels.filter((p) => p.id_etablissement === etablissement_actif.id),
    [etat.prets_materiels, etablissement_actif.id]
  );
  const anciens_etablissement = useMemo(
    () => etat.anciens.filter((a) => a.id_etablissement === etablissement_actif.id),
    [etat.anciens, etablissement_actif.id]
  );
  const ressources_lms_etablissement = useMemo(
    () => etat.ressources_lms.filter((r) => r.id_etablissement === etablissement_actif.id),
    [etat.ressources_lms, etablissement_actif.id]
  );
  const devoirs_lms_etablissement = useMemo(
    () => etat.devoirs_lms.filter((a) => a.id_etablissement === etablissement_actif.id),
    [etat.devoirs_lms, etablissement_actif.id]
  );
  const remises_devoirs_etablissement = useMemo(
    () => etat.remises_devoirs_lms.filter((r) => r.id_etablissement === etablissement_actif.id),
    [etat.remises_devoirs_lms, etablissement_actif.id]
  );
  const utilisateurs_etablissement = useMemo(
    () =>
      etat.utilisateurs.filter((u) =>
        u.est_super_admin_plateforme
          ? utilisateur_actif.est_super_admin_plateforme
          : u.affiliations.some((a) => a.id_etablissement === etablissement_actif.id)
      ),
    [etat.utilisateurs, etablissement_actif.id, utilisateur_actif.est_super_admin_plateforme]
  );
  const invitations_etablissement = useMemo(
    () =>
      etat.invitations_utilisateurs.filter(
        (inv) => inv.id_etablissement === etablissement_actif.id
      ),
    [etat.invitations_utilisateurs, etablissement_actif.id]
  );
  const invitations_accessibles = useMemo(() => {
    if (utilisateur_actif.est_super_admin_plateforme) {
      return etat.invitations_utilisateurs;
    }
    const ids_autorises = new Set(etablissements_accessibles.map((e) => e.id));
    return etat.invitations_utilisateurs.filter((inv) => ids_autorises.has(inv.id_etablissement));
  }, [
    etat.invitations_utilisateurs,
    utilisateur_actif.est_super_admin_plateforme,
    etablissements_accessibles,
  ]);
  const actualites_etablissement = useMemo(
    () => etat.articles_actualites.filter((n) => n.id_etablissement === etablissement_actif.id),
    [etat.articles_actualites, etablissement_actif.id]
  );
  const consentements_rgpd_etablissement = useMemo(
    () => etat.consentements_rgpd.filter((c) => c.id_etablissement === etablissement_actif.id),
    [etat.consentements_rgpd, etablissement_actif.id]
  );
  const demandes_rgpd_etablissement = useMemo(
    () => etat.demandes_rgpd.filter((r) => r.id_etablissement === etablissement_actif.id),
    [etat.demandes_rgpd, etablissement_actif.id]
  );
  const fils_discussion_etablissement = useMemo(
    () => etat.fils_discussion.filter((t) => t.id_etablissement === etablissement_actif.id),
    [etat.fils_discussion, etablissement_actif.id]
  );
  const badges_etablissement = useMemo(
    () => etat.badges_attribues.filter((b) => b.id_etablissement === etablissement_actif.id),
    [etat.badges_attribues, etablissement_actif.id]
  );
  const journaux_import_etablissement = useMemo(
    () => etat.journaux_importations.filter((l) => l.id_etablissement === etablissement_actif.id),
    [etat.journaux_importations, etablissement_actif.id]
  );
  const demandes_conge_etablissement = useMemo(
    () => etat.demandes_conge.filter((l) => l.id_etablissement === etablissement_actif.id),
    [etat.demandes_conge, etablissement_actif.id]
  );
  const journaux_audit_etablissement = useMemo(
    () => etat.journaux_audit.filter((a) => a.id_etablissement === etablissement_actif.id),
    [etat.journaux_audit, etablissement_actif.id]
  );
  const file_hors_ligne_etablissement = useMemo(
    () => etat.file_hors_ligne.filter((q) => q.id_etablissement === etablissement_actif.id),
    [etat.file_hors_ligne, etablissement_actif.id]
  );
  const notifications_etablissement = useMemo(
    () => notifications.filter((n) => n.id_etablissement === etablissement_actif.id),
    [notifications, etablissement_actif.id]
  );

  const valeur: ValeurContexteErp = {
    configuration_plateforme: etat.configuration_plateforme,
    mode_affichage,
    definir_mode_affichage,
    est_authentifie,
    chargement_session_backend,
    etablissements: etat.etablissements,
    etablissements_accessibles,
    utilisateurs: etat.utilisateurs,
    etablissement_actif,
    terminologie,
    utilisateur_actif,
    id_role_actif,
    devise_active,
    langue_active,
    definir_langue_active,
    t,
    theme,
    barre_laterale_reduite,
    route_active,
    section_plateforme_active,
    resume_plateforme_nav,
    definir_resume_plateforme_nav,
    id_apprenant_selectionne,
    ecran_connexion_ouvert,
    palette_commandes_ouverte,
    modale_nouvel_etablissement_ouverte,
    modale_don_ouverte,
    modale_aide_ouverte,
    offre_saas_creation_selectionnee,
    hors_ligne_simule,
    navigateur_en_ligne,
    notifications_toast,
    notifications: notifications_etablissement,
    unites_etablissement,
    elements_etablissement,
    enseignants_etablissement,
    apprenants_etablissement,
    inscriptions_etablissement,
    paiements_etablissement,
    notes_etablissement,
    presences_etablissement,
    emplois_du_temps_etablissement,
    evenements_calendrier_etablissement,
    documents_etablissement,
    partenaires_etablissement,
    depenses_etablissement,
    paie_etablissement,
    communications_etablissement,
    cahiers_textes_etablissement,
    soutenances_etablissement,
    livres_bibliotheque_etablissement,
    emprunts_bibliotheque_etablissement,
    infirmerie_etablissement,
    discipline_etablissement,
    abonnements_etablissement,
    inventaire_etablissement,
    prets_materiels_etablissement,
    anciens_etablissement,
    ressources_lms_etablissement,
    devoirs_lms_etablissement,
    remises_devoirs_etablissement,
    utilisateurs_etablissement,
    invitations_etablissement,
    invitations_accessibles,
    jeton_invitation_actif,
    ouvrir_activation_invitation,
    actualites_etablissement,
    consentements_rgpd_etablissement,
    demandes_rgpd_etablissement,
    fils_discussion_etablissement,
    badges_etablissement,
    journaux_import_etablissement,
    demandes_conge_etablissement,
    tous_les_apprenants: etat.apprenants,
    tous_les_paiements: etat.paiements,
    tous_les_documents: etat.documents,
    journaux_audit: journaux_audit_etablissement,
    file_hors_ligne: file_hors_ligne_etablissement,
    changer_etablissement,
    mettre_a_jour_etablissement,
    confirmer_paiement_saas,
    basculer_statut_etablissement,
    creer_etablissement_complet,
    supprimer_etablissement,
    restaurer_etablissement,
    connecter_utilisateur,
    connecter_avec_google,
    authentifier_par_identifiants,
    defi_2fa_en_attente,
    soumettre_code_2fa,
    annuler_defi_2fa,
    verification_publique_ouverte,
    empreinte_verification_publique,
    ouvrir_verification_publique,
    fermer_verification_publique,
    session_support_active,
    activer_session_support_locale,
    quitter_session_support,
    synchroniser_utilisateur_courant,
    demander_reinitialisation_mot_de_passe,
    confirmer_reinitialisation_mot_de_passe,
    deconnecter,
    simuler_role_etablissement,
    definir_route_active,
    definir_section_plateforme_active,
    ouvrir_console_plateforme,
    ouvrir_dossier_apprenant,
    fermer_dossier_apprenant,
    definir_devise_active,
    basculer_theme,
    definir_barre_laterale_reduite,
    definir_ecran_connexion_ouvert,
    definir_palette_commandes_ouverte,
    definir_modale_nouvel_etablissement_ouverte,
    definir_modale_don_ouverte,
    definir_modale_aide_ouverte,
    definir_offre_saas_creation_selectionnee,
    definir_hors_ligne_simule,
    obtenir_permissions_role,
    basculer_permission_role,
    a_permission,
    ajouter_unite_academique,
    modifier_unite_academique,
    supprimer_unite_academique,
    dupliquer_unite_academique,
    deployer_pack_cycle,
    ajouter_element_pedagogique,
    modifier_element_pedagogique,
    supprimer_element_pedagogique,
    ajouter_personnel_enseignant,
    modifier_personnel_enseignant,
    supprimer_personnel_enseignant,
    affecter_enseignant_pedagogie,
    inscrire_apprenant,
    reinscrire_apprenant,
    modifier_inscription,
    annuler_inscription,
    archiver_inscription,
    supprimer_inscription,
    inscrire_apprenants_lot,
    mettre_a_jour_apprenant,
    encaisser_paiement,
    declarer_paiement_portail,
    annuler_paiement,
    enregistrer_note,
    modifier_note,
    supprimer_note,
    basculer_verrouillage_notes_element,
    enregistrer_presences_lot,
    synchroniser_file_hors_ligne,
    ajouter_creneau_emploi_du_temps,
    modifier_creneau_emploi_du_temps,
    supprimer_creneau_emploi_du_temps,
    ajouter_evenement_calendrier,
    modifier_evenement_calendrier,
    supprimer_evenement_calendrier,
    ajouter_entree_cahier_textes,
    modifier_entree_cahier_textes,
    supprimer_entree_cahier_textes,
    attribuer_stage,
    ajouter_partenaire_stage,
    modifier_partenaire_stage,
    supprimer_partenaire_stage,
    ajouter_soutenance,
    mettre_a_jour_soutenance,
    supprimer_soutenance,
    enregistrer_depense,
    modifier_depense,
    supprimer_depense,
    creer_bulletin_paie,
    modifier_bulletin_paie,
    supprimer_bulletin_paie,
    marquer_paie_payee,
    creer_demande_conge,
    modifier_demande_conge,
    supprimer_demande_conge,
    mettre_a_jour_statut_conge,
    emettre_document_officiel,
    envoyer_communication,
    ajouter_livre_bibliotheque,
    mettre_a_jour_livre_bibliotheque,
    supprimer_livre_bibliotheque,
    emprunter_livre,
    retourner_livre,
    prolonger_emprunt_livre,
    ajouter_article_inventaire,
    mettre_a_jour_article_inventaire,
    supprimer_article_inventaire,
    preter_materiel,
    retourner_materiel,
    ajouter_visite_infirmerie,
    supprimer_visite_infirmerie,
    ajouter_incident_discipline,
    supprimer_incident_discipline,
    ajouter_ancien_etudiant,
    modifier_ancien_etudiant,
    supprimer_ancien_etudiant,
    supprimer_abonnement_service,
    basculer_abonnement_service,
    ajouter_ressource_lms,
    ajouter_devoir_lms,
    basculer_statut_devoir_lms,
    deposer_travail_devoir_lms,
    annuler_remise_devoir_lms,
    evaluer_remise_devoir_lms,
    ajouter_commentaire_devoir_lms,
    promouvoir_annee_academique,
    reinitialiser_donnees_demo,
    ajouter_article_actualite,
    modifier_article_actualite,
    basculer_epingle_actualite,
    supprimer_article_actualite,
    mettre_a_jour_consentement_rgpd,
    creer_demande_rgpd,
    traiter_demande_rgpd,
    anonymiser_apprenant_rgpd,
    creer_utilisateur_etablissement,
    modifier_utilisateur_etablissement,
    supprimer_utilisateur_etablissement,
    mettre_a_jour_role_utilisateur,
    basculer_actif_utilisateur,
    basculer_2fa_utilisateur,
    reinitialiser_mot_de_passe_utilisateur,
    deverrouiller_compte_utilisateur,
    creer_invitation_individuelle,
    creer_invitations_groupe,
    renvoyer_invitation,
    revoquer_invitation,
    supprimer_invitation,
    resoudre_invitation_par_jeton,
    activer_invitation_avec_mot_de_passe,
    importer_donnees_lot,
    attribuer_badge_apprenant,
    journaliser_scan_badge,
    creer_fil_discussion,
    envoyer_message_direct,
    marquer_fil_lu,
    mettre_a_jour_profil_utilisateur,
    modifier_mon_mot_de_passe,
    finaliser_changement_mot_de_passe_obligatoire,
    mettre_a_jour_configuration_plateforme,
    actualiser_donnees_plateforme,
    rafraichir_donnees_etablissement_courant,
    reinitialiser_configuration_plateforme,
    modifier_utilisateur_plateforme,
    basculer_actif_utilisateur_plateforme,
    basculer_2fa_utilisateur_plateforme,
    reinitialiser_mot_de_passe_plateforme,
    deverrouiller_utilisateur_plateforme,
    ajouter_toast,
    fermer_toast,
    marquer_toutes_notifications_lues,
    ajouter_entree_audit,
  };

  return <ContexteErp.Provider value={valeur}>{children}</ContexteErp.Provider>;
};

export function utiliserErp(): ValeurContexteErp {
  const contexte = useContext(ContexteErp);
  if (!contexte) throw new Error('utiliserErp doit être utilisé dans un FournisseurErp');
  return contexte;
}
