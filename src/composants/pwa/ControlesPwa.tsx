import React, { useState } from 'react';
import { CloudOff, Download, RefreshCw, Share, Wifi, WifiOff } from 'lucide-react';
import { utiliserErp } from '../../contexte/ContexteErp';
import { Bouton } from '../interface/Bouton';
import { Modale } from '../interface/Modale';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface ProprietesBoutonInstallationPwa {
  variante?: 'principal' | 'secondaire' | 'fantome';
  taille?: 'sm' | 'md';
  toujours_libelle?: boolean;
  icone_uniquement?: boolean;
  toujours_afficher?: boolean;
  className?: string;
}

export const BoutonInstallationPwa: React.FC<ProprietesBoutonInstallationPwa> = ({
  variante = 'secondaire',
  taille = 'sm',
  toujours_libelle = false,
  icone_uniquement = false,
  toujours_afficher = false,
  className = '',
}) => {
  utiliserTraduction();
  const { configuration_plateforme } = utiliserErp();
  const { est_installable, est_installe, est_ios, installer } = usePWAInstall();
  const [afficher_guide_installation, definir_afficher_guide_installation] = useState(false);

  if (est_installe) return null;
  if (!est_installable && !est_ios && !toujours_afficher) return null;

  const libelle = est_ios ? t_ui("Installer (iOS)") : t_ui("Installer l’application");

  const classe_icone_seule =
    variante === 'principal'
      ? 'bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600'
      : variante === 'fantome'
        ? 'bg-transparent hover:bg-slate-100 text-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
        : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-100 dark:border-slate-700';

  const taille_icone_seule = taille === 'md' ? 'w-[38px] h-[38px]' : 'w-[34px] h-[34px]';

  const gerer_clic = () => {
    if (est_installable) {
      void installer();
      return;
    }
    definir_afficher_guide_installation(true);
  };

  return (
    <>
      {icone_uniquement ? (
        <button
          type="button"
          onClick={gerer_clic}
          aria-label={libelle}
          title={libelle}
          className={`inline-flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-950 ${taille_icone_seule} ${classe_icone_seule} ${className}`}
        >
          <Download className="w-4 h-4" />
        </button>
      ) : (
        <Bouton
          variante={variante}
          taille={taille}
          className={className}
          onClick={gerer_clic}
        >
          <Download className="w-3.5 h-3.5" />
          <span
            className={
              toujours_libelle ? '' : est_ios ? 'hidden sm:inline' : 'hidden xl:inline'
            }
          >
            {libelle}
          </span>
        </Bouton>
      )}

      <Modale
        ouverte={afficher_guide_installation}
        sur_fermeture={() => definir_afficher_guide_installation(false)}
        titre={
          est_ios
            ? t_ui("Installer {p0} sur iPhone / iPad", {
                p0: configuration_plateforme.nom_plateforme,
              })
            : t_ui("Installer {p0}", {
                p0: configuration_plateforme.nom_plateforme,
              })
        }
        classe_largeur_max="max-w-md"
        pied_page={
          <Bouton variante="secondaire" onClick={() => definir_afficher_guide_installation(false)}>
            {t_ui("Fermer")}
          </Bouton>
        }
      >
        {est_ios ? (
          <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal pl-4">
            <li>
              {t_ui("Appuyez sur le bouton")}{' '}
              <strong className="inline-flex items-center gap-1">
                <Share className="w-3.5 h-3.5" />
                {t_ui("Partager")}
              </strong>{' '}
              {t_ui("dans la barre Safari.")}
            </li>
            <li>
              {t_ui("Faites défiler vers le bas et choisissez")}{' '}
              <strong>{t_ui("Sur l’écran d’accueil")}</strong>.
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p>
              {t_ui(
                "Installez l’application sur votre appareil pour y accéder en fenêtre dédiée et profiter du mode hors-ligne."
              )}
            </p>
            <ul className="space-y-2 list-disc pl-4">
              <li>
                <strong>{t_ui("Ordinateur (Chrome / Edge)")} :</strong>{' '}
                {t_ui(
                  "cliquez sur l’icône d’installation dans la barre d’adresse ou ouvrez le menu ⋮ puis « Installer l’application »."
                )}
              </li>
              <li>
                <strong>{t_ui("Android (Chrome)")} :</strong>{' '}
                {t_ui(
                  "ouvrez le menu ⋮ du navigateur puis appuyez sur « Installer l’application » ou « Ajouter à l’écran d’accueil »."
                )}
              </li>
              <li>
                <strong>{t_ui("iPhone / iPad (Safari)")} :</strong>{' '}
                {t_ui("appuyez sur Partager puis sur « Sur l’écran d’accueil ».")}
              </li>
            </ul>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t_ui(
                "Astuce : si vous consultez l’application dans un aperçu intégré, ouvrez-la d’abord dans son propre onglet pour activer l’installation en un clic."
              )}
            </p>
          </div>
        )}
      </Modale>
    </>
  );
};

export const ControleSynchroHorsLigne: React.FC = () => {
  utiliserTraduction();
  const {
    navigateur_en_ligne,
    hors_ligne_simule,
    definir_hors_ligne_simule,
    file_hors_ligne,
    synchroniser_file_hors_ligne,
  } = utiliserErp();

  const effectivement_en_ligne = navigateur_en_ligne && !hors_ligne_simule;

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => definir_hors_ligne_simule(!hors_ligne_simule)}
        title={
          effectivement_en_ligne
            ? t_ui("Connexion active — Cliquer pour simuler une coupure réseau (mode hors-ligne / faible connectivité)")
            : t_ui("Mode hors-ligne actif — Cliquer pour rétablir la connexion")
        }
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          effectivement_en_ligne
            ? 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
        }`}
      >
        {effectivement_en_ligne ? (
          <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
        )}
        <span className="hidden xl:inline">
          {effectivement_en_ligne ? t_ui("En ligne") : t_ui("Hors-ligne")}
        </span>
      </button>

      {file_hors_ligne.length > 0 && (
        <button
          type="button"
          onClick={synchroniser_file_hors_ligne}
          title={t_ui("Synchroniser la file locale")}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          {effectivement_en_ligne ? (
            <RefreshCw className="w-3.5 h-3.5" />
          ) : (
            <CloudOff className="w-3.5 h-3.5" />
          )}
          <span className="font-mono tabular-nums">
            {t_ui("Synchro (")}
            {file_hors_ligne.length})
          </span>
        </button>
      )}
    </div>
  );
};
