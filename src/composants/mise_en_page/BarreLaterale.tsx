import React, { useEffect, useRef, useState } from 'react';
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
  ChevronsUpDown,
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
} from 'lucide-react';
import { DICTIONNAIRE_I18N, t_ui, utiliserTraduction } from '../../configuration/internationalisation';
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
import { IdentifiantRoute, SectionPlateforme } from '../../modeles/erp';
import { obtenir_url_admin_django, requete_api } from '../../services/client_api_django';
import { AvatarUtilisateur } from '../interface/AvatarUtilisateur';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { LogoEtablissement } from '../interface/LogoEtablissement';
import { LogoPlateforme } from '../interface/LogoPlateforme';
import { ModaleConfirmationAction } from '../interface/ModaleConfirmationAction';
import { obtenir_theme_etablissement } from '../interface/theme_etablissement';
import { BoutonInstallationPwa } from '../pwa/ControlesPwa';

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

export const BarreLaterale: React.FC = () => {
  utiliserTraduction();
  const {
    etablissements_accessibles,
    etablissement_actif,
    utilisateur_actif,
    id_role_actif,
    langue_active,
    barre_laterale_reduite,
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

  const [selecteur_ouvert, definir_selecteur_ouvert] = useState(false);
  const [confirmation_deconnexion_ouverte, definir_confirmation_deconnexion_ouverte] =
    useState(false);
  const ref_selecteur = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sur_clic_document = (evenement: MouseEvent) => {
      if (ref_selecteur.current && !ref_selecteur.current.contains(evenement.target as Node)) {
        definir_selecteur_ouvert(false);
      }
    };
    document.addEventListener('mousedown', sur_clic_document);
    return () => document.removeEventListener('mousedown', sur_clic_document);
  }, []);

  const trad = DICTIONNAIRE_I18N[langue_active];
  const libelles_groupes = obtenir_libelles_groupes_navigation(langue_active);
  const theme_etab = obtenir_theme_etablissement(etablissement_actif.type);

  const est_super_admin = Boolean(utilisateur_actif.est_super_admin_plateforme);
  const administrateur_sans_etablissement =
    est_super_admin && etablissements_accessibles.length === 0;
  const en_mode_plateforme =
    est_super_admin && (route_active === 'plateforme' || administrateur_sans_etablissement);

  const total_alertes_plateforme =
    resume_plateforme_nav.paiements_en_attente + resume_plateforme_nav.tickets_ouverts;

  // En mode établissement, on garde exclusivement les modules de l'école (sans plateforme ni profil dupliqués)
  const elements_nav = obtenir_elements_navigation(
    etablissement_actif.type,
    langue_active
  ).filter(
    (element) =>
      a_permission(element.permission_requise) &&
      element.id !== 'plateforme' &&
      element.id !== 'profil'
  );

  const groupes: ElementNavigation['groupe'][] = [
    'SOCLE',
    'SCOLARITE_PEDAGOGIE',
    'GESTION',
    'PORTAILS',
  ];

  const gerer_navigation = (route: IdentifiantRoute) => {
    definir_route_active(route);
  };

  const gerer_navigation_plateforme = (section: SectionPlateforme) => {
    definir_section_plateforme_active(section);
  };

  const gerer_ouverture_admin = async (evenement: React.MouseEvent<HTMLAnchorElement>) => {
    evenement.preventDefault();
    try {
      await requete_api<void>('/api/auth/admin-session/', {
        methode: 'POST',
        corps: { langue: langue_active },
      });
      window.location.assign(obtenir_url_admin_django(langue_active));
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

  const couleur_voyant_sante =
    resume_plateforme_nav.sante_statut === 'ok'
      ? 'bg-emerald-500'
      : resume_plateforme_nav.sante_statut === 'degrade'
        ? 'bg-red-500'
        : 'bg-slate-400';

  const titre_voyant_sante =
    resume_plateforme_nav.sante_statut === 'ok'
      ? t_ui('Système opérationnel')
      : resume_plateforme_nav.sante_statut === 'degrade'
        ? t_ui('Alerte technique détectée')
        : t_ui('État en cours de vérification');

  const obtenir_valeur_badge = (badge?: ElementNavigationPlateforme['badge']): number => {
    if (badge === 'paiements') return resume_plateforme_nav.paiements_en_attente;
    if (badge === 'tickets') return resume_plateforme_nav.tickets_ouverts;
    return 0;
  };

  const contenu_barre = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* En-tête marque + Sélecteur de contexte (Console Plateforme / Établissements) */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2" ref={ref_selecteur}>
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => definir_mode_affichage('accueil')}
            title={t_ui("Aller à la page publique (sans vous déconnecter)")}
            className="flex items-center gap-2 min-w-0 rounded-lg py-0.5 pr-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer text-left"
          >
            <LogoPlateforme configuration={configuration_plateforme} taille="petit" />
            {!barre_laterale_reduite && (
              <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {configuration_plateforme.nom_plateforme}
              </span>
            )}
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => definir_selecteur_ouvert((precedent) => !precedent)}
            aria-expanded={selecteur_ouvert}
            aria-label={
              est_super_admin
                ? t_ui("Changer de contexte ou d'établissement")
                : t_ui("Changer d'établissement")
            }
            className={`w-full flex items-center gap-2.5 p-2 rounded-lg border transition-colors cursor-pointer text-left ${
              en_mode_plateforme
                ? 'border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/60'
                : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 dark:border-slate-700/80 dark:bg-slate-800/60 dark:hover:bg-slate-800'
            } ${barre_laterale_reduite ? 'justify-center' : ''}`}
          >
            {en_mode_plateforme ? (
              <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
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
            {!barre_laterale_reduite && (
              <>
                <div className="flex-1 min-w-0">
                  {en_mode_plateforme ? (
                    <>
                      <div className="text-xs font-semibold text-indigo-950 dark:text-indigo-100 truncate">
                        {t_ui('Console Plateforme')}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                          {t_ui('Super-Admin')}
                        </span>
                        {total_alertes_plateforme > 0 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                            {total_alertes_plateforme}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {etablissement_actif.nom_court}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <BadgeTypeEtablissement type={etablissement_actif.type} compact />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {etablissement_actif.annee_academique}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <ChevronsUpDown className="w-4 h-4 text-slate-400 shrink-0" />
              </>
            )}
          </button>

          {/* Menu déroulant du Context Switcher */}
          {selecteur_ouvert && (
            <div className="absolute left-0 top-full mt-1.5 w-76 z-50 rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 p-2">
              {est_super_admin && (
                <>
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    {t_ui('Administration globale')}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      ouvrir_console_plateforme('apercu');
                      definir_selecteur_ouvert(false);
                    }}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer ${
                      en_mode_plateforme
                        ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {t_ui('Console Plateforme (Super-Admin)')}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {t_ui('Pilotage SaaS, paiements & système')}
                      </div>
                    </div>
                    {en_mode_plateforme ? (
                      <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    ) : total_alertes_plateforme > 0 ? (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 shrink-0">
                        {total_alertes_plateforme}
                      </span>
                    ) : null}
                  </button>
                  <div className="my-2 border-t border-slate-200 dark:border-slate-800" />
                </>
              )}

              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {trad.mes_etablissements} ({etablissements_accessibles.length})
              </div>

              {etablissements_accessibles.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {t_ui('Aucun établissement rattaché pour le moment.')}
                </div>
              ) : (
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {etablissements_accessibles.map((etab) => {
                    const est_actif = !en_mode_plateforme && etab.id === etablissement_actif.id;
                    const affiliation = utilisateur_actif.affiliations.find(
                      (aff) => aff.id_etablissement === etab.id
                    );
                    return (
                      <button
                        key={etab.id}
                        type="button"
                        onClick={() => {
                          changer_etablissement(etab.id);
                          definir_selecteur_ouvert(false);
                        }}
                        className={`w-full flex items-start gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer ${
                          est_actif
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <LogoEtablissement
                          type={etab.type}
                          code={etab.code}
                          url_logo={etab.url_logo}
                          nom={etab.nom}
                          taille="petit"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {etab.nom}
                            </span>
                            {etab.statut === 'SUSPENDU' ? (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 shrink-0">
                                {t_ui('Suspendu')}
                              </span>
                            ) : est_actif ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <BadgeTypeEtablissement type={etab.type} />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {etab.ville}
                            </span>
                          </div>
                          {affiliation && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {t_ui('Rôle :')}{' '}
                              {obtenir_libelle_role_etablissement(affiliation.id_role, etab.type)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    definir_selecteur_ouvert(false);
                    definir_modale_nouvel_etablissement_ouverte(true);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{t_ui('+ Nouvel Établissement')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bouton rapide de retour vers la Console Plateforme en mode Établissement (Superuser uniquement) */}
        {est_super_admin && !en_mode_plateforme && (
          <button
            type="button"
            onClick={() => ouvrir_console_plateforme('apercu')}
            title={t_ui('Revenir à la Console Plateforme')}
            aria-label={t_ui('Revenir à la Console Plateforme')}
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/70 hover:bg-indigo-100/80 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/60 text-xs font-semibold text-indigo-700 dark:text-indigo-300 transition-colors cursor-pointer ${
              barre_laterale_reduite ? 'justify-center px-2' : ''
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            {!barre_laterale_reduite && (
              <>
                <span className="flex-1 text-left truncate">{t_ui('Console Plateforme')}</span>
                {total_alertes_plateforme > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                    {total_alertes_plateforme}
                  </span>
                )}
              </>
            )}
          </button>
        )}
      </div>

      {/* Navigation principale : Console Plateforme (4 catégories) OU Modules de l'établissement */}
      <nav
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
        aria-label={
          en_mode_plateforme ? t_ui('Navigation Console Plateforme') : t_ui('Navigation principale')
        }
      >
        {en_mode_plateforme
          ? GROUPES_PLATEFORME.map((cle_groupe) => {
              const items = ELEMENTS_NAVIGATION_PLATEFORME.filter(
                (el) => el.groupe === cle_groupe
              );
              return (
                <div key={cle_groupe}>
                  {!barre_laterale_reduite && (
                    <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {t_ui(LIBELLES_GROUPES_PLATEFORME[cle_groupe])}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const Icone = CARTE_ICONES_PLATEFORME[item.nom_icone];
                      const est_active =
                        route_active === 'plateforme' && section_plateforme_active === item.id;
                      const valeur_badge = obtenir_valeur_badge(item.badge);
                      const libelle_affiche = t_ui(item.libelle);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => gerer_navigation_plateforme(item.id)}
                          title={barre_laterale_reduite ? libelle_affiche : undefined}
                          className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                            barre_laterale_reduite ? 'justify-center' : ''
                          } ${
                            est_active
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800/70'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                          }`}
                        >
                          <Icone className="w-4 h-4 shrink-0" />
                          {!barre_laterale_reduite && (
                            <span className="flex-1 text-left truncate">{libelle_affiche}</span>
                          )}
                          {!barre_laterale_reduite && valeur_badge > 0 && (
                            <span className="shrink-0 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                              {valeur_badge > 99 ? '99+' : valeur_badge}
                            </span>
                          )}
                          {barre_laterale_reduite && valeur_badge > 0 && (
                            <span
                              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500"
                              aria-hidden="true"
                            />
                          )}
                          {item.indicateur_sante && (
                            <span
                              title={titre_voyant_sante}
                              className={`shrink-0 w-2 h-2 rounded-full ${couleur_voyant_sante} ${
                                barre_laterale_reduite ? 'absolute bottom-1.5 right-1.5' : ''
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}

                    {/* Lien externe Django Admin intégré à la catégorie Système */}
                    {cle_groupe === 'SYSTEME' && (
                      <a
                        href={obtenir_url_admin_django(langue_active)}
                        onClick={gerer_ouverture_admin}
                        title={barre_laterale_reduite ? t_ui('Django Admin') : undefined}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 border border-transparent transition-colors duration-150 ${
                          barre_laterale_reduite ? 'justify-center' : ''
                        }`}
                      >
                        <ExternalLink className="w-4 h-4 shrink-0" />
                        {!barre_laterale_reduite && (
                          <span className="flex-1 text-left truncate">{t_ui('Django Admin')}</span>
                        )}
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          : groupes.map((cle_groupe) => {
              const elements_groupe = elements_nav.filter(
                (element) => element.groupe === cle_groupe
              );
              if (elements_groupe.length === 0) return null;

              return (
                <div key={cle_groupe}>
                  {!barre_laterale_reduite && (
                    <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {trad.groupes[cle_groupe] ?? libelles_groupes[cle_groupe]}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {elements_groupe.map((element) => {
                      const Icone = CARTE_ICONES[element.nom_icone];
                      const est_active = route_active === element.id;
                      const libelle_traduit = trad.routes[element.id] ?? element.libelle;
                      return (
                        <button
                          key={element.id}
                          type="button"
                          onClick={() => gerer_navigation(element.id)}
                          title={barre_laterale_reduite ? libelle_traduit : undefined}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                            barre_laterale_reduite ? 'justify-center' : ''
                          } ${
                            est_active
                              ? theme_etab.nav_active
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                          }`}
                        >
                          <Icone className="w-4 h-4 shrink-0" />
                          {!barre_laterale_reduite && (
                            <span className="flex-1 text-left truncate">{libelle_traduit}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
      </nav>

      {/* Raccourcis essentiels du bas : Mon profil, Centre d'aide, Installer l'application (PWA), Déconnexion */}
      {!barre_laterale_reduite ? (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs space-y-2">
          <BoutonInstallationPwa
            variante="secondaire"
            taille="sm"
            toujours_libelle
            className="w-full justify-center"
          />

          <button
            type="button"
            onClick={() => gerer_navigation('profil')}
            className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg transition-colors text-left cursor-pointer ${
              route_active === 'profil'
                ? 'bg-slate-100 dark:bg-slate-800'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
            }`}
          >
            <AvatarUtilisateur utilisateur={utilisateur_actif} taille="sm" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                {utilisateur_actif.nom_complet}
              </div>
              <div className="text-slate-400 dark:text-slate-500 text-[11px] truncate">
                {t_ui('Mon profil')} ·{' '}
                {en_mode_plateforme
                  ? t_ui('Super-Admin')
                  : obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type)}
              </div>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => definir_modale_aide_ouverte(true)}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t_ui("Centre d'aide")}</span>
            </button>
            <button
              type="button"
              onClick={() => definir_confirmation_deconnexion_ouverte(true)}
              title={t_ui('Fermer la session et se déconnecter')}
              className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t_ui('Déconnexion')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-2 border-t border-slate-200 dark:border-slate-800 flex flex-col items-center gap-1.5">
          <BoutonInstallationPwa variante="fantome" icone_uniquement className="w-full" />
          <button
            type="button"
            onClick={() => gerer_navigation('profil')}
            title={t_ui('Mon profil')}
            aria-label={t_ui('Mon profil')}
            className={`w-full flex items-center justify-center p-1.5 rounded-lg transition-colors cursor-pointer ${
              route_active === 'profil'
                ? 'bg-slate-100 dark:bg-slate-800'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AvatarUtilisateur utilisateur={utilisateur_actif} taille="sm" />
          </button>
          <button
            type="button"
            onClick={() => definir_modale_aide_ouverte(true)}
            title={t_ui("Centre d'aide")}
            aria-label={t_ui("Centre d'aide")}
            className="w-full flex items-center justify-center p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => definir_confirmation_deconnexion_ouverte(true)}
            title={t_ui('Se déconnecter')}
            aria-label={t_ui('Se déconnecter')}
            className="w-full flex items-center justify-center p-2 rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-200 ${
          barre_laterale_reduite ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{contenu_barre}</div>
      </aside>

      <ModaleConfirmationAction
        ouverte={confirmation_deconnexion_ouverte}
        sur_fermeture={() => definir_confirmation_deconnexion_ouverte(false)}
        sur_confirmation={deconnecter}
        tonalite="avertissement"
        icone="deconnexion"
        titre={t_ui('Confirmer la déconnexion')}
        sous_titre={t_ui('Session {p0}', { p0: configuration_plateforme.nom_plateforme })}
        description={t_ui(
          'Vous êtes sur le point de fermer votre session active et de revenir vers l’accueil public de la plateforme.'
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
          'Vérifiez que vos saisies ou formulaires en cours ont bien été enregistrés avant de quitter.'
        )}
        libelle_confirmation={t_ui('Oui, me déconnecter')}
        libelle_annulation={t_ui('Rester connecté')}
      />
    </>
  );
};
