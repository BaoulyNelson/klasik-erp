import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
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

  const position_basse =
    mode_affichage === 'espace_travail' ? 'bottom-20 md:bottom-5' : 'bottom-4 sm:bottom-6';

  const source_icone = configuration_plateforme.url_logo?.trim() || '/pwa-192x192.png';

  const gerer_clic_installer = async () => {
    if (est_installable) {
      const resultat = await installer();
      if (resultat === 'unavailable') {
        definir_guide_installation_ouvert((v) => !v);
      }
      return;
    }
    definir_guide_installation_ouvert((v) => !v);
  };

  return (
    <div
      role="region"
      aria-label={t_ui("Installer l’application")}
      className={`no-print fixed ${position_basse} left-4 z-40 w-[calc(100vw-2rem)] max-w-[360px] rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 shadow-2xl p-4 text-slate-900 dark:text-slate-100`}
    >
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden">
          <img
            src={source_icone}
            alt={configuration_plateforme.nom_plateforme}
            className="w-full h-full object-contain rounded-lg"
            onError={(e) => {
              e.currentTarget.src = '/pwa-192x192.png';
            }}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-display font-bold leading-snug text-slate-900 dark:text-slate-100 truncate">
                {t_ui("Installer {p0}", { p0: configuration_plateforme.nom_plateforme })}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {t_ui("Accès rapide en fenêtre dédiée sur Android, Windows, macOS ou Linux.")}
              </p>
            </div>
            <button
              type="button"
              onClick={reporter_banniere}
              aria-label={t_ui("Fermer")}
              className="p-1 -mt-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {guide_installation_ouvert && !est_installable && (
            <div className="mt-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
              {est_ios ? (
                <div className="flex items-center gap-1.5 font-medium">
                  <Share className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t_ui("Appuyez sur Partager puis « Sur l’écran d’accueil ».")}</span>
                </div>
              ) : (
                <span>
                  {t_ui("Dans la barre d’adresse ou le menu (⋮) du navigateur, cliquez sur « Installer l’application ».")}
                </span>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void gerer_clic_installer()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{t_ui("Installer")}</span>
            </button>
            <button
              type="button"
              onClick={reporter_banniere}
              className="px-2 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              {t_ui("Plus tard")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
