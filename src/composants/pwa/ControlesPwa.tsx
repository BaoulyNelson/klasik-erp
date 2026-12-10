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
  className?: string;
}

export const BoutonInstallationPwa: React.FC<ProprietesBoutonInstallationPwa> = ({
  variante = 'secondaire',
  taille = 'sm',
  toujours_libelle = false,
  icone_uniquement = false,
  className = '',
}) => {
  utiliserTraduction();
  const { configuration_plateforme } = utiliserErp();
  const { est_installable, est_installe, est_ios, installer } = usePWAInstall();
  const [afficher_guide_ios, definir_afficher_guide_ios] = useState(false);

  if (est_installe) return null;

  if (est_installable) {
    const libelle = t_ui("Installer l’application");
    return (
      <Bouton
        variante={variante}
        taille={taille}
        className={className}
        aria-label={icone_uniquement ? libelle : undefined}
        title={icone_uniquement ? libelle : undefined}
        onClick={() => void installer()}
      >
        <Download className={icone_uniquement ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
        {!icone_uniquement && (
          <span className={toujours_libelle ? '' : 'hidden xl:inline'}>
            {libelle}
          </span>
        )}
      </Bouton>
    );
  }

  if (est_ios) {
    const libelle_ios = t_ui("Installer (iOS)");
    return (
      <>
        <Bouton
          variante={variante}
          taille={taille}
          className={className}
          aria-label={icone_uniquement ? libelle_ios : undefined}
          title={icone_uniquement ? libelle_ios : undefined}
          onClick={() => definir_afficher_guide_ios(true)}
        >
          <Download className={icone_uniquement ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
          {!icone_uniquement && (
            <span className={toujours_libelle ? '' : 'hidden sm:inline'}>
              {libelle_ios}
            </span>
          )}
        </Bouton>
        <Modale
          ouverte={afficher_guide_ios}
          sur_fermeture={() => definir_afficher_guide_ios(false)}
          titre={t_ui("Installer {p0} sur iPhone / iPad", {
            p0: configuration_plateforme.nom_plateforme,
          })}
          classe_largeur_max="max-w-sm"
          pied_page={
            <Bouton variante="secondaire" onClick={() => definir_afficher_guide_ios(false)}>
              {t_ui("Fermer")}
            </Bouton>
          }
        >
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
        </Modale>
      </>
    );
  }

  return null;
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
