import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, CreditCard } from 'lucide-react';
import { resoudre_statut_abonnement_saas } from '../../configuration/forfaits_saas';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';

const VINGT_QUATRE_HEURES_MS = 24 * 60 * 60 * 1000;
const SIX_HEURES_MS = 6 * 60 * 60 * 1000;

function parser_date_echeance(valeur?: string | null): Date | null {
  const brut = (valeur ?? '').trim();
  if (!brut) return null;
  // Si date seule YYYY-MM-DD, considérer la fin de journée locale (23:59:59)
  if (/^\d{4}-\d{2}-\d{2}$/.test(brut)) {
    const [a, m, j] = brut.split('-').map(Number);
    const d = new Date(a, (m || 1) - 1, j || 1, 23, 59, 59, 999);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(brut);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formater_compte_a_rebours(ms_restants: number): string {
  const total_secondes = Math.max(0, Math.floor(ms_restants / 1000));
  const heures = Math.floor(total_secondes / 3600);
  const minutes = Math.floor((total_secondes % 3600) / 60);
  const secondes = total_secondes % 60;
  return [heures, minutes, secondes].map((v) => String(v).padStart(2, '0')).join(':');
}

function formater_date_echeance_fr(date: Date): string {
  const jj = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const aaaa = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${jj}/${mm}/${aaaa} ${hh}:${min}`;
}

export const WidgetCompteAReboursAbonnement: React.FC = () => {
  utiliserTraduction();
  const {
    etablissement_actif,
    route_active,
    mode_affichage,
    definir_route_active,
    rafraichir_donnees_etablissement_courant,
  } = utiliserErp();

  const [replie, definir_replie] = useState<boolean>(false);
  const [maintenant_ms, definir_maintenant_ms] = useState<number>(() => Date.now());
  const ref_echeance_rafraichie = useRef<string | null>(null);

  const statut_abonnement = resoudre_statut_abonnement_saas(etablissement_actif);
  const est_essai = statut_abonnement === 'ESSAI_14J';
  const est_actif_paye = statut_abonnement === 'PAYE';
  const est_debloque = etablissement_actif.statut !== 'SUSPENDU';
  const est_contexte_etablissement =
    mode_affichage === 'espace_travail' &&
    route_active !== 'plateforme' &&
    etablissement_actif.id !== '__aucun__';

  const date_echeance = useMemo(() => {
    if (!est_contexte_etablissement || !est_debloque) return null;
    if (est_essai) return parser_date_echeance(etablissement_actif.date_fin_essai_saas);
    if (est_actif_paye) return parser_date_echeance(etablissement_actif.date_expiration_abonnement);
    return null;
  }, [
    est_contexte_etablissement,
    est_debloque,
    est_essai,
    est_actif_paye,
    etablissement_actif.date_fin_essai_saas,
    etablissement_actif.date_expiration_abonnement,
  ]);

  const echeance_ms = date_echeance ? date_echeance.getTime() : null;
  const cle_echeance =
    date_echeance && etablissement_actif.id
      ? `${etablissement_actif.id}:${echeance_ms}`
      : null;

  useEffect(() => {
    if (!echeance_ms) return;
    definir_maintenant_ms(Date.now());
    const intervalle = window.setInterval(() => {
      definir_maintenant_ms(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalle);
  }, [echeance_ms]);

  const ms_restants = echeance_ms !== null ? echeance_ms - maintenant_ms : null;

  useEffect(() => {
    if (
      ms_restants === null ||
      ms_restants > 0 ||
      !cle_echeance ||
      ref_echeance_rafraichie.current === cle_echeance
    ) {
      return;
    }
    ref_echeance_rafraichie.current = cle_echeance;
    void rafraichir_donnees_etablissement_courant(etablissement_actif.id);
  }, [ms_restants, cle_echeance, etablissement_actif.id, rafraichir_donnees_etablissement_courant]);

  if (
    !date_echeance ||
    ms_restants === null ||
    ms_restants <= 0 ||
    ms_restants > VINGT_QUATRE_HEURES_MS
  ) {
    return null;
  }

  const critique = ms_restants <= SIX_HEURES_MS;
  const chrono = formater_compte_a_rebours(ms_restants);
  const titre_widget = est_essai
    ? t_ui("Fin de l’essai")
    : t_ui("Échéance {p0}", { p0: etablissement_actif.offre_saas });
  const date_formatee = formater_date_echeance_fr(date_echeance);

  const classes_theme = critique
    ? {
        conteneur:
          'border-rose-300 dark:border-rose-800 bg-rose-50/95 dark:bg-rose-950/90 text-rose-950 dark:text-rose-100',
        point: 'bg-rose-500',
        icone: 'text-rose-600 dark:text-rose-400',
        bouton_repli: 'text-rose-700 hover:bg-rose-200/70 dark:text-rose-300 dark:hover:bg-rose-900/60',
        bouton_action:
          'bg-rose-600 hover:bg-rose-700 text-white dark:bg-rose-500 dark:hover:bg-rose-600',
      }
    : {
        conteneur:
          'border-amber-300 dark:border-amber-800 bg-amber-50/95 dark:bg-amber-950/90 text-amber-950 dark:text-amber-100',
        point: 'bg-amber-500',
        icone: 'text-amber-600 dark:text-amber-400',
        bouton_repli: 'text-amber-700 hover:bg-amber-200/70 dark:text-amber-300 dark:hover:bg-amber-900/60',
        bouton_action:
          'bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:hover:bg-amber-600',
      };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-40 no-print"
    >
      {replie ? (
        <button
          type="button"
          onClick={() => definir_replie(false)}
          title={`${titre_widget} — ${t_ui("Échéance :")} ${date_formatee}`}
          className={`inline-flex items-center gap-2 rounded-full border shadow-lg backdrop-blur-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${classes_theme.conteneur}`}
        >
          <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${classes_theme.point}`} />
          <Clock className={`w-3.5 h-3.5 shrink-0 ${classes_theme.icone}`} />
          <span className="font-mono tabular-nums">{chrono}</span>
          <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-75" />
        </button>
      ) : (
        <div
          className={`w-56 rounded-2xl border shadow-xl backdrop-blur-md p-3 space-y-2.5 ${classes_theme.conteneur}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${classes_theme.point}`} />
              <span className="text-xs font-semibold truncate">{titre_widget}</span>
            </div>
            <button
              type="button"
              onClick={() => definir_replie(true)}
              aria-label={t_ui("Réduire le compte à rebours")}
              className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${classes_theme.bouton_repli}`}
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Clock className={`w-4 h-4 shrink-0 ${classes_theme.icone}`} />
            <span className="font-mono text-xl font-bold tracking-tight tabular-nums leading-none">
              {chrono}
            </span>
          </div>

          <div className="text-[11px] opacity-85 font-medium">
            {t_ui("Échéance :")} <span className="font-mono tabular-nums">{date_formatee}</span>
          </div>

          <button
            type="button"
            onClick={() => definir_route_active('parametres')}
            className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer shadow-xs ${classes_theme.bouton_action}`}
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            <span>{t_ui("Renouveler / Gérer")}</span>
          </button>
        </div>
      )}
    </div>
  );
};
