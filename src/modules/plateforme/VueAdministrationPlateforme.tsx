import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  Filter,
  Globe,
  Heart,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Palette,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { AvatarUtilisateur } from '../../composants/interface/AvatarUtilisateur';
import { BadgeTypeEtablissement } from '../../composants/interface/BadgeTypeEtablissement';
import { Bouton } from '../../composants/interface/Bouton';
import { Carte } from '../../composants/interface/Carte';
import { ChampMotDePasse } from '../../composants/interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../../composants/interface/JaugeForceMotDePasse';
import { LogoEtablissement } from '../../composants/interface/LogoEtablissement';
import { LogoPlateforme } from '../../composants/interface/LogoPlateforme';
import { Modale } from '../../composants/interface/Modale';
import { ModaleConfirmationAction } from '../../composants/interface/ModaleConfirmationAction';
import { LogoMoyenPaiement } from '../../composants/paiements/LogoMoyenPaiement';
import { ModaleGestionEtablissement } from './composants/ModaleGestionEtablissement';
import { PanneauAnalytiquePlateforme } from './composants/PanneauAnalytiquePlateforme';
import { PanneauGouvernancePlateforme } from './composants/PanneauGouvernancePlateforme';
import { TiroirSupervisionTenant } from './composants/TiroirSupervisionTenant';
import {
  convertir_prix_forfait_devise_vers_usd,
  convertir_prix_forfait_usd_vers_devise,
  formater_statut_abonnement_saas,
  obtenir_catalogue_forfaits_localise,
  obtenir_definition_forfait,
  obtenir_duree_essai_gratuit,
  resoudre_statut_abonnement_saas,
  StatutAbonnementSaas,
  TARIFS_FORFAITS_SAAS_PAR_DEFAUT,
} from '../../configuration/forfaits_saas';
import { obtenir_element_plateforme } from '../../configuration/navigation';
import { obtenir_moyen_paiement_saas } from '../../configuration/paiements_saas';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { obtenir_nom_pays_localise } from '../../configuration/regions_devises';
import { obtenir_libelle_role_etablissement } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  AnnonceGlobalePlateforme,
  AutoriteTutelleConfig,
  CodePromoSaas,
  CompteUtilisateur,
  ConfigurationEtablissement,
  ConfigurationPlateforme,
  ConfigurationTarifsForfaits,
  FactureSaas,
  JournalAuditPlateforme,
  MetriquesPlateforme,
  ModeleConfigurationType,
  OrganisationReseau,
  PaiementSaas,
  SantePlateforme,
  SauvegardeTenantLog,
  SessionActiveUtilisateur,
  SessionSupportExceptionnel,
  StatsFunnelCreation,
  TentativeConnexion,
  TicketSupportPlateforme,
  TypeEtablissementConfig,
  UtilisateurPlateforme,
} from '../../modeles/erp';
import {
  actions_lot_etablissements_api,
  charger_etablissements_plateforme_api,
  charger_funnel_statistiques_api,
  charger_metriques_plateforme_api,
  charger_sante_plateforme_api,
  est_mode_backend_actif,
  lister_annonces_plateforme_api,
  lister_audit_plateforme_api,
  lister_codes_promo_api,
  lister_factures_saas_api,
  lister_modeles_config_api,
  lister_organisations_reseau_api,
  lister_paiements_saas_api,
  lister_sauvegardes_plateforme_api,
  lister_sessions_plateforme_api,
  lister_sessions_support_plateforme_api,
  lister_tentatives_connexion_plateforme_api,
  lister_tickets_support_plateforme_api,
  lister_tout_api,
  lister_tutelles_config_api,
  lister_types_etab_config_api,
  telecharger_export_reseau_csv_api,
  verifier_document_public_api,
} from '../../services/client_api_django';
import {
  convertir_devise_vers_pivot,
  formater_date_fr,
  formater_montant,
} from '../../services/service_donnees';
import { traiter_logo_plateforme_carre } from '../../utilitaires/image_logo';
import { PanneauDonsPlateforme } from './composants/PanneauDonsPlateforme';

type FiltreSecuriteUtilisateur =
  | 'TOUS'
  | 'ACTIFS'
  | 'SUSPENDUS'
  | 'SUPER_ADMIN'
  | '2FA'
  | 'VERROUILLES';

function convertir_compte_en_plateforme(utilisateur: CompteUtilisateur): UtilisateurPlateforme {
  return {
    id: utilisateur.id,
    nom_complet: utilisateur.nom_complet,
    courriel: utilisateur.courriel,
    telephone: utilisateur.telephone,
    initiales_avatar: utilisateur.initiales_avatar,
    url_avatar: utilisateur.url_avatar,
    poste: utilisateur.poste,
    langue_preferee: utilisateur.langue_preferee,
    est_super_admin_plateforme: Boolean(utilisateur.est_super_admin_plateforme),
    est_actif: utilisateur.est_actif !== false,
    double_facteur_actif: Boolean(utilisateur.double_facteur_actif),
    doit_changer_mot_de_passe: Boolean(utilisateur.doit_changer_mot_de_passe),
    verrouille_jusqua: utilisateur.verrouille_jusqua,
    cree_le: '',
    affiliations: utilisateur.affiliations,
  };
}

function est_compte_verrouille(utilisateur: UtilisateurPlateforme): boolean {
  if (!utilisateur.verrouille_jusqua) return false;
  const date_verrou = new Date(utilisateur.verrouille_jusqua);
  return !Number.isNaN(date_verrou.getTime()) && date_verrou.getTime() > Date.now();
}

const COULEURS_MARQUE: {
  id: ConfigurationPlateforme['couleur_marque'];
  libelle: string;
  pastille: string;
}[] = [
  { id: 'slate', libelle: 'Anthracite', pastille: 'bg-slate-900' },
  { id: 'indigo', libelle: 'Indigo', pastille: 'bg-indigo-600' },
  { id: 'blue', libelle: 'Bleu Royal', pastille: 'bg-blue-700' },
  { id: 'emerald', libelle: 'Émeraude', pastille: 'bg-emerald-600' },
  { id: 'amber', libelle: 'Ambre', pastille: 'bg-amber-600' },
  { id: 'violet', libelle: 'Violet', pastille: 'bg-violet-600' },
];

export const VueAdministrationPlateforme: React.FC = () => {
  const { locale, langue } = utiliserTraduction();
  const {
    configuration_plateforme,
    mettre_a_jour_configuration_plateforme,
    actualiser_donnees_plateforme,
    reinitialiser_configuration_plateforme,
    etablissements,
    utilisateurs,
    utilisateur_actif,
    devise_active,
    etablissement_actif,
    tous_les_apprenants,
    tous_les_paiements,
    tous_les_documents,
    basculer_statut_etablissement,
    supprimer_etablissement,
    restaurer_etablissement,
    mettre_a_jour_etablissement,
    changer_etablissement,
    definir_route_active,
    section_plateforme_active,
    definir_section_plateforme_active,
    definir_resume_plateforme_nav,
    definir_modale_nouvel_etablissement_ouverte,
    definir_modale_don_ouverte,
    ajouter_toast,
    modifier_utilisateur_plateforme,
    basculer_actif_utilisateur_plateforme,
    basculer_2fa_utilisateur_plateforme,
    reinitialiser_mot_de_passe_plateforme,
    deverrouiller_utilisateur_plateforme,
  } = utiliserErp();

  const [actualisation_en_cours, definir_actualisation_en_cours] = useState(false);

  // Filtres, tri, pagination & sélection en lot Réseau
  const [recherche_reseau, definir_recherche_reseau] = useState('');
  const [filtre_paiement_saas, definir_filtre_paiement_saas] = useState<
    'TOUS' | StatutAbonnementSaas
  >('TOUS');
  const [filtre_offre_saas, definir_filtre_offre_saas] = useState<
    'TOUS' | ConfigurationEtablissement['offre_saas']
  >('TOUS');
  const [filtre_statut_etab, definir_filtre_statut_etab] = useState<
    'TOUS' | 'ACTIF' | 'SUSPENDU'
  >('TOUS');
  const [filtre_pays_reseau, definir_filtre_pays_reseau] = useState('TOUS');
  const [filtre_type_reseau, definir_filtre_type_reseau] = useState('TOUS');
  const [inclure_supprimes, definir_inclure_supprimes] = useState(false);
  const [tri_reseau, definir_tri_reseau] = useState<'nom' | 'apprenants' | 'statut'>('nom');
  const [page_reseau, definir_page_reseau] = useState(1);
  const [ids_selectionnes, definir_ids_selectionnes] = useState<string[]>([]);
  const [motif_action_lot, definir_motif_action_lot] = useState('');

  // Tiroirs Supervision & Gestion tenant + Gouvernance plateforme
  const [etab_supervision, definir_etab_supervision] =
    useState<ConfigurationEtablissement | null>(null);
  const [etab_gestion, definir_etab_gestion] =
    useState<ConfigurationEtablissement | null>(null);
  const [etablissements_avec_corbeille, definir_etablissements_avec_corbeille] = useState<
    ConfigurationEtablissement[] | null
  >(null);
  const [metriques_plateforme, definir_metriques_plateforme] =
    useState<MetriquesPlateforme | null>(null);
  const [sante_plateforme, definir_sante_plateforme] = useState<SantePlateforme | null>(null);
  const [stats_funnel, definir_stats_funnel] = useState<StatsFunnelCreation | null>(null);
  const [paiements_saas, definir_paiements_saas] = useState<PaiementSaas[]>([]);
  const [factures_saas, definir_factures_saas] = useState<FactureSaas[]>([]);
  const [codes_promo, definir_codes_promo] = useState<CodePromoSaas[]>([]);
  const [organisations, definir_organisations] = useState<OrganisationReseau[]>([]);
  const [types_config, definir_types_config] = useState<TypeEtablissementConfig[]>([]);
  const [tutelles_config, definir_tutelles_config] = useState<AutoriteTutelleConfig[]>([]);
  const [modeles_config, definir_modeles_config] = useState<ModeleConfigurationType[]>([]);
  const [sessions_support, definir_sessions_support] = useState<SessionSupportExceptionnel[]>([]);
  const [tickets_support, definir_tickets_support] = useState<TicketSupportPlateforme[]>([]);
  const [chargement_tickets_support, definir_chargement_tickets_support] = useState(true);
  const [erreur_tickets_support, definir_erreur_tickets_support] = useState<string | null>(null);
  const [annonces_plateforme, definir_annonces_plateforme] = useState<AnnonceGlobalePlateforme[]>(
    []
  );
  const [audit_plateforme, definir_audit_plateforme] = useState<JournalAuditPlateforme[]>([]);
  const [sauvegardes_plateforme, definir_sauvegardes_plateforme] = useState<SauvegardeTenantLog[]>(
    []
  );
  const [sessions_plateforme, definir_sessions_plateforme] = useState<SessionActiveUtilisateur[]>(
    []
  );
  const [tentatives_connexion, definir_tentatives_connexion] = useState<TentativeConnexion[]>([]);
  const [motif_suspension_cible, definir_motif_suspension_cible] = useState('');
  const [motif_suppression_cible, definir_motif_suppression_cible] = useState('');
  const [confirmation_nom_suppression, definir_confirmation_nom_suppression] = useState('');

  // Gestion Forfaits
  const [enregistrement_forfaits, definir_enregistrement_forfaits] = useState(false);
  const [tarifs_ebauche, definir_tarifs_ebauche] = useState<ConfigurationTarifsForfaits>(
    () => configuration_plateforme.tarifs_forfaits_usd ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT
  );
  const [duree_essai_jours, definir_duree_essai_jours] = useState<number>(() =>
    obtenir_duree_essai_gratuit(configuration_plateforme.parametres_systeme)
  );

  // Gestion Utilisateurs globaux
  const [recherche_utilisateurs, definir_recherche_utilisateurs] = useState('');
  const [filtre_securite_utilisateur, definir_filtre_securite_utilisateur] =
    useState<FiltreSecuriteUtilisateur>('TOUS');
  const [utilisateurs_globaux, definir_utilisateurs_globaux] = useState<UtilisateurPlateforme[]>(
    () => utilisateurs.map(convertir_compte_en_plateforme)
  );
  const [utilisateur_fiche, definir_utilisateur_fiche] = useState<UtilisateurPlateforme | null>(null);
  const [utilisateur_edition, definir_utilisateur_edition] =
    useState<UtilisateurPlateforme | null>(null);
  const [edition_nom, definir_edition_nom] = useState('');
  const [edition_telephone, definir_edition_telephone] = useState('');
  const [edition_poste, definir_edition_poste] = useState('');
  const [edition_langue, definir_edition_langue] =
    useState<NonNullable<CompteUtilisateur['langue_preferee']>>('Français');
  const [edition_2fa, definir_edition_2fa] = useState(false);
  const [utilisateur_mdp_cible, definir_utilisateur_mdp_cible] =
    useState<UtilisateurPlateforme | null>(null);
  const [nouveau_mdp_saisi, definir_nouveau_mdp_saisi] = useState('');
  const [exiger_changement_mdp, definir_exiger_changement_mdp] = useState(true);
  const [cible_suspension_utilisateur, definir_cible_suspension_utilisateur] =
    useState<UtilisateurPlateforme | null>(null);
  const [action_utilisateur_en_cours, definir_action_utilisateur_en_cours] = useState(false);

  // Vérification QR & Marque blanche
  const [recherche_verification, definir_recherche_verification] = useState('');
  const [verification_serveur_plateforme, definir_verification_serveur_plateforme] = useState<{
    numero_document: string;
    type_document: string;
    emis_le: string;
    etablissement: string;
    autorite_tutelle: string;
  } | null>(null);
  const [cible_suppression, definir_cible_suppression] =
    useState<ConfigurationEtablissement | null>(null);
  const [cible_suspension, definir_cible_suspension] =
    useState<ConfigurationEtablissement | null>(null);
  const [confirmation_reinit_marque, definir_confirmation_reinit_marque] = useState(false);
  const ref_champ_logo = useRef<HTMLInputElement>(null);
  const [ebauche, definir_ebauche] = useState<ConfigurationPlateforme>(configuration_plateforme);

  // Synchronise les badges & le voyant de santé de la barre latérale dès que les données bougent
  const info_section_active = obtenir_element_plateforme(section_plateforme_active);

  useEffect(() => {
    definir_ebauche(configuration_plateforme);
  }, [configuration_plateforme]);

  useEffect(() => {
    definir_tarifs_ebauche(
      configuration_plateforme.tarifs_forfaits_usd ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT
    );
    definir_duree_essai_jours(
      obtenir_duree_essai_gratuit(configuration_plateforme.parametres_systeme)
    );
  }, [configuration_plateforme.tarifs_forfaits_usd, configuration_plateforme.parametres_systeme]);

  // En mode autonome, garder utilisateurs_globaux aligné avec le contexte ERP
  useEffect(() => {
    if (!est_mode_backend_actif()) {
      definir_utilisateurs_globaux(utilisateurs.map(convertir_compte_en_plateforme));
    }
  }, [utilisateurs]);

  const charger_donnees_gouvernance = useCallback(async () => {
    if (!est_mode_backend_actif()) {
      definir_erreur_tickets_support(
        t_ui("La liste des tickets nécessite une connexion au serveur.")
      );
      definir_chargement_tickets_support(false);
      return;
    }
    definir_erreur_tickets_support(null);
    definir_chargement_tickets_support(true);
    const resultats = await Promise.allSettled([
      charger_metriques_plateforme_api(),
      charger_sante_plateforme_api(),
      charger_funnel_statistiques_api(),
      lister_paiements_saas_api(),
      lister_factures_saas_api(),
      lister_codes_promo_api(),
      lister_organisations_reseau_api(),
      lister_types_etab_config_api(),
      lister_tutelles_config_api(),
      lister_modeles_config_api(),
      lister_sessions_support_plateforme_api(),
      lister_tickets_support_plateforme_api(),
      lister_annonces_plateforme_api(),
      lister_audit_plateforme_api(),
      lister_sauvegardes_plateforme_api(),
      lister_sessions_plateforme_api(),
      lister_tentatives_connexion_plateforme_api(),
      inclure_supprimes ? charger_etablissements_plateforme_api(true) : Promise.resolve(null),
    ]);
    const val = <T,>(idx: number): T | null => {
      const r = resultats[idx];
      return r && r.status === 'fulfilled' ? (r.value as T) : null;
    };
    const met = val<MetriquesPlateforme>(0);
    if (met) definir_metriques_plateforme(met);
    const san = val<SantePlateforme>(1);
    if (san) definir_sante_plateforme(san);
    const fun = val<StatsFunnelCreation>(2);
    if (fun) definir_stats_funnel(fun);
    const pai = val<PaiementSaas[]>(3);
    if (pai) definir_paiements_saas(pai);
    const fac = val<FactureSaas[]>(4);
    if (fac) definir_factures_saas(fac);
    const pro = val<CodePromoSaas[]>(5);
    if (pro) definir_codes_promo(pro);
    const org = val<OrganisationReseau[]>(6);
    if (org) definir_organisations(org);
    const typ = val<TypeEtablissementConfig[]>(7);
    if (typ) definir_types_config(typ);
    const tut = val<AutoriteTutelleConfig[]>(8);
    if (tut) definir_tutelles_config(tut);
    const mod = val<ModeleConfigurationType[]>(9);
    if (mod) definir_modeles_config(mod);
    const sup = val<SessionSupportExceptionnel[]>(10);
    if (sup) definir_sessions_support(sup);
    const tks = resultats[11];
    if (tks.status === 'fulfilled') {
      definir_tickets_support(tks.value);
      definir_erreur_tickets_support(null);
    } else {
      definir_erreur_tickets_support(
        tks.reason instanceof Error
          ? tks.reason.message
          : t_ui("Impossible de charger les tickets d’assistance.")
      );
    }
    definir_chargement_tickets_support(false);
    const ann = val<AnnonceGlobalePlateforme[]>(12);
    if (ann) definir_annonces_plateforme(ann);
    const aud = val<JournalAuditPlateforme[]>(13);
    if (aud) definir_audit_plateforme(aud);
    const sau = val<SauvegardeTenantLog[]>(14);
    if (sau) definir_sauvegardes_plateforme(sau);
    const ses = val<SessionActiveUtilisateur[]>(15);
    if (ses) definir_sessions_plateforme(ses);
    const ten = val<TentativeConnexion[]>(16);
    if (ten) definir_tentatives_connexion(ten);
    const etabs_corb = val<ConfigurationEtablissement[] | null>(17);
    if (etabs_corb) definir_etablissements_avec_corbeille(etabs_corb);
  }, [inclure_supprimes]);

  const actualiser_donnees = useCallback(
    async (silencieux = false) => {
      definir_actualisation_en_cours(true);
      try {
        const actualisation_ok = await actualiser_donnees_plateforme();
        if (!actualisation_ok) return;
        if (est_mode_backend_actif()) {
          const comptes = await lister_tout_api<UtilisateurPlateforme>(
            '/api/plateforme/utilisateurs/'
          );
          definir_utilisateurs_globaux(comptes);
          await charger_donnees_gouvernance();
        } else {
          definir_utilisateurs_globaux(utilisateurs.map(convertir_compte_en_plateforme));
        }
        if (!silencieux) {
          ajouter_toast({
            titre: t_ui("Données de la plateforme actualisées"),
            variante: 'success',
          });
        }
      } catch (erreur) {
        ajouter_toast({
          titre: t_ui("Actualisation des utilisateurs impossible"),
          description:
            erreur instanceof Error
              ? erreur.message
              : t_ui("Erreur de synchronisation avec le serveur."),
          variante: 'error',
        });
      } finally {
        definir_actualisation_en_cours(false);
      }
    },
    [actualiser_donnees_plateforme, charger_donnees_gouvernance, utilisateurs, ajouter_toast]
  );

  useEffect(() => {
    void actualiser_donnees(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!est_mode_backend_actif()) return;
    if (inclure_supprimes) {
      void charger_etablissements_plateforme_api(true)
        .then((liste) => definir_etablissements_avec_corbeille(liste))
        .catch(() => undefined);
    } else {
      definir_etablissements_avec_corbeille(null);
    }
  }, [inclure_supprimes]);

  useEffect(() => {
    definir_etablissements_avec_corbeille((prev) => {
      if (!prev) return prev;
      const par_id = new Map(etablissements.map((e) => [e.id, e]));
      return prev.map((e) => {
        const recent = par_id.get(e.id);
        return recent ? { ...e, ...recent } : e;
      });
    });
  }, [etablissements]);

  const synchroniser_etablissement_local = useCallback((mis_a_jour: ConfigurationEtablissement) => {
    definir_etab_gestion((prev) =>
      prev?.id === mis_a_jour.id ? { ...prev, ...mis_a_jour } : prev
    );
    definir_etab_supervision((prev) =>
      prev?.id === mis_a_jour.id ? { ...prev, ...mis_a_jour } : prev
    );
    definir_etablissements_avec_corbeille((prev) =>
      prev ? prev.map((e) => (e.id === mis_a_jour.id ? { ...e, ...mis_a_jour } : e)) : prev
    );
  }, []);

  const catalogue_forfaits = useMemo(
    () =>
      obtenir_catalogue_forfaits_localise(
        langue,
        tarifs_ebauche,
        devise_active,
        etablissement_actif.taux_change_usd
      ),
    [langue, tarifs_ebauche, devise_active, etablissement_actif.taux_change_usd]
  );

  const forfaits_modifies = useMemo(() => {
    const ref = configuration_plateforme.tarifs_forfaits_usd ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT;
    const duree_ref = obtenir_duree_essai_gratuit(configuration_plateforme.parametres_systeme);
    return (
      JSON.stringify(tarifs_ebauche) !== JSON.stringify(ref)
      || duree_essai_jours !== duree_ref
    );
  }, [tarifs_ebauche, configuration_plateforme.tarifs_forfaits_usd, duree_essai_jours, configuration_plateforme.parametres_systeme]);

  const marque_modifiee = useMemo(
    () => JSON.stringify(ebauche) !== JSON.stringify(configuration_plateforme),
    [ebauche, configuration_plateforme]
  );

  const modifier_tarif_forfait = (
    offre: ConfigurationEtablissement['offre_saas'],
    modifications: Partial<ConfigurationTarifsForfaits[ConfigurationEtablissement['offre_saas']]>
  ) => {
    definir_tarifs_ebauche((precedent) => ({
      ...precedent,
      [offre]: { ...precedent[offre], ...modifications },
    }));
  };

  const enregistrer_tarifs_forfaits = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    definir_enregistrement_forfaits(true);
    try {
      await mettre_a_jour_configuration_plateforme({
        tarifs_forfaits_usd: tarifs_ebauche,
        parametres_systeme: {
          ...(configuration_plateforme.parametres_systeme ?? {}),
          duree_essai_jours,
        },
      });
    } finally {
      definir_enregistrement_forfaits(false);
    }
  };

  const etablissements_reseau = useMemo(() => {
    if (inclure_supprimes) {
      return est_mode_backend_actif() && etablissements_avec_corbeille
        ? etablissements_avec_corbeille
        : etablissements;
    }
    return etablissements.filter((e) => !e.est_supprime);
  }, [inclure_supprimes, etablissements_avec_corbeille, etablissements]);

  const demandes_paiement_attente = useMemo(
    () =>
      etablissements_reseau.filter(
        (etab) => !etab.est_supprime && resoudre_statut_abonnement_saas(etab) === 'EN_ATTENTE_PAIEMENT'
      ),
    [etablissements_reseau]
  );

  const indicateurs = useMemo(() => {
    const etabs_hors_corbeille = etablissements_reseau.filter((e) => !e.est_supprime);
    const etablissements_actifs = etabs_hors_corbeille.filter((etab) => etab.statut !== 'SUSPENDU').length;
    const nombre_pays = new Set(etabs_hors_corbeille.map((etab) => etab.code_pays)).size;
    const mode_backend = est_mode_backend_actif();
    const total_apprenants = mode_backend
      ? etabs_hors_corbeille.reduce((s, e) => s + (e.nombre_apprenants_total ?? 0), 0)
      : tous_les_apprenants.length;
    const total_documents = mode_backend
      ? etabs_hors_corbeille.reduce((s, e) => s + (e.nombre_documents_total ?? 0), 0)
      : tous_les_documents.length;
    const nombre_essais = etabs_hors_corbeille.filter(
      (etab) => resoudre_statut_abonnement_saas(etab) === 'ESSAI_14J'
    ).length;
    const abonnements_payes = etabs_hors_corbeille.filter(
      (etab) => resoudre_statut_abonnement_saas(etab) === 'PAYE'
    ).length;
    const abonnements_gratuits = etabs_hors_corbeille.filter(
      (etab) => resoudre_statut_abonnement_saas(etab) === 'GRATUIT'
    ).length;

    const revenu_attente_usd = demandes_paiement_attente.reduce(
      (somme, etab) =>
        somme +
        obtenir_definition_forfait(
          etab.offre_saas,
          langue,
          configuration_plateforme.tarifs_forfaits_usd
        ).prix_mensuel_usd,
      0
    );

    const revenu_mensuel_usd =
      metriques_plateforme?.mrr_usd ??
      etabs_hors_corbeille.reduce((somme, etab) => {
        if (resoudre_statut_abonnement_saas(etab) !== 'PAYE') return somme;
        return (
          somme +
          obtenir_definition_forfait(etab.offre_saas, langue, configuration_plateforme.tarifs_forfaits_usd)
            .prix_mensuel_usd
        );
      }, 0);

    const total_encaisse_pivot = mode_backend
      ? convertir_devise_vers_pivot(
          metriques_plateforme?.revenu_saas_valide_usd ?? 0,
          'USD',
          etablissement_actif.taux_change_usd
        )
      : tous_les_paiements
          .filter((paiement) => paiement.statut === 'VALIDE')
          .reduce((somme, paiement) => somme + paiement.montant_htg, 0);

    const utilisateurs_actifs = utilisateurs_globaux.filter((u) => u.est_actif).length;
    const utilisateurs_2fa = utilisateurs_globaux.filter((u) => u.double_facteur_actif).length;
    const utilisateurs_verrouilles = utilisateurs_globaux.filter(est_compte_verrouille).length;

    return {
      etablissements_actifs,
      nombre_pays,
      total_apprenants,
      total_documents,
      nombre_essais,
      abonnements_payes,
      abonnements_gratuits,
      nombre_paiements_attente:
        metriques_plateforme?.paiements_saas_en_attente ?? demandes_paiement_attente.length,
      revenu_attente_pivot_htg: convertir_devise_vers_pivot(
        revenu_attente_usd,
        'USD',
        etablissement_actif.taux_change_usd
      ),
      utilisateurs_actifs,
      utilisateurs_2fa,
      utilisateurs_verrouilles,
      revenu_mensuel_pivot_htg: convertir_devise_vers_pivot(
        revenu_mensuel_usd,
        'USD',
        etablissement_actif.taux_change_usd
      ),
      total_encaisse_pivot,
    };
  }, [
    etablissements_reseau,
    metriques_plateforme,
    tous_les_apprenants,
    tous_les_documents,
    tous_les_paiements,
    utilisateurs_globaux,
    demandes_paiement_attente,
    configuration_plateforme.tarifs_forfaits_usd,
    etablissement_actif.taux_change_usd,
    langue,
  ]);

  const proprietaires_par_etablissement = useMemo(() => {
    const carte = new Map<string, { nom_complet: string; courriel: string }>();
    for (const etab of etablissements_reseau) {
      if (etab.proprietaire_nom || etab.proprietaire_courriel) {
        carte.set(etab.id, {
          nom_complet: (etab.proprietaire_nom || etab.nom_direction || '').trim(),
          courriel: (etab.proprietaire_courriel || etab.courriel || '').trim(),
        });
        continue;
      }
      const utilisateur_designe = etab.id_proprietaire
        ? utilisateurs_globaux.find((u) => u.id === etab.id_proprietaire)
        : undefined;
      if (utilisateur_designe) {
        carte.set(etab.id, {
          nom_complet: utilisateur_designe.nom_complet,
          courriel: utilisateur_designe.courriel,
        });
        continue;
      }
      const utilisateurs_etab = utilisateurs_globaux.filter(
        (u) =>
          !u.est_super_admin_plateforme &&
          u.affiliations.some((aff) => aff.id_etablissement === etab.id)
      );
      const directeur = utilisateurs_etab.find((u) =>
        u.affiliations.some(
          (aff) => aff.id_etablissement === etab.id && aff.id_role === 'DIRECTEUR'
        )
      );
      if (directeur) {
        carte.set(etab.id, {
          nom_complet: directeur.nom_complet,
          courriel: directeur.courriel,
        });
        continue;
      }
      carte.set(etab.id, {
        nom_complet: (etab.nom_direction || '').trim(),
        courriel: (etab.courriel || '').trim(),
      });
    }
    return carte;
  }, [etablissements_reseau, utilisateurs_globaux]);

  const pays_disponibles_reseau = useMemo(
    () => Array.from(new Set(etablissements_reseau.map((e) => e.code_pays))).sort(),
    [etablissements_reseau]
  );

  const etablissements_filtres = useMemo(() => {
    const req = recherche_reseau.trim().toLocaleLowerCase(locale);
    const liste = etablissements_reseau.filter((etab) => {
      if (!inclure_supprimes && etab.est_supprime) return false;
      if (filtre_paiement_saas !== 'TOUS') {
        if (resoudre_statut_abonnement_saas(etab) !== filtre_paiement_saas) return false;
      }
      if (filtre_offre_saas !== 'TOUS' && etab.offre_saas !== filtre_offre_saas) return false;
      if (filtre_statut_etab !== 'TOUS' && etab.statut !== filtre_statut_etab) return false;
      if (filtre_pays_reseau !== 'TOUS' && etab.code_pays !== filtre_pays_reseau) return false;
      if (filtre_type_reseau !== 'TOUS' && etab.type !== filtre_type_reseau) return false;
      if (!req) return true;
      const proprietaire = proprietaires_par_etablissement.get(etab.id);
      return (
        etab.nom.toLocaleLowerCase(locale).includes(req) ||
        etab.nom_court.toLocaleLowerCase(locale).includes(req) ||
        etab.code.toLocaleLowerCase(locale).includes(req) ||
        etab.ville.toLocaleLowerCase(locale).includes(req) ||
        etab.nom_pays.toLocaleLowerCase(locale).includes(req) ||
        (etab.reference_paiement_saas ?? '').toLocaleLowerCase(locale).includes(req) ||
        (proprietaire?.nom_complet ?? '').toLocaleLowerCase(locale).includes(req) ||
        (proprietaire?.courriel ?? '').toLocaleLowerCase(locale).includes(req)
      );
    });
    const get_effectif = (e: ConfigurationEtablissement) =>
      est_mode_backend_actif()
        ? (e.nombre_apprenants_total ?? 0)
        : tous_les_apprenants.filter((a) => a.id_etablissement === e.id).length;

    return [...liste].sort((a, b) => {
      if (tri_reseau === 'apprenants') return get_effectif(b) - get_effectif(a);
      if (tri_reseau === 'statut') return (a.statut ?? 'ACTIF').localeCompare(b.statut ?? 'ACTIF');
      return a.nom.localeCompare(b.nom, locale);
    });
  }, [
    etablissements_reseau,
    inclure_supprimes,
    recherche_reseau,
    filtre_paiement_saas,
    filtre_offre_saas,
    filtre_statut_etab,
    filtre_pays_reseau,
    filtre_type_reseau,
    proprietaires_par_etablissement,
    tri_reseau,
    tous_les_apprenants,
    locale,
  ]);

  const TAILLE_PAGE_RESEAU = 15;
  const total_pages_reseau = Math.max(1, Math.ceil(etablissements_filtres.length / TAILLE_PAGE_RESEAU));
  const page_reseau_courante = Math.min(page_reseau, total_pages_reseau);
  const etablissements_pagines = useMemo(() => {
    const debut = (page_reseau_courante - 1) * TAILLE_PAGE_RESEAU;
    return etablissements_filtres.slice(debut, debut + TAILLE_PAGE_RESEAU);
  }, [etablissements_filtres, page_reseau_courante]);

  const utilisateurs_filtres = useMemo(() => {
    const requete = recherche_utilisateurs.trim().toLocaleLowerCase(locale);
    return utilisateurs_globaux
      .filter((utilisateur) => {
        if (filtre_securite_utilisateur === 'ACTIFS' && !utilisateur.est_actif) return false;
        if (filtre_securite_utilisateur === 'SUSPENDUS' && utilisateur.est_actif) return false;
        if (filtre_securite_utilisateur === 'SUPER_ADMIN' && !utilisateur.est_super_admin_plateforme)
          return false;
        if (filtre_securite_utilisateur === '2FA' && !utilisateur.double_facteur_actif)
          return false;
        if (filtre_securite_utilisateur === 'VERROUILLES' && !est_compte_verrouille(utilisateur))
          return false;

        if (!requete) return true;
        const noms_etabs = utilisateur.affiliations
          .map(
            (aff) =>
              etablissements.find((e) => e.id === aff.id_etablissement)?.nom_court ??
              aff.id_etablissement
          )
          .join(' ')
          .toLocaleLowerCase(locale);

        return (
          utilisateur.nom_complet.toLocaleLowerCase(locale).includes(requete) ||
          utilisateur.courriel.toLocaleLowerCase(locale).includes(requete) ||
          utilisateur.telephone.toLocaleLowerCase(locale).includes(requete) ||
          (utilisateur.poste ?? '').toLocaleLowerCase(locale).includes(requete) ||
          noms_etabs.includes(requete)
        );
      })
      .sort((a, b) => {
        const date_a = Date.parse(a.cree_le);
        const date_b = Date.parse(b.cree_le);
        const horodatage_a = Number.isFinite(date_a) ? date_a : Number.NEGATIVE_INFINITY;
        const horodatage_b = Number.isFinite(date_b) ? date_b : Number.NEGATIVE_INFINITY;
        return horodatage_b - horodatage_a;
      });
  }, [
    utilisateurs_globaux,
    recherche_utilisateurs,
    filtre_securite_utilisateur,
    etablissements,
    locale,
  ]);

  const document_correspondant = useMemo(() => {
    const requete = recherche_verification.trim().toLowerCase();
    if (!requete) return null;
    return (
      tous_les_documents.find(
        (doc) =>
          doc.empreinte_verification.toLowerCase() === requete ||
          doc.numero_document.toLowerCase() === requete
      ) ?? null
    );
  }, [recherche_verification, tous_les_documents]);

  useEffect(() => {
    const requete = recherche_verification.trim();
    if (!est_mode_backend_actif() || !requete || document_correspondant || requete.length < 6) {
      definir_verification_serveur_plateforme(null);
      return;
    }
    let annule = false;
    const minuteur = setTimeout(() => {
      verifier_document_public_api(requete)
        .then((res) => {
          if (annule || !res.valide) return;
          definir_verification_serveur_plateforme({
            numero_document: res.numero_document,
            type_document: res.type_document,
            emis_le: res.emis_le,
            etablissement: res.etablissement,
            autorite_tutelle: res.autorite_tutelle,
          });
        })
        .catch(() => {
          if (!annule) definir_verification_serveur_plateforme(null);
        });
    }, 300);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [recherche_verification, document_correspondant]);

  const synchroniser_utilisateur_local = (mis_a_jour: CompteUtilisateur | null) => {
    if (!mis_a_jour) return;
    definir_utilisateurs_globaux((precedent) =>
      precedent.map((u) =>
        u.id === mis_a_jour.id
          ? {
              ...u,
              ...convertir_compte_en_plateforme(mis_a_jour),
              cree_le: u.cree_le,
            }
          : u
      )
    );
    if (utilisateur_fiche?.id === mis_a_jour.id) {
      definir_utilisateur_fiche((prev) =>
        prev
          ? {
              ...prev,
              ...convertir_compte_en_plateforme(mis_a_jour),
              cree_le: prev.cree_le,
            }
          : null
      );
    }
  };

  const ouvrir_edition_utilisateur = (u: UtilisateurPlateforme) => {
    definir_utilisateur_edition(u);
    definir_edition_nom(u.nom_complet);
    definir_edition_telephone(u.telephone);
    definir_edition_poste(u.poste ?? '');
    definir_edition_langue(u.langue_preferee ?? 'Français');
    definir_edition_2fa(Boolean(u.double_facteur_actif));
  };

  const enregistrer_edition_utilisateur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!utilisateur_edition || !edition_nom.trim()) return;
    definir_action_utilisateur_en_cours(true);
    try {
      const maj = await modifier_utilisateur_plateforme(utilisateur_edition.id, {
        nom_complet: edition_nom.trim(),
        telephone: edition_telephone.trim(),
        poste: edition_poste.trim(),
        langue_preferee: edition_langue,
        double_facteur_actif: edition_2fa,
      });
      if (maj) {
        synchroniser_utilisateur_local(maj);
        definir_utilisateur_edition(null);
      }
    } finally {
      definir_action_utilisateur_en_cours(false);
    }
  };

  const soumettre_reinit_mdp_utilisateur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!utilisateur_mdp_cible) return;
    definir_action_utilisateur_en_cours(true);
    try {
      const ok = await reinitialiser_mot_de_passe_plateforme(
        utilisateur_mdp_cible.id,
        nouveau_mdp_saisi,
        { doit_changer_mot_de_passe: exiger_changement_mdp }
      );
      if (ok) {
        definir_utilisateurs_globaux((prev) =>
          prev.map((u) =>
            u.id === utilisateur_mdp_cible.id
              ? {
                  ...u,
                  doit_changer_mot_de_passe: exiger_changement_mdp,
                  verrouille_jusqua: undefined,
                }
              : u
          )
        );
        definir_utilisateur_mdp_cible(null);
        definir_nouveau_mdp_saisi('');
      }
    } finally {
      definir_action_utilisateur_en_cours(false);
    }
  };

  const copier_courriel_utilisateur = async (courriel: string) => {
    try {
      await navigator.clipboard.writeText(courriel);
      ajouter_toast({
        titre: t_ui("Courriel copié"),
        description: courriel,
        variante: 'info',
      });
    } catch {
      ajouter_toast({
        titre: t_ui("Copie impossible dans ce navigateur"),
        variante: 'warning',
      });
    }
  };

  const gerer_fichier_logo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    try {
      const url_donnees = await traiter_logo_plateforme_carre(fichier, 256);
      definir_ebauche((precedent) => ({ ...precedent, url_logo: url_donnees }));
      mettre_a_jour_configuration_plateforme({ url_logo: url_donnees });
    } catch (erreur) {
      ajouter_toast({
        titre: erreur instanceof Error ? erreur.message : t_ui("Impossible de charger ce logo"),
        variante: 'error',
      });
    } finally {
      if (ref_champ_logo.current) ref_champ_logo.current.value = '';
    }
  };

  const gerer_enregistrement_plateforme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ebauche.nom_plateforme.trim()) return;
    mettre_a_jour_configuration_plateforme({
      ...ebauche,
      nom_plateforme: ebauche.nom_plateforme.trim(),
      initiales_logo: (
        ebauche.initiales_logo.trim() ||
        ebauche.nom_plateforme.trim()[0] ||
        'K'
      ).toUpperCase(),
    });
  };

  const valider_paiement_etablissement = (etab: ConfigurationEtablissement) => {
    mettre_a_jour_etablissement(etab.id, {
      statut_abonnement_saas: 'PAYE',
    });
    ajouter_toast({
      titre: t_ui("Paiement SaaS validé"),
      description: t_ui("{p0} est maintenant actif sur le forfait {p1}.", {
        p0: etab.nom_court,
        p1: t_ui(etab.offre_saas),
      }),
      variante: 'success',
    });
  };

  useEffect(() => {
    const paiements_api = paiements_saas.filter((p) => p.statut === 'EN_ATTENTE').length;
    const paiements_en_attente = Math.max(paiements_api, demandes_paiement_attente.length);
    const tickets_ouverts = tickets_support.filter(
      (tk) => tk.statut !== 'RESOLU' && tk.statut !== 'FERME'
    ).length;
    const sante_statut = sante_plateforme
      ? sante_plateforme.base_donnees_ok && sante_plateforme.erreurs_5xx_24h === 0
        ? 'ok'
        : 'degrade'
      : 'inconnu';
    definir_resume_plateforme_nav((precedent) => {
      if (
        precedent.paiements_en_attente === paiements_en_attente &&
        precedent.tickets_ouverts === tickets_ouverts &&
        precedent.sante_statut === sante_statut
      ) {
        return precedent;
      }
      return { paiements_en_attente, tickets_ouverts, sante_statut };
    });
  }, [
    paiements_saas,
    demandes_paiement_attente.length,
    tickets_support,
    sante_plateforme,
    definir_resume_plateforme_nav,
  ]);

  return (
    <div className="space-y-5">
      {/* En-tête contextuel de la section active (pilotée par la barre latérale) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            {t_ui(info_section_active.libelle)}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t_ui(info_section_active.description)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(section_plateforme_active === 'apercu' ||
            section_plateforme_active === 'etablissements') && (
            <Bouton
              variante="principal"
              taille="sm"
              onClick={() => definir_modale_nouvel_etablissement_ouverte(true)}
            >
              <Plus className="w-4 h-4" />
              <span>{t_ui("Déployer un établissement")}</span>
            </Bouton>
          )}
          {section_plateforme_active === 'dons' && (
            <Bouton
              variante="principal"
              taille="sm"
              onClick={() => definir_modale_don_ouverte(true)}
            >
              <Heart className="w-4 h-4" />
              <span>{t_ui("Faire un don / Soutenir")}</span>
            </Bouton>
          )}
          <Bouton
            variante="secondaire"
            taille="sm"
            disabled={actualisation_en_cours}
            onClick={() => void actualiser_donnees(false)}
            title={t_ui("Actualiser les données de la plateforme")}
          >
            <RotateCcw
              className={`w-4 h-4 ${actualisation_en_cours ? 'animate-spin' : ''}`}
            />
            <span>{t_ui("Actualiser")}</span>
          </Bouton>
        </div>
      </div>

      {section_plateforme_active === 'apercu' ? (
        <>
          {/* Indicateurs clés de performance (KPI) — Grille équilibrée 4×2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Nouveau KPI prioritaire : Demandes de paiement en attente */}
            <button
              type="button"
              onClick={() => {
                definir_section_plateforme_active('paiements');
              }}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                indicateurs.nombre_paiements_attente > 0
                  ? 'border-amber-300 bg-amber-50/70 hover:bg-amber-50 dark:border-amber-800/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/45'
                  : 'border-slate-200 bg-white hover:bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t_ui("Demandes de paiement en attente")}
                </span>
                <Clock
                  className={`w-4 h-4 shrink-0 ${
                    indicateurs.nombre_paiements_attente > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-400'
                  }`}
                />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={`text-2xl font-display font-bold tabular-nums ${
                    indicateurs.nombre_paiements_attente > 0
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {indicateurs.nombre_paiements_attente}
                </span>
                {indicateurs.nombre_paiements_attente > 0 && (
                  <span className="text-xs font-mono font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                    ·{' '}
                    {formater_montant(
                      indicateurs.revenu_attente_pivot_htg,
                      devise_active,
                      etablissement_actif.taux_change_usd,
                      locale
                    )}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {indicateurs.nombre_paiements_attente > 0
                  ? t_ui("Cliquer pour filtrer et valider")
                  : t_ui("Aucun paiement en attente")}
              </div>
            </button>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("Établissements actifs")}
                </span>
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-2xl font-display font-bold mt-1.5 tabular-nums text-slate-900 dark:text-slate-100">
                {indicateurs.etablissements_actifs}{' '}
                <span className="text-sm font-normal text-slate-400">/ {etablissements.length}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Déployés dans")} {indicateurs.nombre_pays} {t_ui("pays")}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("Apprenants hébergés")}
                </span>
                <Users className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-2xl font-display font-bold mt-1.5 tabular-nums text-slate-900 dark:text-slate-100">
                {indicateurs.total_apprenants.toLocaleString(locale)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("{p0} documents QR émis", { p0: indicateurs.total_documents })}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("Essais en cours")}
                </span>
                <Sparkles className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-2xl font-display font-bold mt-1.5 tabular-nums text-slate-900 dark:text-slate-100">
                {indicateurs.nombre_essais}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Abonnements d’essai actifs")}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("Abonnements payés")}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="text-2xl font-display font-bold mt-1.5 tabular-nums text-slate-900 dark:text-slate-100">
                {indicateurs.abonnements_payes}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("{p0} sur forfait Gratuit", { p0: indicateurs.abonnements_gratuits })}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("MRR Plateforme (estimé)")}
                </span>
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="text-xl font-display font-bold mt-1.5 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formater_montant(
                  indicateurs.revenu_mensuel_pivot_htg,
                  devise_active,
                  etablissement_actif.taux_change_usd,
                  locale
                )}{' '}
                <span className="text-xs font-sans font-medium">{t_ui("/mois")}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Devise affichée : {p0}", { p0: devise_active })}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {est_mode_backend_actif()
                    ? t_ui("Revenu SaaS encaissé")
                    : t_ui("Volume encaissé consolidé")}
                </span>
                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-xl font-display font-bold mt-1.5 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formater_montant(
                  indicateurs.total_encaisse_pivot,
                  devise_active,
                  etablissement_actif.taux_change_usd,
                  locale
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Devise affichée : {p0}", { p0: devise_active })}
              </div>
            </Carte>

            <Carte rembourrage="petit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t_ui("Utilisateurs actifs globaux")}
                </span>
                <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              </div>
              <div className="text-2xl font-display font-bold mt-1.5 tabular-nums text-slate-900 dark:text-slate-100">
                {indicateurs.utilisateurs_actifs}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {utilisateurs_globaux.length}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("{p0} avec 2FA actif", { p0: indicateurs.utilisateurs_2fa })}
              </div>
            </Carte>
          </div>

          {/* Section « Déployer un établissement » placée directement sous les KPI */}
          <Carte
            rembourrage="petit"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/80"
          >
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                  {t_ui("Déployer un établissement")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t_ui("Provisionnement instantané d’un espace isolé (scolaire, université LMD ou centre technique) avec domaine, devise et compte directeur.")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {indicateurs.nombre_paiements_attente > 0 && (
                <Bouton
                  variante="secondaire"
                  taille="sm"
                  onClick={() => definir_section_plateforme_active('paiements')}
                >
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {t_ui("Traiter les paiements ({p0})", {
                      p0: indicateurs.nombre_paiements_attente,
                    })}
                  </span>
                </Bouton>
              )}
              <Bouton
                variante="principal"
                taille="sm"
                onClick={() => definir_modale_nouvel_etablissement_ouverte(true)}
              >
                <Plus className="w-4 h-4" />
                <span>{t_ui("Déployer un établissement")}</span>
              </Bouton>
            </div>
          </Carte>

          <PanneauAnalytiquePlateforme
            etablissements={etablissements_reseau}
            metriques={metriques_plateforme}
            stats_funnel={stats_funnel}
            sur_etablissement_relance={() => void charger_donnees_gouvernance()}
          />
        </>
      ) : section_plateforme_active === 'paiements' ? (
        <div className="space-y-4">
          {/* Panneau d'action rapide pour les demandes de paiement en attente */}
          {demandes_paiement_attente.length > 0 && (
            <Carte className="border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-amber-200/80 dark:border-amber-900/50">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Demandes de paiement SaaS à valider ({p0})", {
                      p0: demandes_paiement_attente.length,
                    })}
                  </h3>
                </div>
                <span className="text-xs text-amber-800 dark:text-amber-200 font-medium">
                  {t_ui("Vérifiez la référence transmise puis activez l’abonnement.")}
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {demandes_paiement_attente.map((etab) => {
                  const def_forfait = obtenir_definition_forfait(
                    etab.offre_saas,
                    langue,
                    configuration_plateforme.tarifs_forfaits_usd,
                    devise_active,
                    etablissement_actif.taux_change_usd
                  );
                  return (
                    <div
                      key={etab.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {etab.nom}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {etab.code}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                          {etab.moyen_paiement_saas && (
                            <LogoMoyenPaiement
                              moyen={obtenir_moyen_paiement_saas(etab.moyen_paiement_saas)}
                              taille="sm"
                            />
                          )}
                          <span>
                            {t_ui(etab.offre_saas)} ·{' '}
                            <span className="font-mono font-semibold">{def_forfait.libelle_prix}/mois</span>
                            {etab.moyen_paiement_saas && (
                              <> · {obtenir_moyen_paiement_saas(etab.moyen_paiement_saas).nom}</>
                            )}
                            {typeof etab.montant_paiement_saas === 'number' && etab.devise_paiement_saas && (
                              <>
                                {' '}
                                (<span className="font-mono font-semibold tabular-nums">
                                  {etab.montant_paiement_saas.toLocaleString(locale, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}{' '}
                                  {etab.devise_paiement_saas}
                                </span>)
                              </>
                            )}
                            {etab.reference_paiement_saas && (
                              <>
                                {' '}
                                · {t_ui("Réf.")}{' '}
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {etab.reference_paiement_saas}
                                </span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Bouton
                          variante="principal"
                          taille="sm"
                          onClick={() => valider_paiement_etablissement(etab)}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t_ui("Valider le paiement")}</span>
                        </Bouton>
                        <Bouton
                          variante="secondaire"
                          taille="sm"
                          onClick={() =>
                            mettre_a_jour_etablissement(etab.id, {
                              statut_abonnement_saas: 'ESSAI_14J',
                            })
                          }
                        >
                          <span>{t_ui("Essai 14j")}</span>
                        </Bouton>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Carte>
          )}

          <PanneauGouvernancePlateforme
            mode="paiements"
            etablissements={etablissements_reseau}
            utilisateurs_globaux={utilisateurs_globaux}
            paiements_saas={paiements_saas}
            factures_saas={factures_saas}
            codes_promo={codes_promo}
            organisations={organisations}
            types_config={types_config}
            tutelles_config={tutelles_config}
            modeles_config={modeles_config}
            tickets={tickets_support}
            annonces={annonces_plateforme}
            audit_logs={audit_plateforme}
            sauvegardes={sauvegardes_plateforme}
            sessions_plateforme={sessions_plateforme}
            tentatives_connexion={tentatives_connexion}
            sante={sante_plateforme}
            sur_rafraichir_tout={async () => {
              await actualiser_donnees(true);
            }}
          />
        </div>
      ) : section_plateforme_active === 'etablissements' ? (
        <div className="space-y-4">
          {demandes_paiement_attente.length > 0 && (
            <Carte
              rembourrage="petit"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20"
            >
              <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-100">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {t_ui("{p0} établissement(s) ont un paiement SaaS en attente de validation.", {
                    p0: demandes_paiement_attente.length,
                  })}
                </span>
              </div>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => definir_section_plateforme_active('paiements')}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{t_ui("Ouvrir Validation paiements")}</span>
              </Bouton>
            </Carte>
          )}
            {/* Tableau consolidé des établissements dans le monde */}
            <Carte rembourrage="aucun">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <h3 className="text-sm font-display font-bold">
                      {t_ui("Réseau mondial des établissements ({p0})", {
                        p0: etablissements_filtres.length,
                      })}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[210px] flex-1 sm:flex-none">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={recherche_reseau}
                        onChange={(e) => {
                          definir_recherche_reseau(e.target.value);
                          definir_page_reseau(1);
                        }}
                        placeholder={t_ui("Rechercher établissement, ville, référence...")}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <select
                      value={filtre_pays_reseau}
                      onChange={(e) => {
                        definir_filtre_pays_reseau(e.target.value);
                        definir_page_reseau(1);
                      }}
                      aria-label={t_ui("Filtrer par pays")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="TOUS">{t_ui("Tous pays")}</option>
                      {pays_disponibles_reseau.map((cp) => (
                        <option key={cp} value={cp}>
                          {cp}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filtre_type_reseau}
                      onChange={(e) => {
                        definir_filtre_type_reseau(e.target.value);
                        definir_page_reseau(1);
                      }}
                      aria-label={t_ui("Filtrer par type")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="TOUS">{t_ui("Tous types")}</option>
                      <option value="SCOLAIRE">SCOLAIRE</option>
                      <option value="PRO">PRO</option>
                      <option value="UNIVERSITE">UNIVERSITE</option>
                    </select>
                    <select
                      value={filtre_paiement_saas}
                      onChange={(e) => {
                        definir_filtre_paiement_saas(e.target.value as typeof filtre_paiement_saas);
                        definir_page_reseau(1);
                      }}
                      aria-label={t_ui("Filtrer par paiement SaaS")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="TOUS">{t_ui("Tous paiements SaaS")}</option>
                      <option value="EN_ATTENTE_PAIEMENT">{t_ui("Paiement en attente")}</option>
                      <option value="ESSAI_14J">{t_ui("Essai 14j")}</option>
                      <option value="PAYE">{t_ui("Payé")}</option>
                      <option value="GRATUIT">{t_ui("Gratuit")}</option>
                    </select>
                    <select
                      value={filtre_offre_saas}
                      onChange={(e) => {
                        definir_filtre_offre_saas(e.target.value as typeof filtre_offre_saas);
                        definir_page_reseau(1);
                      }}
                      aria-label={t_ui("Filtrer par forfait SaaS")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="TOUS">{t_ui("Tous forfaits")}</option>
                      <option value="Gratuit">{t_ui("Gratuit")}</option>
                      <option value="Essentiel">{t_ui("Essentiel")}</option>
                      <option value="Croissance">{t_ui("Croissance")}</option>
                      <option value="Institutionnel">{t_ui("Institutionnel")}</option>
                    </select>
                    <select
                      value={filtre_statut_etab}
                      onChange={(e) => {
                        definir_filtre_statut_etab(e.target.value as typeof filtre_statut_etab);
                        definir_page_reseau(1);
                      }}
                      aria-label={t_ui("Filtrer par statut")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="TOUS">{t_ui("Tous statuts")}</option>
                      <option value="ACTIF">{t_ui("Actif")}</option>
                      <option value="SUSPENDU">{t_ui("Suspendu")}</option>
                    </select>
                    <select
                      value={tri_reseau}
                      onChange={(e) => definir_tri_reseau(e.target.value as typeof tri_reseau)}
                      aria-label={t_ui("Trier par")}
                      className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="nom">{t_ui("Tri : Nom")}</option>
                      <option value="apprenants">{t_ui("Tri : Effectif")}</option>
                      <option value="statut">{t_ui("Tri : Statut")}</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inclure_supprimes}
                        onChange={(e) => {
                          definir_inclure_supprimes(e.target.checked);
                          definir_page_reseau(1);
                        }}
                        className="rounded border-slate-300"
                      />
                      <span>{t_ui("Corbeille")}</span>
                    </label>
                    {est_mode_backend_actif() && (
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        onClick={() => void telecharger_export_reseau_csv_api()}
                        title={t_ui("Exporter les métadonnées réseau (CSV sans PII)")}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>CSV</span>
                      </Bouton>
                    )}
                    {(recherche_reseau ||
                      filtre_paiement_saas !== 'TOUS' ||
                      filtre_offre_saas !== 'TOUS' ||
                      filtre_statut_etab !== 'TOUS' ||
                      filtre_pays_reseau !== 'TOUS' ||
                      filtre_type_reseau !== 'TOUS') && (
                      <Bouton
                        variante="fantome"
                        taille="sm"
                        onClick={() => {
                          definir_recherche_reseau('');
                          definir_filtre_paiement_saas('TOUS');
                          definir_filtre_offre_saas('TOUS');
                          definir_filtre_statut_etab('TOUS');
                          definir_filtre_pays_reseau('TOUS');
                          definir_filtre_type_reseau('TOUS');
                          definir_page_reseau(1);
                        }}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t_ui("Réinitialiser")}</span>
                      </Bouton>
                    )}
                  </div>
                </div>

                {/* Actions groupées sur la sélection */}
                {ids_selectionnes.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-xs">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                      {t_ui("{p0} établissement(s) sélectionné(s)", {
                        p0: ids_selectionnes.length,
                      })}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={motif_action_lot}
                        onChange={(e) => definir_motif_action_lot(e.target.value)}
                        placeholder={t_ui("Motif action groupée (min. 3 car.)...")}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        disabled={motif_action_lot.trim().length < 3}
                        onClick={async () => {
                          const motif = motif_action_lot.trim();
                          if (est_mode_backend_actif()) {
                            await actions_lot_etablissements_api(ids_selectionnes, 'SUSPENDRE', motif);
                            await actualiser_donnees(true);
                          } else {
                            ids_selectionnes.forEach((id) => basculer_statut_etablissement(id, motif));
                          }
                          definir_ids_selectionnes([]);
                          definir_motif_action_lot('');
                        }}
                      >
                        <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                        <span>{t_ui("Suspendre")}</span>
                      </Bouton>
                      <Bouton
                        type="button"
                        variante="principal"
                        taille="sm"
                        disabled={motif_action_lot.trim().length < 3}
                        onClick={async () => {
                          const motif = motif_action_lot.trim();
                          if (est_mode_backend_actif()) {
                            await actions_lot_etablissements_api(ids_selectionnes, 'ACTIVER', motif);
                            await actualiser_donnees(true);
                          } else {
                            ids_selectionnes.forEach((id) => basculer_statut_etablissement(id, motif));
                          }
                          definir_ids_selectionnes([]);
                          definir_motif_action_lot('');
                        }}
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>{t_ui("Activer")}</span>
                      </Bouton>
                      <button
                        type="button"
                        onClick={() => definir_ids_selectionnes([])}
                        className="text-slate-500 hover:underline px-1 cursor-pointer"
                      >
                        {t_ui("Annuler")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Cartes mobiles (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {etablissements_pagines.map((etab) => {
                  const effectif = est_mode_backend_actif()
                    ? (etab.nombre_apprenants_total ?? 0)
                    : tous_les_apprenants.filter((a) => a.id_etablissement === etab.id).length;
                  const def_forfait = obtenir_definition_forfait(
                    etab.offre_saas,
                    langue,
                    configuration_plateforme.tarifs_forfaits_usd
                  );
                  const quota = etab.quota_apprenants_personnalise ?? def_forfait.quota_apprenants;
                  const statut_abo = resoudre_statut_abonnement_saas(etab);
                  return (
                    <div key={etab.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <LogoEtablissement
                            type={etab.type}
                            code={etab.code}
                            url_logo={etab.url_logo}
                            nom={etab.nom}
                            taille="petit"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{etab.nom}</div>
                            <div className="text-[11px] text-slate-500">
                              {etab.code} · {etab.nom_pays} · {effectif}/{quota ?? '∞'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
                            etab.est_supprime
                              ? 'bg-slate-200 text-slate-700 border-slate-300'
                              : etab.statut === 'SUSPENDU'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {etab.est_supprime
                            ? t_ui("Corbeille")
                            : etab.statut === 'SUSPENDU'
                              ? t_ui("Suspendu")
                              : t_ui("Actif")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          {t_ui(etab.offre_saas)} ·{' '}
                          {formater_statut_abonnement_saas(statut_abo, langue).libelle}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Bouton
                            variante="secondaire"
                            taille="sm"
                            onClick={() => definir_etab_supervision(etab)}
                          >
                            <span>{t_ui("Ouvrir")}</span>
                          </Bouton>
                          <Bouton
                            variante="principal"
                            taille="sm"
                            onClick={() => definir_etab_gestion(etab)}
                          >
                            <Settings className="w-3.5 h-3.5" />
                            <span>{t_ui("Gérer")}</span>
                          </Bouton>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tableau Desktop (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-slate-500">
                      <th className="px-3 py-2.5 text-left w-8">
                        <input
                          type="checkbox"
                          checked={
                            etablissements_pagines.length > 0 &&
                            etablissements_pagines.every((e) => ids_selectionnes.includes(e.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              definir_ids_selectionnes(etablissements_pagines.map((x) => x.id));
                            } else {
                              definir_ids_selectionnes([]);
                            }
                          }}
                          aria-label={t_ui("Tout sélectionner")}
                          className="rounded border-slate-300"
                        />
                      </th>
                      <th className="px-3 py-2.5 text-left font-semibold">{t_ui("Établissement")}</th>
                      <th className="px-3 py-2.5 text-left font-semibold">{t_ui("Propriétaire")}</th>
                      <th className="px-3 py-2.5 text-left font-semibold">{t_ui("Pays & Fuseau")}</th>
                      <th className="px-3 py-2.5 text-right font-semibold">{t_ui("Apprenants / Quota")}</th>
                      <th className="px-3 py-2.5 text-left font-semibold">{t_ui("Statut")}</th>
                      <th className="px-3 py-2.5 text-left font-semibold">{t_ui("Forfait & Paiement")}</th>
                      <th className="px-3 py-2.5 text-right font-semibold">{t_ui("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {etablissements_pagines.map((etab) => {
                      const effectif = est_mode_backend_actif()
                        ? (etab.nombre_apprenants_total ?? 0)
                        : tous_les_apprenants.filter(
                            (apprenant) => apprenant.id_etablissement === etab.id
                          ).length;
                      const def_forfait = obtenir_definition_forfait(
                        etab.offre_saas,
                        langue,
                        configuration_plateforme.tarifs_forfaits_usd
                      );
                      const quota = etab.quota_apprenants_personnalise ?? def_forfait.quota_apprenants;
                      const taux_quota =
                        quota && quota > 0
                          ? Math.min(100, Math.round((effectif / quota) * 100))
                          : 0;
                      const statut_abo = resoudre_statut_abonnement_saas(etab);
                      const proprietaire = proprietaires_par_etablissement.get(etab.id) ?? {
                        nom_complet: (etab.proprietaire_nom || etab.nom_direction || '').trim(),
                        courriel: (etab.proprietaire_courriel || etab.courriel || '').trim(),
                      };

                      return (
                        <tr key={etab.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="px-3 py-3">
                            <input
                              type="checkbox"
                              checked={ids_selectionnes.includes(etab.id)}
                              onChange={(e) =>
                                definir_ids_selectionnes((prev) =>
                                  e.target.checked
                                    ? [...prev, etab.id]
                                    : prev.filter((x) => x !== etab.id)
                                )
                              }
                              aria-label={etab.nom}
                              className="rounded border-slate-300"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <LogoEtablissement
                                type={etab.type}
                                code={etab.code}
                                url_logo={etab.url_logo}
                                nom={etab.nom}
                                taille="petit"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-slate-100">
                                  {etab.nom}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <BadgeTypeEtablissement type={etab.type} compact />
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {etab.code}
                                  </span>
                                  {etab.organisation_nom && (
                                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400">
                                      · {etab.organisation_nom}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {proprietaire.nom_complet || t_ui("Propriétaire non renseigné")}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {proprietaire.courriel || t_ui("Courriel non renseigné")}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {etab.nom_pays} ({etab.code_pays}) · {etab.ville}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {etab.fuseau_horaire} · {etab.devise_defaut}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {effectif}
                              <span className="text-slate-400 font-normal">
                                {' '}
                                / {quota !== null ? quota : '∞'}
                              </span>
                            </div>
                            {quota !== null && (
                              <div className="w-20 ml-auto h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-1">
                                <div
                                  className={`h-full rounded-full ${
                                    effectif > quota
                                      ? 'bg-red-500'
                                      : taux_quota >= 85
                                        ? 'bg-amber-500'
                                        : 'bg-indigo-500'
                                  }`}
                                  style={{ width: `${taux_quota}%` }}
                                />
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                etab.est_supprime
                                  ? 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                                  : etab.statut === 'SUSPENDU'
                                    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {etab.est_supprime
                                ? t_ui("Corbeille")
                                : etab.statut === 'SUSPENDU'
                                  ? t_ui("Suspendu")
                                  : t_ui("Actif")}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200">
                                  {t_ui(etab.offre_saas)}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                    statut_abo === 'EN_ATTENTE_PAIEMENT'
                                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 font-semibold'
                                      : statut_abo === 'PAYE'
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                  }`}
                                >
                                  {formater_statut_abonnement_saas(statut_abo, langue).libelle}
                                </span>
                              </div>
                              {etab.reference_paiement_saas && (
                                <div className="flex items-center gap-1 text-[10px] font-mono text-slate-500">
                                  {etab.moyen_paiement_saas && (
                                    <LogoMoyenPaiement
                                      moyen={obtenir_moyen_paiement_saas(etab.moyen_paiement_saas)}
                                      taille="sm"
                                    />
                                  )}
                                  <span>
                                    {t_ui("Réf.")} {etab.reference_paiement_saas}
                                  </span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Bouton
                                variante="secondaire"
                                taille="sm"
                                title={t_ui("Superviser et demander un accès support lecture seule")}
                                onClick={() => definir_etab_supervision(etab)}
                              >
                                <span>{t_ui("Ouvrir")}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Bouton>
                              <Bouton
                                variante="principal"
                                taille="sm"
                                title={t_ui("Gérer forfait, paiements SaaS, modules & sécurité")}
                                onClick={() => definir_etab_gestion(etab)}
                              >
                                <Settings className="w-3.5 h-3.5" />
                                <span>{t_ui("Gérer")}</span>
                              </Bouton>
                              {etab.est_supprime ? (
                                <Bouton
                                  variante="fantome"
                                  taille="sm"
                                  title={t_ui("Restaurer l'établissement")}
                                  onClick={async () => {
                                    const ok = await restaurer_etablissement(
                                      etab.id,
                                      'Restauration rapide console'
                                    );
                                    if (ok) {
                                      synchroniser_etablissement_local({
                                        ...etab,
                                        est_supprime: false,
                                        statut: 'ACTIF',
                                        supprime_le: null,
                                        motif_statut: undefined,
                                        purge_prevue_le: null,
                                      });
                                      void actualiser_donnees(true);
                                    }
                                  }}
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                </Bouton>
                              ) : (
                                <>
                                  <Bouton
                                    variante="fantome"
                                    taille="sm"
                                    title={
                                      etab.statut === 'SUSPENDU'
                                        ? t_ui("Réactiver {p0}", { p0: etab.nom_court })
                                        : t_ui("Suspendre {p0}", { p0: etab.nom_court })
                                    }
                                    onClick={() => {
                                      definir_motif_suspension_cible('');
                                      definir_cible_suspension(etab);
                                    }}
                                  >
                                    {etab.statut === 'SUSPENDU' ? (
                                      <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                    )}
                                  </Bouton>
                                  <Bouton
                                    variante="fantome"
                                    taille="sm"
                                    disabled={etablissements_reseau.filter((x) => !x.est_supprime).length <= 1}
                                    title={t_ui("Archiver {p0} en corbeille", { p0: etab.nom_court })}
                                    onClick={() => {
                                      definir_motif_suppression_cible('');
                                      definir_confirmation_nom_suppression('');
                                      definir_cible_suppression(etab);
                                    }}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                  </Bouton>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {etablissements_pagines.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                          {t_ui("Aucun établissement ne correspond aux critères sélectionnés.")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {total_pages_reseau > 1 && (
                <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {t_ui("Page {p0} / {p1}", {
                      p0: page_reseau_courante,
                      p1: total_pages_reseau,
                    })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Bouton
                      variante="secondaire"
                      taille="sm"
                      disabled={page_reseau_courante <= 1}
                      onClick={() => definir_page_reseau((p) => Math.max(1, p - 1))}
                    >
                      {t_ui("Précédent")}
                    </Bouton>
                    <Bouton
                      variante="secondaire"
                      taille="sm"
                      disabled={page_reseau_courante >= total_pages_reseau}
                      onClick={() =>
                        definir_page_reseau((p) => Math.min(total_pages_reseau, p + 1))
                      }
                    >
                      {t_ui("Suivant")}
                    </Bouton>
                  </div>
                </div>
              )}
            </Carte>

          {/* Portail universel de vérification QR multi-établissements */}
          <Carte className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-display font-bold">
                {t_ui("Vérificateur mondial d’authenticité des diplômes & relevés")}
              </h3>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <div className="relative flex-1 w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recherche_verification}
                  onChange={(e) => definir_recherche_verification(e.target.value)}
                  placeholder={t_ui("Saisissez un code QR (ex. SN-ISPD-31F8C2, FR-LHI-66B9A1, HT-IUT-72E0B5)...")}
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {document_correspondant ? (
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    {t_ui("Document authentique certifié ·")} {document_correspondant.type_document} (
                    {document_correspondant.numero_document})
                  </div>
                  <div className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                    {t_ui("Émis par")}{' '}
                    {
                      etablissements.find(
                        (etab) => etab.id === document_correspondant.id_etablissement
                      )?.nom
                    }{' '}
                    (
                    {(() => {
                      const etab_doc = etablissements.find(
                        (etab) => etab.id === document_correspondant.id_etablissement
                      );
                      return etab_doc ? obtenir_nom_pays_localise(etab_doc.code_pays) : '';
                    })()}
                    {t_ui(") le")} {formater_date_fr(document_correspondant.emis_le)} {t_ui("· Signataire :")}{' '}
                    {document_correspondant.emis_par}
                  </div>
                </div>
              </div>
            ) : (
              verification_serveur_plateforme && (
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-xs flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                      {t_ui("Document authentique certifié ·")}{' '}
                      {verification_serveur_plateforme.type_document} (
                      {verification_serveur_plateforme.numero_document})
                    </div>
                    <div className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {t_ui("Émis par")} {verification_serveur_plateforme.etablissement}{' '}
                      {t_ui("le")} {formater_date_fr(verification_serveur_plateforme.emis_le)} ·{' '}
                      {verification_serveur_plateforme.autorite_tutelle}
                    </div>
                  </div>
                </div>
              )
            )}
          </Carte>
        </div>
      ) : section_plateforme_active === 'forfaits' ? (
        /* Section Forfaits & tarifs */
        <div className="space-y-6">
        <form onSubmit={enregistrer_tarifs_forfaits} className="space-y-5">
          <Carte className="space-y-5">
            {/* Barre d'en-tête structurée */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Forfaits SaaS & quotas")}
                  </h3>
                  {forfaits_modifies && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {t_ui("Modifications non enregistrées")}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t_ui("Les prix sont saisis en {p0} et convertis automatiquement en USD (1 USD = {p1} HTG). Activez l’option « Illimité » pour lever le plafond d’apprenants.", {
                    p0: devise_active,
                    p1: etablissement_actif.taux_change_usd,
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  onClick={() => definir_tarifs_ebauche(TARIFS_FORFAITS_SAAS_PAR_DEFAUT)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t_ui("Rétablir par défaut")}</span>
                </Bouton>
                <Bouton
                  type="submit"
                  variante="principal"
                  taille="sm"
                  disabled={enregistrement_forfaits}
                >
                  <Save className="w-4 h-4" />
                  <span>{t_ui("Enregistrer les forfaits")}</span>
                </Bouton>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3">
              <div className="min-w-[220px]">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {t_ui("Durée de l'essai gratuit (jours)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={duree_essai_jours}
                  onChange={(e) =>
                    definir_duree_essai_jours(
                      Math.min(90, Math.max(1, Math.floor(Number(e.target.value) || 1)))
                    )
                  }
                  className="w-28 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pb-2">
                {t_ui("Cette durée limite l'accès gratuit des nouveaux établissements et fixe leur date d'expiration.")}
              </p>
            </div>

            {/* Grille des 4 formules SaaS */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
              {catalogue_forfaits.map((forfait) => {
                const tarif = tarifs_ebauche[forfait.nom];
                const etabs_offre = etablissements_reseau.filter(
                  (e) => !e.est_supprime && e.offre_saas === forfait.nom
                );
                const apprenants_offre = est_mode_backend_actif()
                  ? etabs_offre.reduce((s, e) => s + (e.nombre_apprenants_total ?? 0), 0)
                  : tous_les_apprenants.filter((a) =>
                      etabs_offre.some((e) => e.id === a.id_etablissement)
                    ).length;
                const etabs_depassement =
                  tarif.quota_apprenants !== null
                    ? etabs_offre.filter((e) => {
                        const eff = est_mode_backend_actif()
                          ? (e.nombre_apprenants_total ?? 0)
                          : tous_les_apprenants.filter((a) => a.id_etablissement === e.id).length;
                        return eff > (tarif.quota_apprenants ?? 0);
                      }).length
                    : 0;
                const est_illimite = tarif.quota_apprenants === null;
                const prix_devise = convertir_prix_forfait_usd_vers_devise(
                  tarif.prix_mensuel_usd,
                  devise_active,
                  etablissement_actif.taux_change_usd
                );
                const prix_annuel_usd = tarif.prix_mensuel_usd * 12;

                return (
                  <div
                    key={forfait.nom}
                    className={`rounded-xl border flex flex-col justify-between overflow-hidden transition-colors ${
                      forfait.recommande
                        ? 'border-indigo-300 bg-indigo-50/20 dark:border-indigo-700/80 dark:bg-indigo-950/20'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="p-4 space-y-4">
                      {/* En-tête de la formule */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                            {t_ui(forfait.nom)}
                          </h4>
                          {forfait.recommande && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-600 text-white">
                              {t_ui("Recommandé")}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 min-h-8">
                          {forfait.description}
                        </p>
                      </div>

                      {/* Adoption en direct */}
                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-[11px]">
                        <div>
                          <div className="text-slate-400">{t_ui("Établissements")}</div>
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {etabs_offre.length}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">{t_ui("Apprenants")}</div>
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {apprenants_offre.toLocaleString(locale)}
                          </div>
                        </div>
                      </div>

                      {/* Bloc Tarification */}
                      <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-950/40">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t_ui("Tarif mensuel ({p0})", { p0: devise_active })}
                          </label>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            ${tarif.prix_mensuel_usd.toFixed(0)} USD
                          </span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={prix_devise}
                          onChange={(e) =>
                            modifier_tarif_forfait(forfait.nom, {
                              prix_mensuel_usd:
                                e.currentTarget.value === ''
                                  ? 0
                                  : Math.max(
                                      0,
                                      convertir_prix_forfait_devise_vers_usd(
                                        Number(e.currentTarget.value),
                                        devise_active,
                                        etablissement_actif.taux_change_usd
                                      )
                                    ),
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono font-semibold tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {tarif.prix_mensuel_usd === 0
                            ? t_ui("Gratuit sans engagement")
                            : t_ui("Soit ${p0} USD / an par établissement", {
                                p0: Math.round(prix_annuel_usd).toLocaleString(locale),
                              })}
                        </div>
                      </div>

                      {/* Bloc Quota d'apprenants */}
                      <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-950/40">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {t_ui("Quota d’apprenants")}
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={est_illimite}
                              onChange={(e) =>
                                modifier_tarif_forfait(forfait.nom, {
                                  quota_apprenants: e.target.checked
                                    ? null
                                    : TARIFS_FORFAITS_SAAS_PAR_DEFAUT[forfait.nom]
                                        .quota_apprenants ?? 1000,
                                })
                              }
                              className="rounded border-slate-300"
                            />
                            <InfinityIcon className="w-3.5 h-3.5" />
                            <span>{t_ui("Illimité")}</span>
                          </label>
                        </div>

                        {est_illimite ? (
                          <div className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 flex items-center gap-2">
                            <InfinityIcon className="w-4 h-4 text-indigo-500 shrink-0" />
                            <span>{t_ui("Apprenants illimités")}</span>
                          </div>
                        ) : (
                          <input
                            type="number"
                            min="1"
                            step="1"
                            required
                            value={tarif.quota_apprenants ?? ''}
                            onChange={(e) =>
                              modifier_tarif_forfait(forfait.nom, {
                                quota_apprenants:
                                  e.currentTarget.value === ''
                                    ? 1
                                    : Math.max(1, Math.round(Number(e.currentTarget.value))),
                              })
                            }
                            className="w-full px-3 py-2 text-sm font-mono font-semibold tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        )}

                        {etabs_depassement > 0 && (
                          <div className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>
                              {t_ui("{p0} établissement(s) dépassent ce quota actuellement.", {
                                p0: etabs_depassement,
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Capacités incluses */}
                    <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {t_ui("Capacités incluses")}
                      </div>
                      <ul className="space-y-1">
                        {forfait.inclus.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-snug"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          </Carte>
        </form>
        </div>
      ) : section_plateforme_active === 'coupons' ? (
        <PanneauGouvernancePlateforme
          mode="coupons"
          etablissements={etablissements_reseau}
          utilisateurs_globaux={utilisateurs_globaux}
          paiements_saas={paiements_saas}
          factures_saas={factures_saas}
          codes_promo={codes_promo}
          organisations={organisations}
          types_config={types_config}
          tutelles_config={tutelles_config}
          modeles_config={modeles_config}
          tickets={tickets_support}
          annonces={annonces_plateforme}
          audit_logs={audit_plateforme}
          sauvegardes={sauvegardes_plateforme}
          sessions_plateforme={sessions_plateforme}
          tentatives_connexion={tentatives_connexion}
          sante={sante_plateforme}
          sur_rafraichir_tout={async () => {
            await actualiser_donnees(true);
          }}
        />
      ) : section_plateforme_active === 'tickets' ? (
        <PanneauGouvernancePlateforme
          mode="tickets"
          etablissements={etablissements_reseau}
          utilisateurs_globaux={utilisateurs_globaux}
          paiements_saas={paiements_saas}
          factures_saas={factures_saas}
          codes_promo={codes_promo}
          organisations={organisations}
          types_config={types_config}
          tutelles_config={tutelles_config}
          modeles_config={modeles_config}
          tickets={tickets_support}
          erreur_tickets={erreur_tickets_support}
          chargement_tickets={chargement_tickets_support}
          annonces={annonces_plateforme}
          audit_logs={audit_plateforme}
          sauvegardes={sauvegardes_plateforme}
          sessions_plateforme={sessions_plateforme}
          tentatives_connexion={tentatives_connexion}
          sante={sante_plateforme}
          sur_rafraichir_tout={charger_donnees_gouvernance}
        />
      ) : section_plateforme_active === 'annonces' ? (
        <PanneauGouvernancePlateforme
          mode="annonces"
          etablissements={etablissements_reseau}
          utilisateurs_globaux={utilisateurs_globaux}
          paiements_saas={paiements_saas}
          factures_saas={factures_saas}
          codes_promo={codes_promo}
          organisations={organisations}
          types_config={types_config}
          tutelles_config={tutelles_config}
          modeles_config={modeles_config}
          tickets={tickets_support}
          annonces={annonces_plateforme}
          audit_logs={audit_plateforme}
          sauvegardes={sauvegardes_plateforme}
          sessions_plateforme={sessions_plateforme}
          tentatives_connexion={tentatives_connexion}
          sante={sante_plateforme}
          sur_rafraichir_tout={charger_donnees_gouvernance}
        />
      ) : section_plateforme_active === 'dons' ? (
        <PanneauDonsPlateforme />
      ) : section_plateforme_active === 'audit' ? (
        <PanneauGouvernancePlateforme
          mode="audit"
          etablissements={etablissements_reseau}
          utilisateurs_globaux={utilisateurs_globaux}
          paiements_saas={paiements_saas}
          factures_saas={factures_saas}
          codes_promo={codes_promo}
          organisations={organisations}
          types_config={types_config}
          tutelles_config={tutelles_config}
          modeles_config={modeles_config}
          tickets={tickets_support}
          annonces={annonces_plateforme}
          audit_logs={audit_plateforme}
          sauvegardes={sauvegardes_plateforme}
          sessions_plateforme={sessions_plateforme}
          tentatives_connexion={tentatives_connexion}
          sante={sante_plateforme}
          sur_rafraichir_tout={charger_donnees_gouvernance}
        />
      ) : section_plateforme_active === 'sante' ? (
        <PanneauGouvernancePlateforme
          mode="sante"
          etablissements={etablissements_reseau}
          utilisateurs_globaux={utilisateurs_globaux}
          paiements_saas={paiements_saas}
          factures_saas={factures_saas}
          codes_promo={codes_promo}
          organisations={organisations}
          types_config={types_config}
          tutelles_config={tutelles_config}
          modeles_config={modeles_config}
          tickets={tickets_support}
          annonces={annonces_plateforme}
          audit_logs={audit_plateforme}
          sauvegardes={sauvegardes_plateforme}
          sessions_plateforme={sessions_plateforme}
          tentatives_connexion={tentatives_connexion}
          sante={sante_plateforme}
          sur_rafraichir_tout={charger_donnees_gouvernance}
        />
      ) : section_plateforme_active === 'utilisateurs' ? (
        /* Section Utilisateurs globaux avec icônes d'action directes */
        <div className="space-y-4">
          <Carte className="space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                  {t_ui("Utilisateurs globaux ({p0})", { p0: utilisateurs_globaux.length })}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {t_ui("{p0} actifs · {p1} avec 2FA · {p2} verrouillé(s)", {
                    p0: indicateurs.utilisateurs_actifs,
                    p1: indicateurs.utilisateurs_2fa,
                    p2: indicateurs.utilisateurs_verrouilles,
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[240px] flex-1 sm:flex-none">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={recherche_utilisateurs}
                    onChange={(e) => definir_recherche_utilisateurs(e.target.value)}
                    placeholder={t_ui("Rechercher par nom, courriel, téléphone ou école...")}
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={filtre_securite_utilisateur}
                    onChange={(e) =>
                      definir_filtre_securite_utilisateur(
                        e.target.value as FiltreSecuriteUtilisateur
                      )
                    }
                    aria-label={t_ui("Filtrer les utilisateurs")}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="TOUS">{t_ui("Tous les comptes")}</option>
                    <option value="ACTIFS">{t_ui("Comptes actifs")}</option>
                    <option value="SUSPENDUS">{t_ui("Comptes suspendus")}</option>
                    <option value="SUPER_ADMIN">{t_ui("Super-admins plateforme")}</option>
                    <option value="2FA">{t_ui("Double facteur (2FA) actif")}</option>
                    <option value="VERROUILLES">{t_ui("Comptes verrouillés")}</option>
                  </select>
                </div>
              </div>
            </div>
          </Carte>

          <Carte rembourrage="aucun">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-slate-500">
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Utilisateur")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Contact")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Établissements & rôles")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Sécurité & Statut")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Créé le")}</th>
                    <th className="px-4 py-2.5 text-right font-semibold">{t_ui("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {utilisateurs_filtres.map((utilisateur) => {
                    const verrouille = est_compte_verrouille(utilisateur);
                    const est_soi_meme = utilisateur.id === utilisateur_actif.id;
                    const premier_etab_id = utilisateur.affiliations[0]?.id_etablissement;
                    const premier_etab = premier_etab_id
                      ? etablissements.find((e) => e.id === premier_etab_id)
                      : undefined;
                    const peut_ouvrir_etab =
                      Boolean(premier_etab) &&
                      (!est_mode_backend_actif() ||
                        premier_etab?.id_proprietaire === utilisateur_actif.id);

                    return (
                      <tr
                        key={utilisateur.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <AvatarUtilisateur
                              utilisateur={utilisateur}
                              taille="md"
                              className="w-8 h-8 text-[11px]"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {utilisateur.nom_complet}
                                </span>
                                {est_soi_meme && (
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                    {t_ui("Vous")}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {utilisateur.est_super_admin_plateforme ? (
                                  <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                                    {t_ui("Super-administrateur plateforme")}
                                  </span>
                                ) : (
                                  utilisateur.poste || utilisateur.langue_preferee || '—'
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-slate-800 dark:text-slate-200">
                              {utilisateur.courriel}
                            </span>
                            <button
                              type="button"
                              onClick={() => void copier_courriel_utilisateur(utilisateur.courriel)}
                              title={t_ui("Copier le courriel")}
                              aria-label={t_ui("Copier le courriel")}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                            {utilisateur.telephone || '—'}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          {utilisateur.affiliations.length === 0 ? (
                            <span className="text-slate-400">{t_ui("Aucune affiliation")}</span>
                          ) : (
                            <div className="space-y-0.5">
                              {utilisateur.affiliations.slice(0, 2).map((aff) => {
                                const etab = etablissements.find(
                                  (e) => e.id === aff.id_etablissement
                                );
                                return (
                                  <div
                                    key={`${aff.id_etablissement}-${aff.id_role}`}
                                    className="text-[11px] text-slate-700 dark:text-slate-300"
                                  >
                                    <span className="font-medium">
                                      {etab?.nom_court ?? aff.id_etablissement}
                                    </span>
                                    <span className="text-slate-400">
                                      {' '}
                                      ·{' '}
                                      {obtenir_libelle_role_etablissement(
                                        aff.id_role,
                                        etab?.type ?? 'PRO'
                                      )}
                                    </span>
                                  </div>
                                );
                              })}
                              {utilisateur.affiliations.length > 2 && (
                                <div className="text-[10px] text-slate-400">
                                  +{utilisateur.affiliations.length - 2}{' '}
                                  {t_ui("autre(s) établissement(s)")}
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                utilisateur.est_actif
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                  : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                              }`}
                            >
                              {utilisateur.est_actif ? t_ui("Actif") : t_ui("Suspendu")}
                            </span>
                            {utilisateur.double_facteur_actif && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                                <ShieldCheck className="w-3 h-3" />
                                <span>2FA</span>
                              </span>
                            )}
                            {verrouille && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800">
                                <Lock className="w-3 h-3" />
                                <span>{t_ui("Verrouillé")}</span>
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 tabular-nums text-slate-500 dark:text-slate-400">
                          {utilisateur.cree_le
                            ? new Date(utilisateur.cree_le).toLocaleDateString(locale)
                            : '—'}
                        </td>

                        {/* Icônes d'action rapides directement sur chaque ligne */}
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => definir_utilisateur_fiche(utilisateur)}
                              title={t_ui("Voir la fiche utilisateur")}
                              aria-label={t_ui("Voir la fiche utilisateur")}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => ouvrir_edition_utilisateur(utilisateur)}
                              title={t_ui("Modifier les informations")}
                              aria-label={t_ui("Modifier les informations")}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-indigo-400 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                const maj = await basculer_2fa_utilisateur_plateforme(utilisateur.id);
                                synchroniser_utilisateur_local(maj);
                              }}
                              title={
                                utilisateur.double_facteur_actif
                                  ? t_ui("Désactiver la 2FA")
                                  : t_ui("Activer la 2FA")
                              }
                              aria-label={
                                utilisateur.double_facteur_actif
                                  ? t_ui("Désactiver la 2FA")
                                  : t_ui("Activer la 2FA")
                              }
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                utilisateur.double_facteur_actif
                                  ? 'text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40'
                                  : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              {utilisateur.double_facteur_actif ? (
                                <ShieldCheck className="w-4 h-4" />
                              ) : (
                                <ShieldOff className="w-4 h-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                definir_utilisateur_mdp_cible(utilisateur);
                                definir_nouveau_mdp_saisi('');
                                definir_exiger_changement_mdp(true);
                              }}
                              title={t_ui("Réinitialiser le mot de passe")}
                              aria-label={t_ui("Réinitialiser le mot de passe")}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-amber-400 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>

                            {verrouille && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const maj = await deverrouiller_utilisateur_plateforme(
                                    utilisateur.id
                                  );
                                  synchroniser_utilisateur_local(maj);
                                }}
                                title={t_ui("Déverrouiller le compte")}
                                aria-label={t_ui("Déverrouiller le compte")}
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                              >
                                <Unlock className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={est_soi_meme || utilisateur.est_super_admin_plateforme}
                              onClick={async () => {
                                if (utilisateur.est_actif) {
                                  definir_cible_suspension_utilisateur(utilisateur);
                                } else {
                                  const maj = await basculer_actif_utilisateur_plateforme(
                                    utilisateur.id
                                  );
                                  synchroniser_utilisateur_local(maj);
                                }
                              }}
                              title={
                                est_soi_meme || utilisateur.est_super_admin_plateforme
                                  ? t_ui("Compte protégé")
                                  : utilisateur.est_actif
                                    ? t_ui("Suspendre le compte")
                                    : t_ui("Réactiver le compte")
                              }
                              aria-label={
                                utilisateur.est_actif
                                  ? t_ui("Suspendre le compte")
                                  : t_ui("Réactiver le compte")
                              }
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                utilisateur.est_actif
                                  ? 'text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40'
                                  : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              {utilisateur.est_actif ? (
                                <UserX className="w-4 h-4" />
                              ) : (
                                <UserCheck className="w-4 h-4" />
                              )}
                            </button>

                            {peut_ouvrir_etab && premier_etab && (
                              <button
                                type="button"
                                onClick={() => {
                                  changer_etablissement(premier_etab.id);
                                  definir_route_active('tableau_de_bord');
                                }}
                                title={t_ui("Ouvrir {p0}", { p0: premier_etab.nom_court })}
                                aria-label={t_ui("Ouvrir {p0}", { p0: premier_etab.nom_court })}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {utilisateurs_filtres.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {t_ui("Aucun utilisateur trouvé.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Carte>

          <PanneauGouvernancePlateforme
            mode="securite"
            etablissements={etablissements_reseau}
            utilisateurs_globaux={utilisateurs_globaux}
            paiements_saas={paiements_saas}
            factures_saas={factures_saas}
            codes_promo={codes_promo}
            organisations={organisations}
            types_config={types_config}
            tutelles_config={tutelles_config}
            modeles_config={modeles_config}
            tickets={tickets_support}
            annonces={annonces_plateforme}
            audit_logs={audit_plateforme}
            sauvegardes={sauvegardes_plateforme}
            sessions_plateforme={sessions_plateforme}
            tentatives_connexion={tentatives_connexion}
            sante={sante_plateforme}
            sur_rafraichir_tout={async () => {
              await actualiser_donnees(true);
            }}
          />
        </div>
      ) : (
        /* Onglet Identité & Marque blanche */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={gerer_enregistrement_plateforme} className="lg:col-span-8 space-y-6">
            <Carte className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-display font-bold">
                    {t_ui("Identité visuelle & Marque blanche SaaS")}
                  </h3>
                  {marque_modifiee && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {t_ui("Modifications non enregistrées")}
                    </span>
                  )}
                </div>
                <Bouton
                  type="button"
                  variante="fantome"
                  taille="sm"
                  onClick={() => definir_confirmation_reinit_marque(true)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t_ui("Réinitialiser")}</span>
                </Bouton>
              </div>

              {/* Téléversement Logo + Couleur */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                <LogoPlateforme configuration={ebauche} taille="grand" />
                <div className="flex-1 space-y-2">
                  <div className="text-xs font-semibold">{t_ui("Logo officiel de la plateforme")}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={ref_champ_logo}
                      type="file"
                      accept="image/*"
                      onChange={gerer_fichier_logo}
                      className="hidden"
                    />
                    <Bouton
                      type="button"
                      variante="secondaire"
                      taille="sm"
                      onClick={() => ref_champ_logo.current?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{ebauche.url_logo ? t_ui("Changer le logo") : t_ui("Importer un logo")}</span>
                    </Bouton>
                    {ebauche.url_logo && (
                      <Bouton
                        type="button"
                        variante="fantome"
                        taille="sm"
                        onClick={() => {
                          definir_ebauche((precedent) => ({ ...precedent, url_logo: undefined }));
                          mettre_a_jour_configuration_plateforme({ url_logo: undefined });
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>{t_ui("Retirer")}</span>
                      </Bouton>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {t_ui("PNG, SVG, JPG ou WebP. En l’absence de logo image, le monogramme et la couleur ci-dessous sont affichés.")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">{t_ui("Nom de la plateforme *")}</label>
                  <input
                    type="text"
                    required
                    value={ebauche.nom_plateforme}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, nom_plateforme: e.target.value })
                    }
                    placeholder={t_ui("Ex: EduNova Cloud, CampusSuite...")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Sous-titre court")}</label>
                  <input
                    type="text"
                    value={ebauche.accroche_courte}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, accroche_courte: e.target.value })
                    }
                    placeholder={t_ui("Ex: SaaS Éducatif Multi-Établissements")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Monogramme (1 à 3 lettres)")}</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={ebauche.initiales_logo}
                    onChange={(e) =>
                      definir_ebauche({
                        ...ebauche,
                        initiales_logo: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Couleur du badge marque")}</label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {COULEURS_MARQUE.map((couleur) => (
                      <button
                        key={couleur.id}
                        type="button"
                        onClick={() => definir_ebauche({ ...ebauche, couleur_marque: couleur.id })}
                        title={t_ui(couleur.libelle)}
                        className={`w-7 h-7 rounded-lg ${couleur.pastille} cursor-pointer transition-transform ${
                          ebauche.couleur_marque === couleur.id
                            ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110 dark:ring-offset-slate-900'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Slogan / Bandeau d’accroche")}</label>
                  <input
                    type="text"
                    value={ebauche.slogan}
                    onChange={(e) => definir_ebauche({ ...ebauche, slogan: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    {t_ui("Titre principal de la page d’accueil")}
                  </label>
                  <input
                    type="text"
                    value={ebauche.titre_banniere}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, titre_banniere: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    {t_ui("Présentation affichée dans le pied de page")}
                  </label>
                  <textarea
                    rows={2}
                    value={ebauche.resume_pied_page ?? ''}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, resume_pied_page: e.target.value })
                    }
                    placeholder={t_ui("Description institutionnelle de la plateforme affichée dans le pied de page public...")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </Carte>

            <Carte className="space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Building2 className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-display font-bold">
                  {t_ui("Coordonnées de l’opérateur & Support SaaS (Pied de page)")}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Raison sociale / Éditeur")}</label>
                  <input
                    type="text"
                    value={ebauche.entite_legale}
                    onChange={(e) => definir_ebauche({ ...ebauche, entite_legale: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Courriel de support")}</label>
                  <input
                    type="email"
                    value={ebauche.courriel_support}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, courriel_support: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Téléphone / Hotline")}</label>
                  <input
                    type="text"
                    value={ebauche.telephone_support}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, telephone_support: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Site web officiel")}</label>
                  <input
                    type="url"
                    value={ebauche.site_web}
                    onChange={(e) => definir_ebauche({ ...ebauche, site_web: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Bureaux / Siège")}</label>
                  <input
                    type="text"
                    value={ebauche.adresse_siege}
                    onChange={(e) => definir_ebauche({ ...ebauche, adresse_siege: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Horaires d’assistance support")}</label>
                  <input
                    type="text"
                    value={ebauche.horaires_support ?? ''}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, horaires_support: e.target.value })
                    }
                    placeholder={t_ui("Ex: Lun–Sam · 07h30–18h00 (GMT-5 / GMT+1)")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ebauche.autoriser_creation_autonome}
                      onChange={(e) =>
                        definir_ebauche({
                          ...ebauche,
                          autoriser_creation_autonome: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    <span className="font-medium">
                      {t_ui("Autoriser la création libre d’établissement depuis la page d’accueil publique")}
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Bouton type="submit" variante="principal" taille="sm">
                  <Save className="w-4 h-4" />
                  <span>{t_ui("Enregistrer la configuration plateforme")}</span>
                </Bouton>
              </div>
            </Carte>
          </form>

          {/* Aperçu temps réel */}
          <Carte className="lg:col-span-4 space-y-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t_ui("Aperçu en direct (Barre latérale & Page d’accueil)")}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                <LogoPlateforme configuration={ebauche} taille="moyen" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">
                    {ebauche.nom_plateforme || t_ui("Nom Plateforme")}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {ebauche.accroche_courte}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                  {ebauche.slogan}
                </div>
                <div className="text-sm font-display font-bold leading-snug">
                  {ebauche.titre_banniere}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-500">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {ebauche.entite_legale}
                </div>
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.courriel_support}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.telephone_support}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.adresse_siege}</span>
                </div>
              </div>
            </div>
          </Carte>

          <div className="lg:col-span-12 space-y-4">
            <PanneauGouvernancePlateforme
              mode="marque_drapeaux"
              etablissements={etablissements_reseau}
              utilisateurs_globaux={utilisateurs_globaux}
              paiements_saas={paiements_saas}
              factures_saas={factures_saas}
              codes_promo={codes_promo}
              organisations={organisations}
              types_config={types_config}
              tutelles_config={tutelles_config}
              modeles_config={modeles_config}
              tickets={tickets_support}
              annonces={annonces_plateforme}
              audit_logs={audit_plateforme}
              sauvegardes={sauvegardes_plateforme}
              sessions_plateforme={sessions_plateforme}
              tentatives_connexion={tentatives_connexion}
              sante={sante_plateforme}
              sur_rafraichir_tout={charger_donnees_gouvernance}
            />
            <PanneauGouvernancePlateforme
              mode="configuration"
              etablissements={etablissements_reseau}
              utilisateurs_globaux={utilisateurs_globaux}
              paiements_saas={paiements_saas}
              factures_saas={factures_saas}
              codes_promo={codes_promo}
              organisations={organisations}
              types_config={types_config}
              tutelles_config={tutelles_config}
              modeles_config={modeles_config}
              tickets={tickets_support}
              annonces={annonces_plateforme}
              audit_logs={audit_plateforme}
              sauvegardes={sauvegardes_plateforme}
              sessions_plateforme={sessions_plateforme}
              tentatives_connexion={tentatives_connexion}
              sante={sante_plateforme}
              sur_rafraichir_tout={charger_donnees_gouvernance}
            />
          </div>
        </div>
      )}

      {/* Modale Fiche détaillée Utilisateur global */}
      <Modale
        ouverte={Boolean(utilisateur_fiche)}
        sur_fermeture={() => definir_utilisateur_fiche(null)}
        titre={utilisateur_fiche?.nom_complet ?? ''}
        sous_titre={utilisateur_fiche?.courriel}
        classe_largeur_max="max-w-xl"
        pied_page={
          utilisateur_fiche && (
            <>
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => {
                  const u = utilisateur_fiche;
                  definir_utilisateur_fiche(null);
                  ouvrir_edition_utilisateur(u);
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t_ui("Modifier")}</span>
              </Bouton>
              <Bouton
                variante="principal"
                taille="sm"
                onClick={() => definir_utilisateur_fiche(null)}
              >
                {t_ui("Fermer")}
              </Bouton>
            </>
          )
        }
      >
        {utilisateur_fiche && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <AvatarUtilisateur utilisateur={utilisateur_fiche} taille="lg" />
              <div className="min-w-0">
                <div className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                  {utilisateur_fiche.nom_complet}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {utilisateur_fiche.courriel}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {utilisateur_fiche.est_super_admin_plateforme
                    ? t_ui("Super-administrateur plateforme")
                    : utilisateur_fiche.poste || t_ui("Compte utilisateur")}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-950/40">
              <div>
                <div className="text-slate-400">{t_ui("Téléphone")}</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {utilisateur_fiche.telephone || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{t_ui("Langue préférée")}</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {utilisateur_fiche.langue_preferee || 'Français'}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{t_ui("Statut du compte")}</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {utilisateur_fiche.est_actif ? t_ui("Actif") : t_ui("Suspendu")}
                  {est_compte_verrouille(utilisateur_fiche) ? ` · ${t_ui("Verrouillé")}` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{t_ui("Double Authentification (2FA)")}</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {utilisateur_fiche.double_facteur_actif ? t_ui("Activée") : t_ui("Désactivée")}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                {t_ui("Affiliations multi-établissements ({p0})", {
                  p0: utilisateur_fiche.affiliations.length,
                })}
              </div>
              {utilisateur_fiche.affiliations.length === 0 ? (
                <div className="text-slate-500 p-3 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                  {t_ui("Aucune affiliation à un établissement.")}
                </div>
              ) : (
                <div className="space-y-2">
                  {utilisateur_fiche.affiliations.map((aff) => {
                    const etab = etablissements.find((e) => e.id === aff.id_etablissement);
                    return (
                      <div
                        key={`${aff.id_etablissement}-${aff.id_role}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {etab?.nom ?? aff.id_etablissement}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {obtenir_libelle_role_etablissement(aff.id_role, etab?.type ?? 'PRO')}
                            {aff.fonction_locale ? ` · ${aff.fonction_locale}` : ''}
                          </div>
                        </div>
                        {etab && (
                          <span className="font-mono text-[11px] text-slate-400">{etab.code}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modale>

      {/* Modale Modification Utilisateur global */}
      <Modale
        ouverte={Boolean(utilisateur_edition)}
        sur_fermeture={() => definir_utilisateur_edition(null)}
        titre={t_ui("Modifier le compte utilisateur")}
        sous_titre={utilisateur_edition?.courriel}
        classe_largeur_max="max-w-lg"
      >
        {utilisateur_edition && (
          <form onSubmit={enregistrer_edition_utilisateur} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">{t_ui("Nom complet *")}</label>
              <input
                type="text"
                required
                value={edition_nom}
                onChange={(e) => definir_edition_nom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">{t_ui("Téléphone")}</label>
                <input
                  type="text"
                  value={edition_telephone}
                  onChange={(e) => definir_edition_telephone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t_ui("Langue préférée")}</label>
                <select
                  value={edition_langue}
                  onChange={(e) =>
                    definir_edition_langue(
                      e.target.value as NonNullable<CompteUtilisateur['langue_preferee']>
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Français">Français</option>
                  <option value="Créole haïtien">Créole haïtien</option>
                  <option value="English">English</option>
                  <option value="Español">Español</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">{t_ui("Fonction / Poste")}</label>
              <input
                type="text"
                value={edition_poste}
                onChange={(e) => definir_edition_poste(e.target.value)}
                placeholder={t_ui("Ex: Directeur académique")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={edition_2fa}
                onChange={(e) => definir_edition_2fa(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span className="font-medium">
                {t_ui("Exiger la double authentification (2FA)")}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() => definir_utilisateur_edition(null)}
              >
                {t_ui("Annuler")}
              </Bouton>
              <Bouton
                type="submit"
                variante="principal"
                taille="sm"
                disabled={action_utilisateur_en_cours}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t_ui("Enregistrer les modifications")}</span>
              </Bouton>
            </div>
          </form>
        )}
      </Modale>

      {/* Modale Réinitialisation mot de passe Utilisateur global */}
      <Modale
        ouverte={Boolean(utilisateur_mdp_cible)}
        sur_fermeture={() => definir_utilisateur_mdp_cible(null)}
        titre={t_ui("Réinitialiser le mot de passe")}
        sous_titre={
          utilisateur_mdp_cible
            ? `${utilisateur_mdp_cible.nom_complet} · ${utilisateur_mdp_cible.courriel}`
            : undefined
        }
        classe_largeur_max="max-w-md"
      >
        {utilisateur_mdp_cible && (
          <form onSubmit={soumettre_reinit_mdp_utilisateur} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">{t_ui("Nouveau mot de passe *")}</label>
              <ChampMotDePasse
                required
                value={nouveau_mdp_saisi}
                onChange={(e) => definir_nouveau_mdp_saisi(e.target.value)}
                placeholder={t_ui("Minimum 8 caractères sécurisés...")}
                className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <JaugeForceMotDePasse
                mot_de_passe={nouveau_mdp_saisi}
                sur_generation={(genere) => definir_nouveau_mdp_saisi(genere)}
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={exiger_changement_mdp}
                onChange={(e) => definir_exiger_changement_mdp(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span className="font-medium">
                {t_ui("Exiger un nouveau mot de passe personnel à la prochaine connexion")}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() => definir_utilisateur_mdp_cible(null)}
              >
                {t_ui("Annuler")}
              </Bouton>
              <Bouton
                type="submit"
                variante="principal"
                taille="sm"
                disabled={action_utilisateur_en_cours}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{t_ui("Réinitialiser le mot de passe")}</span>
              </Bouton>
            </div>
          </form>
        )}
      </Modale>

      {/* Modales de confirmation */}
      <ModaleConfirmationAction
        ouverte={Boolean(cible_suspension_utilisateur)}
        sur_fermeture={() => definir_cible_suspension_utilisateur(null)}
        sur_confirmation={async () => {
          if (!cible_suspension_utilisateur) return;
          const maj = await basculer_actif_utilisateur_plateforme(cible_suspension_utilisateur.id);
          synchroniser_utilisateur_local(maj);
          definir_cible_suspension_utilisateur(null);
        }}
        tonalite="avertissement"
        titre={t_ui("Suspendre le compte de {p0}", {
          p0: cible_suspension_utilisateur?.nom_complet ?? '',
        })}
        sous_titre={cible_suspension_utilisateur?.courriel}
        description={t_ui("L’utilisateur ne pourra plus se connecter à aucun établissement tant que son compte reste suspendu.")}
        libelle_confirmation={t_ui("Suspendre le compte")}
      />

      {/* Modale mise en corbeille logique avec motif et confirmation du nom */}
      <Modale
        ouverte={Boolean(cible_suppression)}
        sur_fermeture={() => definir_cible_suppression(null)}
        titre={t_ui("Archiver {p0} en corbeille", { p0: cible_suppression?.nom_court ?? '' })}
        sous_titre={
          cible_suppression ? `${cible_suppression.nom} · ${cible_suppression.code}` : undefined
        }
        classe_largeur_max="max-w-lg"
      >
        {cible_suppression && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await supprimer_etablissement(
                cible_suppression.id,
                motif_suppression_cible.trim(),
                confirmation_nom_suppression.trim()
              );
              if (ok) {
                synchroniser_etablissement_local({
                  ...cible_suppression,
                  est_supprime: true,
                  statut: 'SUSPENDU',
                  motif_statut: motif_suppression_cible.trim(),
                });
                definir_cible_suppression(null);
                void actualiser_donnees(true);
              }
            }}
            className="space-y-4 text-xs"
          >
            <div className="p-3 rounded-lg border border-red-200 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30 text-red-900 dark:text-red-200">
              {t_ui("L’établissement est placé en corbeille (suppression logique avec restauration possible pendant le délai de rétention).")}
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-slate-400">{t_ui("Apprenants")}</div>
                <div className="font-mono font-bold">
                  {est_mode_backend_actif()
                    ? (cible_suppression.nombre_apprenants_total ?? 0)
                    : tous_les_apprenants.filter((a) => a.id_etablissement === cible_suppression.id)
                        .length}
                </div>
              </div>
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-slate-400">{t_ui("Unités")}</div>
                <div className="font-mono font-bold">
                  {cible_suppression.nombre_unites_total ?? 0}
                </div>
              </div>
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                <div className="text-slate-400">{t_ui("Documents QR")}</div>
                <div className="font-mono font-bold">
                  {est_mode_backend_actif()
                    ? (cible_suppression.nombre_documents_total ?? 0)
                    : tous_les_documents.filter((d) => d.id_etablissement === cible_suppression.id)
                        .length}
                </div>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">{t_ui("Motif de mise en corbeille *")}</label>
              <input
                type="text"
                required
                minLength={3}
                value={motif_suppression_cible}
                onChange={(e) => definir_motif_suppression_cible(e.target.value)}
                placeholder={t_ui("Ex: Résiliation demandée par l'établissement")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {t_ui("Saisissez exactement le nom « {p0} » *", { p0: cible_suppression.nom })}
              </label>
              <input
                type="text"
                required
                value={confirmation_nom_suppression}
                onChange={(e) => definir_confirmation_nom_suppression(e.target.value)}
                placeholder={cible_suppression.nom}
                className="w-full px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-950 font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() => definir_cible_suppression(null)}
              >
                {t_ui("Annuler")}
              </Bouton>
              <Bouton
                type="submit"
                variante="danger"
                taille="sm"
                disabled={
                  motif_suppression_cible.trim().length < 3 ||
                  confirmation_nom_suppression.trim() !== cible_suppression.nom.trim()
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t_ui("Archiver en corbeille")}</span>
              </Bouton>
            </div>
          </form>
        )}
      </Modale>

      {/* Modale Suspension / Réactivation avec motif obligatoire */}
      <Modale
        ouverte={Boolean(cible_suspension)}
        sur_fermeture={() => definir_cible_suspension(null)}
        titre={
          cible_suspension?.statut === 'SUSPENDU'
            ? t_ui("Réactiver {p0}", { p0: cible_suspension?.nom_court ?? '' })
            : t_ui("Suspendre {p0}", { p0: cible_suspension?.nom_court ?? '' })
        }
        sous_titre={
          cible_suspension ? `${cible_suspension.nom} · ${cible_suspension.code}` : undefined
        }
        classe_largeur_max="max-w-md"
      >
        {cible_suspension && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const statut_suivant: ConfigurationEtablissement['statut'] =
                cible_suspension.statut === 'SUSPENDU' ? 'ACTIF' : 'SUSPENDU';
              basculer_statut_etablissement(cible_suspension.id, motif_suspension_cible.trim());
              synchroniser_etablissement_local({
                ...cible_suspension,
                statut: statut_suivant,
                motif_statut: motif_suspension_cible.trim(),
              });
              definir_cible_suspension(null);
            }}
            className="space-y-4 text-xs"
          >
            <p className="text-slate-600 dark:text-slate-300">
              {cible_suspension.statut === 'SUSPENDU'
                ? t_ui("Les accès opérationnels seront immédiatement rétablis pour cet établissement.")
                : t_ui("Tous les utilisateurs de cet établissement verront un écran de blocage jusqu'à réactivation.")}
            </p>
            <div>
              <label className="block font-semibold mb-1">{t_ui("Motif administratif *")}</label>
              <input
                type="text"
                required
                minLength={3}
                value={motif_suspension_cible}
                onChange={(e) => definir_motif_suspension_cible(e.target.value)}
                placeholder={t_ui("Ex: Impayé SaaS / Vérification conformité...")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() => definir_cible_suspension(null)}
              >
                {t_ui("Annuler")}
              </Bouton>
              <Bouton
                type="submit"
                variante="principal"
                taille="sm"
                disabled={motif_suspension_cible.trim().length < 3}
              >
                {cible_suspension.statut === 'SUSPENDU'
                  ? t_ui("Réactiver")
                  : t_ui("Suspendre l’établissement")}
              </Bouton>
            </div>
          </form>
        )}
      </Modale>

      <ModaleConfirmationAction
        ouverte={confirmation_reinit_marque}
        sur_fermeture={() => definir_confirmation_reinit_marque(false)}
        sur_confirmation={reinitialiser_configuration_plateforme}
        tonalite="avertissement"
        titre={t_ui("Réinitialiser l’identité marque blanche")}
        sous_titre={configuration_plateforme.nom_plateforme}
        description={t_ui("Le nom de la plateforme, le logo personnalisé, le slogan et les coordonnées opérateur seront remis à leurs valeurs par défaut.")}
        note_irreversible={t_ui("Votre logo téléversé et vos textes personnalisés actuels seront perdus.")}
        libelle_confirmation={t_ui("Réinitialiser la marque")}
      />

      {/* Tiroirs modulaires Supervision & Gestion Tenant */}
      <TiroirSupervisionTenant
        etablissement={etab_supervision}
        sur_fermeture={() => definir_etab_supervision(null)}
        sessions_support={sessions_support}
        sur_sessions_mises_a_jour={definir_sessions_support}
        sur_ouvrir_gestion={(etab) => definir_etab_gestion(etab)}
      />

      <ModaleGestionEtablissement
        etablissement={etab_gestion}
        sur_fermeture={() => definir_etab_gestion(null)}
        organisations={organisations}
        paiements_saas={paiements_saas}
        factures_saas={factures_saas}
        sur_etablissement_mis_a_jour={(maj) => {
          synchroniser_etablissement_local(maj);
          void actualiser_donnees(true);
        }}
        sur_donnees_facturation_mises_a_jour={charger_donnees_gouvernance}
      />
    </div>
  );
};
