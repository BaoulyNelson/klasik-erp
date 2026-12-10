import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';

const INTERVALLE_VERIFICATION_MS = 60 * 60 * 1000;

export const UpdateNotification: React.FC = () => {
  utiliserTraduction();
  const [mise_a_jour_disponible, definir_mise_a_jour_disponible] = useState(false);
  const [pret_hors_ligne, definir_pret_hors_ligne] = useState(false);
  const ref_update_sw = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let minuteur_verif: number | undefined;
    let enregistrement_actif: ServiceWorkerRegistration | undefined;

    const verifier_mise_a_jour = () => {
      if (enregistrement_actif && navigator.onLine) {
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
      onOfflineReady() {
        definir_pret_hors_ligne(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        enregistrement_actif = registration;
        minuteur_verif = window.setInterval(verifier_mise_a_jour, INTERVALLE_VERIFICATION_MS);
        document.addEventListener('visibilitychange', sur_changement_visibilite);
      },
    });

    ref_update_sw.current = updateSW;

    return () => {
      if (minuteur_verif !== undefined) window.clearInterval(minuteur_verif);
      document.removeEventListener('visibilitychange', sur_changement_visibilite);
    };
  }, []);

  useEffect(() => {
    if (!pret_hors_ligne) return;
    const id = window.setTimeout(() => definir_pret_hors_ligne(false), 5000);
    return () => window.clearTimeout(id);
  }, [pret_hors_ligne]);

  if (!mise_a_jour_disponible && !pret_hors_ligne) return null;

  return (
    <div className="no-print fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {mise_a_jour_disponible && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-slate-900 dark:bg-indigo-950 text-white border border-slate-700 dark:border-indigo-700 shadow-xl px-4 py-3 flex items-start gap-3"
        >
          <RefreshCw className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-2">
            <p className="text-xs font-semibold leading-snug">
              {t_ui("Une nouvelle version est disponible")}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void ref_update_sw.current?.(true)}
                className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {t_ui("Mettre à jour")}
              </button>
              <button
                type="button"
                onClick={() => definir_mise_a_jour_disponible(false)}
                className="px-2 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                {t_ui("Plus tard")}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => definir_mise_a_jour_disponible(false)}
            aria-label={t_ui("Fermer")}
            className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pret_hors_ligne && !mise_a_jour_disponible && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-emerald-700 text-white border border-emerald-500/40 shadow-lg px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{t_ui("Application prête pour une utilisation hors ligne")}</span>
          <button
            type="button"
            onClick={() => definir_pret_hors_ligne(false)}
            aria-label={t_ui("Fermer")}
            className="p-0.5 rounded hover:bg-emerald-600 cursor-pointer ml-auto"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
