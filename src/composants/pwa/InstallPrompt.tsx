import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const InstallPrompt: React.FC = () => {
  utiliserTraduction();
  const { configuration_plateforme, mode_affichage } = utiliserErp();
  const {
    est_installable,
    est_installe,
    est_ios,
    est_installation_manuelle,
    banniere_reportee,
    installer,
    reporter_banniere,
  } = usePWAInstall();
  const [guide_installation_ouvert, definir_guide_installation_ouvert] = useState(false);

  if (est_installe || banniere_reportee) return null;
  if (!est_installable && !est_ios && !est_installation_manuelle) return null;

  const position_basse = mode_affichage === 'espace_travail' ? 'bottom-20 md:bottom-5' : 'bottom-4 sm:bottom-6';
  const description_installation = est_ios && !est_installable
    ? t_ui("Appuyez sur Partager puis « Sur l’écran d’accueil ».")
    : est_installation_manuelle && !est_installable
      ? t_ui("Utilisez le menu du navigateur pour installer l’application.")
      : t_ui("Accès rapide sur Android et ordinateur, avec mode hors ligne.");

  return (
    <div
      role="region"
      aria-label={t_ui("Installer l’application")}
      className={`no-print fixed ${position_basse} left-4 z-40 max-w-xs sm:max-w-sm rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 shadow-xl p-3.5 text-slate-900 dark:text-slate-100`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <Smartphone className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-display font-bold leading-tight">
                {t_ui("Installer {p0}", { p0: configuration_plateforme.nom_plateforme })}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                {description_installation}
              </p>
            </div>
            <button
              type="button"
              onClick={reporter_banniere}
              aria-label={t_ui("Fermer")}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {guide_installation_ouvert && est_ios && !est_installable && (
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-[11px] text-slate-700 dark:text-slate-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <Share className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{t_ui("Appuyez sur Partager puis « Sur l’écran d’accueil ».")}</span>
              </div>
            </div>
          )}

          {guide_installation_ouvert && est_installation_manuelle && !est_installable && (
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-[11px] text-slate-700 dark:text-slate-200">
              {t_ui("Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».")}
            </div>
          )}

          <div className="flex items-center gap-2">
            {est_installable ? (
              <button
                type="button"
                onClick={() => void installer()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t_ui("Installer l’application")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => definir_guide_installation_ouvert((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {est_ios
                    ? t_ui("Installer (iOS)")
                    : t_ui("Voir les instructions d’installation")}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={reporter_banniere}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t_ui("Plus tard")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
