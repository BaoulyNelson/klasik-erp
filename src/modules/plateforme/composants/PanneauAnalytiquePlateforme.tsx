import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  Globe,
  Info,
  Send,
  TrendingUp,
} from 'lucide-react';
import { Bouton } from '../../../composants/interface/Bouton';
import { Carte } from '../../../composants/interface/Carte';
import { t_ui, utiliserTraduction } from '../../../configuration/internationalisation';
import { utiliserErp } from '../../../contexte/ContexteErp';
import {
  ConfigurationEtablissement,
  MetriquesPlateforme,
  StatsFunnelCreation,
} from '../../../modeles/erp';
import {
  est_mode_backend_actif,
  relancer_essai_etablissement_api,
} from '../../../services/client_api_django';
import {
  convertir_devise_vers_pivot,
  formater_montant,
} from '../../../services/service_donnees';

interface ProprietesPanneauAnalytiquePlateforme {
  etablissements: ConfigurationEtablissement[];
  metriques: MetriquesPlateforme | null;
  stats_funnel: StatsFunnelCreation | null;
  sur_etablissement_relance?: () => void;
}

export const PanneauAnalytiquePlateforme: React.FC<ProprietesPanneauAnalytiquePlateforme> = ({
  etablissements,
  metriques,
  stats_funnel,
  sur_etablissement_relance,
}) => {
  const { locale } = utiliserTraduction();
  const { devise_active, etablissement_actif, ajouter_toast } = utiliserErp();
  const [relance_en_cours_id, definir_relance_en_cours_id] = useState<string | null>(null);

  const taux_usd_pivot = etablissement_actif.taux_change_usd || 132;
  const afficher_montant_usd = (montant_usd: number) =>
    formater_montant(
      convertir_devise_vers_pivot(montant_usd, 'USD', taux_usd_pivot),
      devise_active,
      taux_usd_pivot,
      locale
    );

  const repartition_offres = ['Gratuit', 'Essentiel', 'Croissance', 'Institutionnel'].map(
    (offre) => ({
      offre,
      compte: etablissements.filter((e) => !e.est_supprime && e.offre_saas === offre).length,
    })
  );

  const pays_entries = Object.entries(
    metriques?.repartition_par_pays ??
      etablissements.reduce<Record<string, number>>((acc, e) => {
        if (e.est_supprime) return acc;
        acc[e.code_pays] = (acc[e.code_pays] ?? 0) + 1;
        return acc;
      }, {})
  ).sort((a, b) => b[1] - a[1]);

  const relancer = async (id_etab: string) => {
    if (!est_mode_backend_actif()) {
      ajouter_toast({
        titre: t_ui("Relance essai simulée en mode autonome"),
        variante: 'info',
      });
      return;
    }
    definir_relance_en_cours_id(id_etab);
    try {
      const res = await relancer_essai_etablissement_api(id_etab);
      ajouter_toast({
        titre: t_ui("Relance envoyée"),
        description: res.destinataire,
        variante: 'success',
      });
      sur_etablissement_relance?.();
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Échec de l'envoi"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_relance_en_cours_id(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Indicateurs SaaS Réels : MRR / ARR / Conversion / Attrition */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Carte rembourrage="petit">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t_ui("ARR Projeté (12× MRR)")}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-display font-bold font-mono tabular-nums mt-1.5 text-slate-900 dark:text-slate-100">
            {afficher_montant_usd(metriques?.arr_usd ?? 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {t_ui("Encaissé SaaS validé : {p0}", {
              p0: afficher_montant_usd(metriques?.revenu_saas_valide_usd ?? 0),
            })}
          </div>
        </Carte>

        <Carte rembourrage="petit">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t_ui("Conversion Essai → Payé")}
            </span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-slate-900 dark:text-slate-100">
            {(metriques?.taux_conversion_essai_pct ?? 0).toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {t_ui("Attrition : {p0}%", {
              p0: (metriques?.taux_attrition_pct ?? 0).toFixed(1),
            })}
          </div>
        </Carte>

        <Carte rembourrage="petit" className="relative group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t_ui("Actifs 30 jours")}</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-slate-900 dark:text-slate-100">
            {metriques?.actifs_30_jours ?? etablissements.filter((e) => !e.est_supprime && e.statut === 'ACTIF').length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            <Info className="w-3 h-3 shrink-0" />
            <span>{t_ui("Établissements avec connexion < 30j")}</span>
          </div>
        </Carte>

        <Carte rembourrage="petit">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {t_ui("Support & Corbeille")}
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-display font-bold font-mono tabular-nums mt-1.5 text-slate-900 dark:text-slate-100">
            {metriques?.tickets_ouverts ?? 0}
            <span className="text-xs font-sans font-normal text-slate-400 ml-2">
              {t_ui("ticket(s)")}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {t_ui("{p0} accès support · {p1} en corbeille", {
              p0: metriques?.sessions_support_actives ?? 0,
              p1: metriques?.etablissements_supprimes ?? 0,
            })}
          </div>
        </Carte>
      </div>

      {metriques?.notice_saisonnalite && (
        <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <span>{metriques.notice_saisonnalite}</span>
        </div>
      )}

      {/* Répartitions + Essais expirant */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
        <Carte className="space-y-3">
          <div className="font-display font-bold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <span>{t_ui("Répartition par forfait SaaS")}</span>
          </div>
          <div className="space-y-2">
            {repartition_offres.map((item) => {
              const total = Math.max(1, etablissements.filter((e) => !e.est_supprime).length);
              const pct = Math.round((item.compte / total) * 100);
              return (
                <div key={item.offre} className="space-y-1">
                  <div className="flex justify-between">
                    <span>{t_ui(item.offre)}</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {item.compte} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Carte>

        <Carte className="space-y-3">
          <div className="font-display font-bold flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-600" />
            <span>{t_ui("Répartition par pays")}</span>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {pays_entries.map(([code, count]) => (
              <div
                key={code}
                className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <span className="font-mono font-semibold">{code}</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </Carte>

        <Carte className="space-y-3">
          <div className="font-display font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>{t_ui("Essais expirant sous 14 jours")}</span>
          </div>
          {!metriques?.essais_expirant_bientot?.length ? (
            <div className="text-slate-500 py-4 text-center">
              {t_ui("Aucun essai proche de l'expiration.")}
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {metriques.essais_expirant_bientot.map((essai) => (
                <div
                  key={essai.id}
                  className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{essai.nom}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {essai.code} · {essai.date_fin_essai_saas}
                    </div>
                  </div>
                  <Bouton
                    type="button"
                    variante="secondaire"
                    taille="sm"
                    disabled={relance_en_cours_id === essai.id}
                    onClick={() => void relancer(essai.id)}
                  >
                    <Send className="w-3 h-3" />
                    <span>{t_ui("Relancer")}</span>
                  </Bouton>
                </div>
              ))}
            </div>
          )}
        </Carte>
      </div>

      {/* Entonnoir de création d'établissement */}
      {stats_funnel && stats_funnel.par_etape.length > 0 && (
        <Carte className="space-y-3 text-xs">
          <div className="font-display font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <span>{t_ui("Entonnoir de création d'établissement (6 étapes)")}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {stats_funnel.par_etape.map((etape_stat) => (
              <div
                key={etape_stat.etape}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40"
              >
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {t_ui("Étape {p0}", { p0: etape_stat.etape })}
                </div>
                <div className="mt-1 space-y-0.5 text-[11px] font-mono tabular-nums">
                  <div>
                    {t_ui("Entrées :")} {etape_stat.entrees}
                  </div>
                  <div className="text-emerald-600">
                    {t_ui("Validées :")} {etape_stat.validations}
                  </div>
                  <div className="text-amber-600">
                    {t_ui("Abandons :")} {etape_stat.abandons}
                  </div>
                  {etape_stat.terminees > 0 && (
                    <div className="text-indigo-600 font-semibold">
                      {t_ui("Créés :")} {etape_stat.terminees}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Carte>
      )}
    </div>
  );
};
