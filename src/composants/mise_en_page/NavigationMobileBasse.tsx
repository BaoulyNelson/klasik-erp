import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BadgeDollarSign,
  BarChart3,
  BookMarked,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CreditCard,
  ExternalLink,
  FileText,
  FileUp,
  Globe,
  GraduationCap,
  Heart,
  HeartHandshake,
  HelpCircle,
  IdCard,
  Languages,
  Laptop,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  Package,
  Plus,
  ScrollText,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Tag,
  TicketPercent,
  UserCheck,
  UserCircle,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ElementNavigation,
  ElementNavigationPlateforme,
  ELEMENTS_NAVIGATION_PLATEFORME,
  GroupePlateforme,
  LIBELLES_GROUPES_PLATEFORME,
  obtenir_elements_navigation,
  obtenir_libelles_groupes_navigation,
} from '../../configuration/navigation';
import { obtenir_libelle_role_etablissement } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import { IdentifiantRole, IdentifiantRoute, SectionPlateforme } from '../../modeles/erp';
import { obtenir_url_admin_django, requete_api } from '../../services/client_api_django';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { LogoEtablissement } from '../interface/LogoEtablissement';
import { ModaleConfirmationAction } from '../interface/ModaleConfirmationAction';
import { obtenir_theme_etablissement } from '../interface/theme_etablissement';
import { BoutonInstallationPwa } from '../pwa/ControlesPwa';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';

const CARTE_ICONES: Record<ElementNavigation['nom_icone'], React.FC<{ className?: string }>> = {
  TableauDeBord: LayoutDashboard,
  Utilisateurs: Users,
  Couches: Layers,
  Langues: Languages,
  BouclierValidation: ShieldCheck,
  AjoutUtilisateur: UserPlus,
  ChapeauDiplome: GraduationCap,
  Calendrier: Calendar,
  Mallette: Briefcase,
  Portefeuille: Wallet,
  PaieBadge: BadgeDollarSign,
  DocumentTexte: FileText,
  BulleMessage: MessageSquare,
  Colis: Package,
  GraphiqueBarres: BarChart3,
  Parametres: Settings,
  CoeurPartenaire: HeartHandshake,
  ValidationUtilisateur: UserCheck,
  LivreOuvert: BookOpen,
  OrdinateurPortable: Laptop,
  Globe,
  JournalActualites: Newspaper,
  Discussion: MessagesSquare,
  CarteIdentite: IdCard,
  ImportFichier: FileUp,
  GestionUtilisateur: UserCog,
  Bouclier: Shield,
  CercleUtilisateur: UserCircle,
  Bibliotheque: BookMarked,
};

const CARTE_ICONES_PLATEFORME: Record<
  ElementNavigationPlateforme['nom_icone'],
  React.FC<{ className?: string }>
> = {
  TableauDeBord: LayoutDashboard,
  Batiment: Building2,
  Utilisateurs: Users,
  CreditCard,
  Etiquette: Tag,
  TicketPromo: TicketPercent,
  Support: LifeBuoy,
  Megaphone,
  Coeur: Heart,
  Audit: ScrollText,
  Sante: Activity,
  Configuration: Sliders,
};

const GROUPES_PLATEFORME: GroupePlateforme[] = ['PILOTAGE', 'MONETISATION', 'SUPPORT', 'SYSTEME'];

const SECTIONS_PRINCIPALES_PLATEFORME: { section: SectionPlateforme; libelle_court: string }[] = [
  { section: 'apercu', libelle_court: 'Aperçu' },
  { section: 'etablissements', libelle_court: 'Écoles' },
  { section: 'paiements', libelle_court: 'Paiements' },
  { section: 'tickets', libelle_court: 'Tickets' },
];

const LIBELLES_COURTS_ONGLETS: Partial<Record<IdentifiantRoute, string>> = {
  tableau_de_bord: 'Accueil',
  portail_apprenant: 'Accueil',
  portail_parent: 'Accueil',
  portail_enseignant: 'Accueil',
  plateforme: 'Console',
  pedagogie: 'Notes',
  emplois_du_temps: 'Horaires',
  finances: 'Finances',
  admissions: 'Inscriptions',
  documents: 'Documents',
  communication: 'Annonces',
  messagerie: 'Messages',
  actualites: 'Actualités',
  badges: 'Badges',
  importations: 'Imports',
  comptes: 'Comptes',
  rgpd: 'RGPD',
  profil: 'Profil',
  campus_numerique: 'Cours',
  stages: 'Stages',
  bibliotheque_materiels: 'Biblio & Mat.',
  services: 'Services',
  rapports: 'Rapports',
  ressources_humaines: 'RH & Paie',
  parametres: 'Paramètres',
};

const ROUTES_PRINCIPALES_PAR_ROLE: Record<IdentifiantRole, IdentifiantRoute[]> = {
  SUPER_ADMIN: ['tableau_de_bord', 'apprenants', 'pedagogie', 'finances'],
  DIRECTEUR: ['tableau_de_bord', 'apprenants', 'pedagogie', 'finances'],
  ADMIN_ETAB: ['tableau_de_bord', 'apprenants', 'structure', 'parametres'],
  SCOLARITE: ['tableau_de_bord', 'admissions', 'apprenants', 'documents'],
  ECONOME: ['tableau_de_bord', 'finances', 'apprenants', 'ressources_humaines'],
  DIR_ETUDES: ['tableau_de_bord', 'pedagogie', 'emplois_du_temps', 'apprenants'],
  ENSEIGNANT: ['portail_enseignant', 'apprenants', 'pedagogie', 'emplois_du_temps'],
  RESP_STAGES: ['tableau_de_bord', 'stages', 'apprenants', 'documents'],
  SERVICES_ANNEXES: ['tableau_de_bord', 'services', 'apprenants', 'communication'],
  PARENT: ['portail_parent', 'emplois_du_temps', 'campus_numerique', 'documents'],
  APPRENANT: ['portail_apprenant', 'emplois_du_temps', 'campus_numerique', 'documents'],
  AUDITEUR: ['tableau_de_bord', 'finances', 'rapports', 'apprenants'],
};

export const NavigationMobileBasse: React.FC = () => {
  const { langue } = utiliserTraduction();
  const {
    etablissements_accessibles,
    etablissement_actif,
    utilisateur_actif,
    id_role_actif,
    route_active,
    section_plateforme_active,
    resume_plateforme_nav,
    definir_route_active,
    definir_section_plateforme_active,
    ouvrir_console_plateforme,
    changer_etablissement,
    a_permission,
    definir_modale_nouvel_etablissement_ouverte,
    definir_modale_aide_ouverte,
    definir_mode_affichage,
    deconnecter,
    configuration_plateforme,
    ajouter_toast,
  } = utiliserErp();

  const [tiroir_ouvert, definir_tiroir_ouvert] = useState(false);
  const [confirmation_deconnexion_ouverte, definir_confirmation_deconnexion_ouverte] =
    useState(false);

  const est_super_admin = Boolean(utilisateur_actif.est_super_admin_plateforme);
  const administrateur_sans_etablissement =
    est_super_admin && etablissements_accessibles.length === 0;
  const en_mode_plateforme =
    est_super_admin && (route_active === 'plateforme' || administrateur_sans_etablissement);

  const total_alertes_plateforme =
    resume_plateforme_nav.paiements_en_attente + resume_plateforme_nav.tickets_ouverts;

  useEffect(() => {
    if (!tiroir_ouvert) return;
    const sur_touche = (evenement: KeyboardEvent) => {
      if (evenement.key === 'Escape') definir_tiroir_ouvert(false);
    };
    window.addEventListener('keydown', sur_touche);
    return () => window.removeEventListener('keydown', sur_touche);
  }, [tiroir_ouvert]);

  const theme_etab = obtenir_theme_etablissement(etablissement_actif.type);
  const libelles_groupes = obtenir_libelles_groupes_navigation(langue);

  const elements_autorises = useMemo(
    () =>
      obtenir_elements_navigation(etablissement_actif.type, langue).filter(
        (element) =>
          a_permission(element.permission_requise) &&
          element.id !== 'plateforme' &&
          element.id !== 'profil'
      ),
    [etablissement_actif.type, a_permission, langue]
  );

  // 4 liens prioritaires adaptés au rôle actif (mode établissement)
  const onglets_principaux = useMemo(() => {
    const ordre_prefere =
      ROUTES_PRINCIPALES_PAR_ROLE[id_role_actif] ?? ROUTES_PRINCIPALES_PAR_ROLE.DIRECTEUR;
    const selection: ElementNavigation[] = [];

    for (const id_route of ordre_prefere) {
      const correspondance = elements_autorises.find((element) => element.id === id_route);
      if (correspondance && !selection.some((elt) => elt.id === correspondance.id)) {
        selection.push(correspondance);
      }
      if (selection.length === 4) break;
    }

    if (selection.length < 4) {
      for (const element of elements_autorises) {
        if (!selection.some((elt) => elt.id === element.id)) {
          selection.push(element);
        }
        if (selection.length === 4) break;
      }
    }

    return selection;
  }, [id_role_actif, elements_autorises]);

  const ids_principaux = useMemo(
    () => new Set(onglets_principaux.map((onglet) => onglet.id)),
    [onglets_principaux]
  );

  const elements_secondaires = useMemo(
    () => elements_autorises.filter((element) => !ids_principaux.has(element.id)),
    [elements_autorises, ids_principaux]
  );

  const route_secondaire_active = en_mode_plateforme
    ? !SECTIONS_PRINCIPALES_PLATEFORME.some((s) => s.section === section_plateforme_active)
    : !ids_principaux.has(route_active);

  const groupes: ElementNavigation['groupe'][] = [
    'SOCLE',
    'SCOLARITE_PEDAGOGIE',
    'GESTION',
    'PORTAILS',
  ];

  const couleur_voyant_sante =
    resume_plateforme_nav.sante_statut === 'ok'
      ? 'bg-emerald-500'
      : resume_plateforme_nav.sante_statut === 'degrade'
        ? 'bg-red-500'
        : 'bg-slate-400';

  const obtenir_valeur_badge = (badge?: ElementNavigationPlateforme['badge']): number => {
    if (badge === 'paiements') return resume_plateforme_nav.paiements_en_attente;
    if (badge === 'tickets') return resume_plateforme_nav.tickets_ouverts;
    return 0;
  };

  const gerer_navigation = (id_route: IdentifiantRoute) => {
    definir_route_active(id_route);
    definir_tiroir_ouvert(false);
  };

  const gerer_navigation_plateforme = (section: SectionPlateforme) => {
    definir_section_plateforme_active(section);
    definir_tiroir_ouvert(false);
  };

  const gerer_ouverture_admin = async (evenement: React.MouseEvent<HTMLAnchorElement>) => {
    evenement.preventDefault();
    definir_tiroir_ouvert(false);
    try {
      await requete_api<void>('/api/auth/admin-session/', {
        methode: 'POST',
        corps: { langue },
      });
      window.location.assign(obtenir_url_admin_django(langue));
    } catch (erreur) {
      ajouter_toast({
        titre: t_ui("Ouverture de l’administration impossible"),
        description:
          erreur instanceof Error
            ? erreur.message
            : t_ui("Vérifiez votre session super-administrateur et réessayez."),
        variante: 'error',
      });
    }
  };

  return (
    <>
      {/* Barre de navigation fixe en bas sur mobile (< 768px) */}
      <nav
        aria-label={t_ui('Navigation mobile')}
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-5 h-16">
          {en_mode_plateforme
            ? SECTIONS_PRINCIPALES_PLATEFORME.map(({ section, libelle_court }) => {
                const info = ELEMENTS_NAVIGATION_PLATEFORME.find((el) => el.id === section);
                if (!info) return null;
                const Icone = CARTE_ICONES_PLATEFORME[info.nom_icone];
                const est_actif = section_plateforme_active === section && !tiroir_ouvert;
                const badge = obtenir_valeur_badge(info.badge);

                return (
                  <button
                    key={section}
                    type="button"
                    onClick={() => gerer_navigation_plateforme(section)}
                    className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                      est_actif
                        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {est_actif && (
                      <span
                        className="absolute top-0 w-7 h-0.5 rounded-b-full bg-indigo-600 dark:bg-indigo-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative">
                      <Icone className="w-5 h-5 shrink-0" />
                      {badge > 0 && (
                        <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                          {badge > 9 ? '9+' : badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] leading-none truncate max-w-full">
                      {t_ui(libelle_court)}
                    </span>
                  </button>
                );
              })
            : onglets_principaux.map((element) => {
                const Icone = CARTE_ICONES[element.nom_icone];
                const est_actif = route_active === element.id && !tiroir_ouvert;
                const libelle_court_fr = LIBELLES_COURTS_ONGLETS[element.id];
                const libelle_court = libelle_court_fr ? t_ui(libelle_court_fr) : element.libelle;

                return (
                  <button
                    key={element.id}
                    type="button"
                    onClick={() => gerer_navigation(element.id)}
                    className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                      est_actif
                        ? theme_etab.texte_accent + ' font-semibold'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {est_actif && (
                      <span
                        className={`absolute top-0 w-7 h-0.5 rounded-b-full ${theme_etab.remplissage_progression}`}
                        aria-hidden="true"
                      />
                    )}
                    <Icone className="w-5 h-5 shrink-0" />
                    <span className="text-[10px] leading-none truncate max-w-full">
                      {libelle_court}
                    </span>
                  </button>
                );
              })}

          {/* 5ème élément obligatoire tout à droite : "Plus" */}
          <button
            type="button"
            onClick={() => definir_tiroir_ouvert((precedent) => !precedent)}
            aria-expanded={tiroir_ouvert}
            aria-label={t_ui('Plus de modules')}
            className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
              tiroir_ouvert || route_secondaire_active
                ? (en_mode_plateforme
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : theme_etab.texte_accent) + ' font-semibold'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {(tiroir_ouvert || route_secondaire_active) && (
              <span
                className={`absolute top-0 w-7 h-0.5 rounded-b-full ${
                  en_mode_plateforme
                    ? 'bg-indigo-600 dark:bg-indigo-400'
                    : theme_etab.remplissage_progression
                }`}
                aria-hidden="true"
              />
            )}
            <Menu className="w-5 h-5 shrink-0" />
            <span className="text-[10px] leading-none">{t_ui('Plus')}</span>
          </button>
        </div>
      </nav>

      {/* Tiroir coulissant du bouton "Plus" */}
      <AnimatePresence>
        {tiroir_ouvert && (
          <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => definir_tiroir_ouvert(false)}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
              aria-hidden="true"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t_ui('Menu complet des modules')}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 340 }}
              className="relative z-10 max-h-[85vh] flex flex-col rounded-t-2xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl pb-[env(safe-area-inset-bottom)]"
            >
              <div className="px-4 pt-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3" />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {en_mode_plateforme ? (
                      <span className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Globe className="w-5 h-5" />
                      </span>
                    ) : (
                      <LogoEtablissement
                        type={etablissement_actif.type}
                        code={etablissement_actif.code}
                        url_logo={etablissement_actif.url_logo}
                        nom={etablissement_actif.nom}
                        taille="petit"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                        {en_mode_plateforme
                          ? t_ui('Console Plateforme')
                          : etablissement_actif.nom}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {en_mode_plateforme ? (
                          <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                            {t_ui('Super-Admin · Multi-Pays')}
                          </span>
                        ) : (
                          <>
                            <BadgeTypeEtablissement type={etablissement_actif.type} compact />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {obtenir_libelle_role_etablissement(
                                id_role_actif,
                                etablissement_actif.type
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => definir_tiroir_ouvert(false)}
                    aria-label={t_ui('Fermer le menu')}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Bouton rapide retour Console Plateforme (Superuser en mode école) */}
                {est_super_admin && !en_mode_plateforme && (
                  <button
                    type="button"
                    onClick={() => {
                      ouvrir_console_plateforme('apercu');
                      definir_tiroir_ouvert(false);
                    }}
                    className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t_ui('Retour Console Plateforme')}</span>
                    {total_alertes_plateforme > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 text-[10px] font-bold">
                        {total_alertes_plateforme}
                      </span>
                    )}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                {en_mode_plateforme
                  ? GROUPES_PLATEFORME.map((cle_groupe) => {
                      const items = ELEMENTS_NAVIGATION_PLATEFORME.filter(
                        (el) => el.groupe === cle_groupe
                      );
                      return (
                        <div key={cle_groupe}>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-2">
                            {t_ui(LIBELLES_GROUPES_PLATEFORME[cle_groupe])}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {items.map((item) => {
                              const Icone = CARTE_ICONES_PLATEFORME[item.nom_icone];
                              const est_active = section_plateforme_active === item.id;
                              const badge = obtenir_valeur_badge(item.badge);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => gerer_navigation_plateforme(item.id)}
                                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer ${
                                    est_active
                                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200'
                                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                  }`}
                                >
                                  <Icone className="w-4 h-4 shrink-0" />
                                  <span className="flex-1 truncate">{t_ui(item.libelle)}</span>
                                  {badge > 0 && (
                                    <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                      {badge}
                                    </span>
                                  )}
                                  {item.indicateur_sante && (
                                    <span
                                      className={`shrink-0 w-2 h-2 rounded-full ${couleur_voyant_sante}`}
                                    />
                                  )}
                                </button>
                              );
                            })}
                            {cle_groupe === 'SYSTEME' && (
                              <a
                                href={obtenir_url_admin_django(langue)}
                                onClick={gerer_ouverture_admin}
                                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                <ExternalLink className="w-4 h-4 shrink-0" />
                                <span className="truncate">{t_ui('Django Admin')}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })
                  : groupes.map((cle_groupe) => {
                      const elements_groupe = elements_secondaires.filter(
                        (element) => element.groupe === cle_groupe
                      );
                      if (elements_groupe.length === 0) return null;

                      return (
                        <div key={cle_groupe}>
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-2">
                            {libelles_groupes[cle_groupe]}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {elements_groupe.map((element) => {
                              const Icone = CARTE_ICONES[element.nom_icone];
                              const est_active = route_active === element.id;
                              return (
                                <button
                                  key={element.id}
                                  type="button"
                                  onClick={() => gerer_navigation(element.id)}
                                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors cursor-pointer ${
                                    est_active
                                      ? theme_etab.nav_active
                                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                  }`}
                                >
                                  <Icone className="w-4 h-4 shrink-0" />
                                  <span className="truncate">{element.libelle}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                {/* Context Switcher mobile (Console Plateforme + Établissements) */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                      {t_ui('Mes établissements (')}
                      {etablissements_accessibles.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        definir_tiroir_ouvert(false);
                        definir_modale_nouvel_etablissement_ouverte(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t_ui('Nouvel établissement')}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {est_super_admin && (
                      <button
                        type="button"
                        onClick={() => {
                          ouvrir_console_plateforme('apercu');
                          definir_tiroir_ouvert(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          en_mode_plateforme
                            ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-950/50'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Globe className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {t_ui('Console Plateforme (Super-Admin)')}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {t_ui('Gestion SaaS globale')}
                            </div>
                          </div>
                        </div>
                        {en_mode_plateforme && (
                          <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        )}
                      </button>
                    )}

                    {etablissements_accessibles.map((etab) => {
                      const est_courant = !en_mode_plateforme && etab.id === etablissement_actif.id;
                      return (
                        <button
                          key={etab.id}
                          type="button"
                          onClick={() => {
                            changer_etablissement(etab.id);
                            definir_tiroir_ouvert(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            est_courant
                              ? 'border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <LogoEtablissement
                              type={etab.type}
                              code={etab.code}
                              url_logo={etab.url_logo}
                              nom={etab.nom}
                              taille="petit"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {etab.nom}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {etab.ville} · {etab.devise_defaut}
                              </div>
                            </div>
                          </div>
                          {est_courant && (
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Raccourcis essentiels : Profil, Centre d'aide, PWA, Accueil & Déconnexion */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <BoutonInstallationPwa
                    variante="secondaire"
                    taille="sm"
                    toujours_libelle
                    className="w-full justify-center"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => gerer_navigation('profil')}
                      className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <UserCircle className="w-4 h-4" />
                      <span>{t_ui('Mon profil')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        definir_tiroir_ouvert(false);
                        definir_modale_aide_ouverte(true);
                      }}
                      className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                      <span>{t_ui("Centre d'aide")}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      definir_tiroir_ouvert(false);
                      definir_mode_affichage('accueil');
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                    <span>{t_ui('Page d’accueil (rester connecté)')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      definir_tiroir_ouvert(false);
                      definir_confirmation_deconnexion_ouverte(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>
                      {t_ui('Déconnexion (')}
                      {utilisateur_actif.nom_complet})
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ModaleConfirmationAction
        ouverte={confirmation_deconnexion_ouverte}
        sur_fermeture={() => definir_confirmation_deconnexion_ouverte(false)}
        sur_confirmation={deconnecter}
        tonalite="avertissement"
        icone="deconnexion"
        titre={t_ui('Confirmer la déconnexion')}
        sous_titre={t_ui('Session {p0}', { p0: configuration_plateforme.nom_plateforme })}
        description={t_ui(
          'Vous êtes sur le point de fermer votre session active et de revenir vers l’accueil public.'
        )}
        elements_impact={[
          { libelle: t_ui('Compte connecté'), valeur: utilisateur_actif.nom_complet },
          {
            libelle: t_ui('Rôle actif'),
            valeur: obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type),
          },
          {
            libelle: t_ui('Contexte actif'),
            valeur: en_mode_plateforme ? t_ui('Console Plateforme') : etablissement_actif.nom_court,
          },
        ]}
        note_irreversible={t_ui(
          'Vérifiez que vos saisies en cours ont bien été enregistrées avant de quitter.'
        )}
        libelle_confirmation={t_ui('Oui, me déconnecter')}
        libelle_annulation={t_ui('Rester connecté')}
      />
    </>
  );
};
