import React, { useEffect, useRef, useState } from 'react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import {
  est_mode_backend_actif,
  obtenir_configuration_google_api,
  obtenir_url_demarrage_google_api,
} from '../../services/client_api_django';

interface ProprietesBoutonConnexionGoogle {
  sur_credential?: (
    credential: string,
    flow?: 'login' | 'register' | 'invite',
    invitation_code?: string
  ) => Promise<void> | void;
  flow?: 'login' | 'register' | 'invite';
  invitation_code?: string;
  en_cours?: boolean;
  hors_ligne?: boolean;
  className?: string;
}

function IconeGoogle({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.46 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.93H1.3v3.1A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.31 14.29A7.18 7.18 0 0 1 4.94 12c0-.79.14-1.56.37-2.29v-3.1H1.3A11.99 11.99 0 0 0 0 12c0 1.93.46 3.76 1.3 5.39l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.3 6.61l4.01 3.1C6.25 6.88 8.89 4.78 12 4.78Z"
      />
    </svg>
  );
}

export const BoutonConnexionGoogle: React.FC<ProprietesBoutonConnexionGoogle> = ({
  sur_credential,
  flow = 'login',
  invitation_code = '',
  en_cours = false,
  hors_ligne = false,
  className = '',
}) => {
  utiliserTraduction();
  const [oauth_en_cours, definir_oauth_en_cours] = useState(false);
  const [erreur_oauth, definir_erreur_oauth] = useState<string | null>(null);
  const [oauth_configure, definir_oauth_configure] = useState<boolean | null>(null);
  const [client_google, definir_client_google] = useState('');
  const conteneur_gis = useRef<HTMLDivElement | null>(null);
  const connexion_google_active = est_mode_backend_actif();

  useEffect(() => {
    if (!connexion_google_active) return;
    let annule = false;
    void obtenir_configuration_google_api()
      .then((configuration) => {
        if (annule) return;
        definir_client_google(configuration.client_id);
        definir_oauth_configure(configuration.oauth_configured);
      })
      .catch(() => {
        if (!annule) definir_oauth_configure(false);
      });
    return () => {
      annule = true;
    };
  }, [connexion_google_active]);

  const charger_gis = (): Promise<void> => {
    if (typeof window === 'undefined') return Promise.reject(new Error('GIS indisponible.'));
    const google = (
      window as typeof window & {
        google?: {
          accounts?: {
            id?: {
              initialize: (options: Record<string, unknown>) => void;
              renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
            };
          };
        };
      }
    ).google;
    if (google?.accounts?.id) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existant = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existant) {
        existant.addEventListener('load', () => resolve(), { once: true });
        existant.addEventListener('error', () => reject(new Error('Chargement GIS impossible')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Chargement GIS impossible'));
      document.head.appendChild(script);
    });
  };

  const demarrer_connexion_google = () => {
    if (!connexion_google_active || hors_ligne || oauth_en_cours || en_cours) return;
    definir_erreur_oauth(null);
    definir_oauth_en_cours(true);
    if (oauth_configure === false && client_google) {
      void charger_gis()
        .then(() => {
          const google = (
            window as typeof window & {
              google?: {
                accounts?: {
                  id?: {
                    initialize: (options: Record<string, unknown>) => void;
                    renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
                  };
                };
              };
            }
          ).google;
          const gis = google?.accounts?.id;
          if (!gis || !conteneur_gis.current) throw new Error('GIS indisponible.');
          conteneur_gis.current.replaceChildren();
          gis.initialize({
            client_id: client_google,
            callback: (reponse: { credential?: string }) => {
              const credential = reponse.credential?.trim();
              definir_oauth_en_cours(false);
              if (!credential) {
                definir_erreur_oauth(t_ui("La connexion avec Google a échoué."));
                return;
              }
              void Promise.resolve(
                sur_credential?.(credential, flow, invitation_code)
              ).catch((erreur: unknown) => {
                definir_erreur_oauth(
                  erreur instanceof Error
                    ? erreur.message
                    : t_ui("La connexion avec Google a échoué.")
                );
              });
            },
          });
          gis.renderButton(conteneur_gis.current, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'rectangular',
            width: 320,
          });
          window.requestAnimationFrame(() => {
            const officiel = conteneur_gis.current?.querySelector<HTMLDivElement>(
              'div[role="button"], iframe'
            );
            if (officiel instanceof HTMLElement) officiel.click();
          });
        })
        .catch((erreur: unknown) => {
          definir_oauth_en_cours(false);
          definir_erreur_oauth(
            erreur instanceof Error
              ? erreur.message
              : t_ui("La connexion avec Google a échoué.")
          );
        });
      return;
    }
    const url_demarrage = new URL(obtenir_url_demarrage_google_api(), window.location.href);
    url_demarrage.searchParams.set('flow', flow);
    if (flow === 'invite' && invitation_code) {
      url_demarrage.searchParams.set('invitation_code', invitation_code);
    }
    window.location.assign(url_demarrage.toString());
  };

  return (
    <div className={`relative w-full space-y-1.5 ${className}`}>
      <div
        ref={conteneur_gis}
        aria-hidden="true"
        className="absolute h-px w-px overflow-hidden opacity-0 pointer-events-none"
      />
      <button
        type="button"
        onClick={demarrer_connexion_google}
        disabled={!connexion_google_active || hors_ligne || oauth_en_cours || en_cours}
        aria-label={t_ui("Continuer avec Google")}
        className={
          flow === 'register'
            ? "w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-60"
            : flow === 'invite'
              ? "inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
              : "w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-60"
        }
      >
        <IconeGoogle className={flow === 'invite' ? "w-4 h-4" : "w-4 h-4"} />
        <span className="whitespace-nowrap">
          {oauth_en_cours || en_cours
            ? t_ui("Vérification Google...")
            : t_ui("Continuer avec Google")}
        </span>
      </button>
      {!connexion_google_active ? (
        <p role="status" className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
          {t_ui("Connexion Google indisponible : backend API non configuré.")}
        </p>
      ) : hors_ligne ? (
        <p role="status" className="text-[11px] text-amber-700 dark:text-amber-300 text-center">
          {t_ui("Connexion Google indisponible hors ligne")}
        </p>
      ) : erreur_oauth ? (
        <p role="alert" className="text-[11px] text-red-600 dark:text-red-400 text-center">
          {erreur_oauth}
        </p>
      ) : null}
    </div>
  );
};
