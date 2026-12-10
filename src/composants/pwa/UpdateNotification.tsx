import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';

const INTERVALLE_VERIFICATION_MS = 15 * 60 * 1000;

export const UpdateNotification: React.FC = () => {
  utiliserTraduction();
  const { mode_affichage } = utiliserErp();
  const [mise_a_jour_disponible, definir_mise_a_jour_disponible] = useState(false);
  const [mise_a_jour_en_cours, definir_mise_a_jour_en_cours] = useState(false);
  const ref_update_sw = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const ref_enregistrement = useRef<ServiceWorkerRegistration | undefined>(undefined);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let minuteur_verif: number | undefined;
    let enregistrement_actif: ServiceWorkerRegistration | undefined;

    const verifier_mise_a_jour = () => {
      if (!enregistrement_actif) return;
      if (enregistrement_actif.waiting) {
        definir_mise_a_jour_disponible(true);
      }
      if (navigator.onLine) {
        enregistrement_actif.update().catch(() => {});
      }
    };

    const sur_changement_visibilite = () => {
      if (document.visibilityState === 'visible') {
        verifier_mise_a_jour();
      }
    };

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        definir_mise_a_jour_disponible(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        enregistrement_actif = registration;
        ref_enregistrement.current = registration;
        verifier_mise_a_jour();
        minuteur_verif = window.setInterval(verifier_mise_a_jour, INTERVALLE_VERIFICATION_MS);
        document.addEventListener('visibilitychange', sur_changement_visibilite);
        window.addEventListener('online', verifier_mise_a_jour);
      },
    });

    ref_update_sw.current = updateSW;

    return () => {
      if (minuteur_verif !== undefined) window.clearInterval(minuteur_verif);
      document.removeEventListener('visibilitychange', sur_changement_visibilite);
      window.removeEventListener('online', verifier_mise_a_jour);
    };
  }, []);

  if (!mise_a_jour_disponible) return null;

  const position_basse =
    mode_affichage === 'espace_travail' ? 'bottom-20 md:bottom-5' : 'bottom-4 sm:bottom-6';

  const appliquer_mise_a_jour = async () => {
    definir_mise_a_jour_en_cours(true);
    let rechargement_declenche = false;
    const recharger_page = () => {
      if (rechargement_declenche) return;
      rechargement_declenche = true;
      window.location.reload();
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', recharger_page, { once: true });
    }

    try {
      await ref_update_sw.current?.(true);
      ref_enregistrement.current?.waiting?.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(recharger_page, 2500);
    } catch {
      recharger_page();
    }
  };

  return (
    <div className={`no-print fixed ${position_basse} right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-[360px]`}>
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 flex items-start gap-3"
      >
        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <RefreshCw className={`w-4 h-4 ${mise_a_jour_en_cours ? 'animate-spin' : ''}`} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-display font-bold leading-snug">
                {t_ui("Une nouvelle version est disponible")}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {t_ui("Une mise à jour de l’application est prête à être appliquée.")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => definir_mise_a_jour_disponible(false)}
              aria-label={t_ui("Fermer")}
              className="p-1 -mt-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              disabled={mise_a_jour_en_cours}
              onClick={() => void appliquer_mise_a_jour()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${mise_a_jour_en_cours ? 'animate-spin' : ''}`} />
              <span>
                {mise_a_jour_en_cours ? t_ui("Mise à jour...") : t_ui("Mettre à jour")}
              </span>
            </button>
            <button
              type="button"
              disabled={mise_a_jour_en_cours}
              onClick={() => definir_mise_a_jour_disponible(false)}
              className="px-2 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t_ui("Plus tard")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
