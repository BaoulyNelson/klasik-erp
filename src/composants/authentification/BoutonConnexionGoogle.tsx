import React, { useEffect, useRef, useState } from 'react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  est_mode_backend_actif,
  obtenir_client_id_google_api,
} from '../../services/client_api_django';
import { afficher_bouton_google } from '../../services/service_google_identity';

interface ProprietesBoutonConnexionGoogle {
  sur_credential: (credential: string) => Promise<void> | void;
  en_cours?: boolean;
  hors_ligne?: boolean;
  className?: string;
}

export const BoutonConnexionGoogle: React.FC<ProprietesBoutonConnexionGoogle> = ({
  sur_credential,
  en_cours = false,
  hors_ligne = false,
  className = '',
}) => {
  utiliserTraduction();
  const { langue_active } = utiliserErp();
  const ref_conteneur = useRef<HTMLDivElement | null>(null);
  const ref_rappel = useRef(sur_credential);
  const [gsi_pret, definir_gsi_pret] = useState(false);
  const [erreur_gsi, definir_erreur_gsi] = useState<string | null>(null);
  const connexion_google_active = est_mode_backend_actif();

  ref_rappel.current = sur_credential;

  useEffect(() => {
    const conteneur = ref_conteneur.current;
    if (!conteneur || !connexion_google_active || hors_ligne) {
      definir_gsi_pret(false);
      return;
    }

    let annule = false;
    let nettoyer_bouton: (() => void) | undefined;
    definir_erreur_gsi(null);

    const initialiser = async () => {
      try {
        const client_id = await obtenir_client_id_google_api();
        if (annule) return;
        nettoyer_bouton = await afficher_bouton_google(
          conteneur,
          client_id,
          (credential) => {
            void ref_rappel.current(credential);
          },
          langue_active
        );
        if (annule) {
          nettoyer_bouton();
        } else {
          definir_gsi_pret(true);
        }
      } catch (erreur: unknown) {
        if (!annule) {
          definir_gsi_pret(false);
          definir_erreur_gsi(
            erreur instanceof Error
              ? erreur.message
              : t_ui("Impossible de charger le service de connexion Google.")
          );
        }
      }
    };

    void initialiser();
    return () => {
      annule = true;
      nettoyer_bouton?.();
    };
  }, [connexion_google_active, hors_ligne, langue_active]);

  if (!connexion_google_active) return null;

  if (hors_ligne || erreur_gsi) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <button
          type="button"
          disabled
          className="w-full min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs font-medium opacity-65 cursor-not-allowed"
        >
          {hors_ligne
            ? t_ui("Connexion Google indisponible hors ligne")
            : t_ui("Continuer avec Google")}
        </button>
        {erreur_gsi && (
          <p className="text-[11px] text-red-600 dark:text-red-400 text-center">{erreur_gsi}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`relative w-full ${className}`}>
      <div
        ref={ref_conteneur}
        className={`w-full min-h-[40px] flex items-center justify-center transition-opacity ${
          en_cours ? 'opacity-50 pointer-events-none' : ''
        }`}
      />
      {(!gsi_pret || en_cours) && (
        <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>{en_cours ? t_ui('Connexion avec Google...') : t_ui('Chargement Google...')}</span>
        </div>
      )}
    </div>
  );
};
