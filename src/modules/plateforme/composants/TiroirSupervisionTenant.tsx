import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Layers,
  Lock,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { BadgeTypeEtablissement } from '../../../composants/interface/BadgeTypeEtablissement';
import { Bouton } from '../../../composants/interface/Bouton';
import { LogoEtablissement } from '../../../composants/interface/LogoEtablissement';
import { Modale } from '../../../composants/interface/Modale';
import {
  formater_statut_abonnement_saas,
  obtenir_definition_forfait,
  resoudre_statut_abonnement_saas,
} from '../../../configuration/forfaits_saas';
import { t_ui, utiliserTraduction } from '../../../configuration/internationalisation';
import { utiliserErp } from '../../../contexte/ContexteErp';
import { ConfigurationEtablissement, SessionSupportExceptionnel } from '../../../modeles/erp';
import {
  demander_session_support_api,
  est_mode_backend_actif,
  revoquer_session_support_plateforme_api,
} from '../../../services/client_api_django';

interface ProprietesTiroirSupervisionTenant {
  etablissement: ConfigurationEtablissement | null;
  sur_fermeture: () => void;
  sessions_support: SessionSupportExceptionnel[];
  sur_sessions_mises_a_jour: (sessions: SessionSupportExceptionnel[]) => void;
  sur_ouvrir_gestion: (etab: ConfigurationEtablissement) => void;
}

export const TiroirSupervisionTenant: React.FC<ProprietesTiroirSupervisionTenant> = ({
  etablissement,
  sur_fermeture,
  sessions_support,
  sur_sessions_mises_a_jour,
  sur_ouvrir_gestion,
}) => {
  const { locale, langue } = utiliserTraduction();
  const {
    utilisateur_actif,
    configuration_plateforme,
    activer_session_support_locale,
    changer_etablissement,
    definir_route_active,
    ajouter_toast,
  } = utiliserErp();

  const [motif_support, definir_motif_support] = useState('');
  const [duree_minutes, definir_duree_minutes] = useState<number>(60);
  const [envoi_en_cours, definir_envoi_en_cours] = useState(false);

  const sessions_etab = useMemo(() => {
    if (!etablissement) return [];
    return sessions_support.filter((s) => s.id_etablissement === etablissement.id);
  }, [etablissement, sessions_support]);

  const session_active = useMemo(() => {
    const maintenant = Date.now();
    return (
      sessions_etab.find((s) => {
        if (s.statut !== 'ACTIVE') return false;
        if (s.expire_le && new Date(s.expire_le).getTime() <= maintenant) return false;
        if (est_mode_backend_actif()) {
          return (
            s.admin_support === utilisateur_actif.id ||
            s.admin_support_courriel?.toLowerCase() === utilisateur_actif.courriel.toLowerCase()
          );
        }
        return true;
      }) ?? null
    );
  }, [sessions_etab, utilisateur_actif.id, utilisateur_actif.courriel]);

  if (!etablissement) return null;

  const def_forfait = obtenir_definition_forfait(
    etablissement.offre_saas,
    langue,
    configuration_plateforme.tarifs_forfaits_usd
  );
  const quota_effectif =
    etablissement.quota_apprenants_personnalise ?? def_forfait.quota_apprenants;
  const nb_apprenants = etablissement.nombre_apprenants_total ?? 0;
  const taux_quota =
    quota_effectif && quota_effectif > 0
      ? Math.min(100, Math.round((nb_apprenants / quota_effectif) * 100))
      : 0;
  const statut_abo = resoudre_statut_abonnement_saas(etablissement);
  const est_proprietaire_direct = etablissement.id_proprietaire === utilisateur_actif.id;
  const acces_direct_autorise = !est_mode_backend_actif() || est_proprietaire_direct;

  const soumettre_demande_support = async (e: React.FormEvent) => {
    e.preventDefault();
    const motif_propre = motif_support.trim();
    if (motif_propre.length < 5) {
      ajouter_toast({
        titre: t_ui("Motif insuffisant"),
        description: t_ui("Précisez le motif de l'intervention (min. 5 caractères)."),
        variante: 'error',
      });
      return;
    }
    definir_envoi_en_cours(true);
    try {
      if (est_mode_backend_actif()) {
        const cree = await demander_session_support_api(
          etablissement.id,
          motif_propre,
          duree_minutes
        );
        sur_sessions_mises_a_jour([cree, ...sessions_support]);
        definir_motif_support('');
        ajouter_toast({
          titre: t_ui("Demande de support envoyée"),
          description: t_ui(
            "Le directeur de {p0} doit approuver l'accès temporaire depuis son espace Profil.",
            { p0: etablissement.nom_court }
          ),
          variante: 'success',
        });
      } else {
        const expire_iso = new Date(Date.now() + duree_minutes * 60000).toISOString();
        const locale_session: SessionSupportExceptionnel = {
          id: `sup-demo-${Date.now()}`,
          id_etablissement: etablissement.id,
          etablissement_nom: etablissement.nom,
          admin_support: utilisateur_actif.id,
          admin_support_courriel: utilisateur_actif.courriel,
          approuve_par: 'demo-directeur',
          approuve_par_courriel: etablissement.proprietaire_courriel || etablissement.courriel,
          motif: motif_propre,
          statut: 'ACTIVE',
          duree_minutes,
          cree_le: new Date().toISOString(),
          approuvee_le: new Date().toISOString(),
          expire_le: expire_iso,
        };
        sur_sessions_mises_a_jour([locale_session, ...sessions_support]);
        definir_motif_support('');
        ajouter_toast({
          titre: t_ui("Session support lecture seule prête (mode démo)"),
          variante: 'success',
        });
      }
    } catch (erreur) {
      ajouter_toast({
        titre: t_ui("Demande impossible"),
        description:
          erreur instanceof Error ? erreur.message : t_ui("Erreur lors de la demande d'accès."),
        variante: 'error',
      });
    } finally {
      definir_envoi_en_cours(false);
    }
  };

  const revoquer_session = async (id_session: string) => {
    try {
      if (est_mode_backend_actif()) {
        const maj = await revoquer_session_support_plateforme_api(id_session);
        sur_sessions_mises_a_jour(
          sessions_support.map((s) => (s.id === id_session ? maj : s))
        );
      } else {
        sur_sessions_mises_a_jour(
          sessions_support.map((s) =>
            s.id === id_session
              ? { ...s, statut: 'REVOQUEE', revoquee_le: new Date().toISOString() }
              : s
          )
        );
      }
      ajouter_toast({
        titre: t_ui("Session support révoquée"),
        variante: 'info',
      });
    } catch (erreur) {
      ajouter_toast({
        titre: t_ui("Révocation impossible"),
        description: erreur instanceof Error ? erreur.message : undefined,
        variante: 'error',
      });
    }
  };

  return (
    <Modale
      ouverte={Boolean(etablissement)}
      sur_fermeture={sur_fermeture}
      titre={etablissement.nom}
      sous_titre={`${etablissement.code} · ${etablissement.nom_pays} (${etablissement.ville}) · ${etablissement.fuseau_horaire}`}
      classe_largeur_max="max-w-3xl"
      pied_page={
        <>
          <Bouton
            type="button"
            variante="secondaire"
            taille="sm"
            onClick={() => {
              const cible = etablissement;
              sur_fermeture();
              sur_ouvrir_gestion(cible);
            }}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t_ui("Gérer l’établissement")}</span>
          </Bouton>
          {session_active && (
            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              onClick={() => {
                activer_session_support_locale(session_active, etablissement);
                sur_fermeture();
              }}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t_ui("Ouvrir en mode support lecture seule")}</span>
            </Bouton>
          )}
          {acces_direct_autorise && !session_active && (
            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              onClick={() => {
                changer_etablissement(etablissement.id);
                definir_route_active('tableau_de_bord');
                sur_fermeture();
              }}
            >
              <span>
                {est_proprietaire_direct
                  ? t_ui("Ouvrir mon établissement")
                  : t_ui("Ouvrir (aperçu démo)")}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Bouton>
          )}
        </>
      }
    >
      <div className="space-y-5 text-xs">
        {/* Identité & Statut */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <LogoEtablissement
              type={etablissement.type}
              code={etablissement.code}
              url_logo={etablissement.url_logo}
              nom={etablissement.nom}
              taille="moyen"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <BadgeTypeEtablissement type={etablissement.type} />
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                    etablissement.est_supprime
                      ? 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      : etablissement.statut === 'SUSPENDU'
                        ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  }`}
                >
                  {etablissement.est_supprime
                    ? t_ui("En corbeille")
                    : etablissement.statut === 'SUSPENDU'
                      ? t_ui("Suspendu")
                      : t_ui("Actif")}
                </span>
                {etablissement.organisation_nom && (
                  <span className="px-2 py-0.5 rounded text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                    {etablissement.organisation_nom}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t_ui("Tutelle : {p0} · Devise : {p1} · Année : {p2}", {
                  p0: etablissement.autorite_tutelle,
                  p1: etablissement.devise_defaut,
                  p2: etablissement.annee_academique,
                })}
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-[11px] text-slate-500">{t_ui("Progression onboarding")}</div>
            <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
              {etablissement.onboarding_progression ?? 0}%
            </div>
          </div>
        </div>

        {/* Agrégats anonymisés (zéro PII apprenant) */}
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>{t_ui("Métriques isolées (aucune donnée nominative élève/paie exposée)")}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Users className="w-3 h-3" />
                <span>{t_ui("Apprenants / Quota")}</span>
              </div>
              <div className="font-mono font-bold text-sm mt-1 tabular-nums">
                {nb_apprenants.toLocaleString(locale)} / {quota_effectif ?? '∞'}
              </div>
              {quota_effectif !== null && (
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      nb_apprenants > quota_effectif
                        ? 'bg-red-500'
                        : taux_quota >= 85
                          ? 'bg-amber-500'
                          : 'bg-indigo-600'
                    }`}
                    style={{ width: `${taux_quota}%` }}
                  />
                </div>
              )}
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Layers className="w-3 h-3" />
                <span>{t_ui("Unités & Enseignants")}</span>
              </div>
              <div className="font-mono font-bold text-sm mt-1 tabular-nums">
                {etablissement.nombre_unites_total ?? 0} · {etablissement.nombre_enseignants_total ?? 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {t_ui("{p0} module(s) annexe(s)", {
                  p0: etablissement.modules_actifs_compte ?? 0,
                })}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>{t_ui("Documents QR émis")}</span>
              </div>
              <div className="font-mono font-bold text-sm mt-1 tabular-nums">
                {(etablissement.nombre_documents_total ?? 0).toLocaleString(locale)}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {etablissement.bloquer_documents_si_impaye
                  ? t_ui("Blocage impayé actif")
                  : t_ui("Émission libre")}
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <CreditCard className="w-3 h-3" />
                <span>{t_ui("Abonnement SaaS")}</span>
              </div>
              <div className="font-semibold text-sm mt-1">{t_ui(etablissement.offre_saas)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {formater_statut_abonnement_saas(statut_abo, langue).libelle}
              </div>
            </div>
          </div>
        </div>

        {/* Contact propriétaire & Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-[11px] text-slate-400">{t_ui("Responsable / Propriétaire")}</div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {etablissement.proprietaire_nom || etablissement.nom_direction || '—'}
            </div>
            <div className="font-mono text-[11px] text-slate-500 mt-0.5">
              {etablissement.proprietaire_courriel || etablissement.courriel || '—'}
            </div>
            {etablissement.proprietaire_telephone && (
              <div className="font-mono text-[11px] text-slate-500">
                {etablissement.proprietaire_telephone}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] text-slate-400">{t_ui("Activité & Échéances")}</div>
            <div className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 space-y-0.5">
              <div>
                {t_ui("Dernière connexion direction :")}{' '}
                <span className="font-mono">
                  {etablissement.proprietaire_derniere_connexion
                    ? new Date(etablissement.proprietaire_derniere_connexion).toLocaleString(locale)
                    : '—'}
                </span>
              </div>
              {etablissement.date_fin_essai_saas && (
                <div>
                  {t_ui("Fin d'essai :")} <span className="font-mono">{etablissement.date_fin_essai_saas}</span>
                </div>
              )}
              {etablissement.date_expiration_abonnement && (
                <div>
                  {t_ui("Expiration forfait :")}{' '}
                  <span className="font-mono">{etablissement.date_expiration_abonnement}</span>
                </div>
              )}
              {etablissement.motif_statut && (
                <div className="text-amber-700 dark:text-amber-300">
                  {t_ui("Motif statut :")} {etablissement.motif_statut}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Anomalies détectées */}
        {etablissement.anomalies_detectees && etablissement.anomalies_detectees.length > 0 && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4" />
              <span>{t_ui("Alertes détectées")}</span>
            </div>
            <ul className="list-disc pl-5 text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
              {etablissement.anomalies_detectees.map((anomalie, idx) => (
                <li key={idx}>{anomalie}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Accès Support Exceptionnel Lecture Seule */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                  {t_ui("Accès support exceptionnel (lecture seule approuvé par le tenant)")}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {t_ui("Par défaut, le Super-Admin n'accède pas aux dossiers internes des établissements.")}
                </p>
              </div>
            </div>
          </div>

          {session_active ? (
            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t_ui("Session support lecture seule approuvée")}</span>
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                  {t_ui("Motif :")} {session_active.motif} ·{' '}
                  {session_active.expire_le
                    ? t_ui("Expire le {p0}", {
                        p0: new Date(session_active.expire_le).toLocaleString(locale),
                      })
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  onClick={() => void revoquer_session(session_active.id)}
                >
                  <XCircle className="w-3.5 h-3.5 text-red-500" />
                  <span>{t_ui("Révoquer")}</span>
                </Bouton>
                <Bouton
                  type="button"
                  variante="principal"
                  taille="sm"
                  onClick={() => {
                    activer_session_support_locale(session_active, etablissement);
                    sur_fermeture();
                  }}
                >
                  <span>{t_ui("Entrer")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Bouton>
              </div>
            </div>
          ) : (
            <form onSubmit={soumettre_demande_support} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-7">
                <label className="block font-medium mb-1">{t_ui("Motif d'assistance *")}</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={motif_support}
                  onChange={(e) => definir_motif_support(e.target.value)}
                  placeholder={t_ui("Ex: Diagnostic ticket #42 sur configuration barème")}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">{t_ui("Durée")}</label>
                <select
                  value={duree_minutes}
                  onChange={(e) => definir_duree_minutes(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={60}>60 min</option>
                  <option value={120}>120 min</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <Bouton
                  type="submit"
                  variante="secondaire"
                  taille="sm"
                  disabled={envoi_en_cours}
                  className="w-full"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t_ui("Demander accès")}</span>
                </Bouton>
              </div>
            </form>
          )}

          {sessions_etab.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-slate-500">
                {t_ui("Historique des demandes support ({p0})", { p0: sessions_etab.length })}
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {sessions_etab.slice(0, 6).map((s) => (
                  <div
                    key={s.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">{s.statut}</span> ·{' '}
                      <span className="text-slate-600 dark:text-slate-300 truncate">{s.motif}</span>
                      <div className="text-[10px] text-slate-400">
                        {new Date(s.cree_le).toLocaleString(locale)} · {s.duree_minutes} min
                      </div>
                    </div>
                    {(s.statut === 'EN_ATTENTE' || s.statut === 'ACTIVE') && (
                      <button
                        type="button"
                        onClick={() => void revoquer_session(s.id)}
                        className="text-red-600 hover:underline shrink-0 cursor-pointer"
                      >
                        {t_ui("Révoquer")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Contact rapide */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            {etablissement.adresse}
          </span>
          <span className="inline-flex items-center gap-1">
            <Globe className="w-3.5 h-3.5" />
            {etablissement.telephone}
          </span>
        </div>
      </div>
    </Modale>
  );
};
