import React, { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  utiliserTraduction();
  const navigateur_en_ligne = useOnlineStatus();
  const { hors_ligne_simule } = utiliserErp();
  const est_en_ligne = navigateur_en_ligne && !hors_ligne_simule;

  const etait_hors_ligne_ref = useRef(!est_en_ligne);
  const [afficher_retabli, definir_afficher_retabli] = useState(false);

  useEffect(() => {
    if (!est_en_ligne) {
      etait_hors_ligne_ref.current = true;
      definir_afficher_retabli(false);
      return;
    }

    if (etait_hors_ligne_ref.current) {
      etait_hors_ligne_ref.current = false;
      definir_afficher_retabli(true);
      const id = window.setTimeout(() => definir_afficher_retabli(false), 3500);
      return () => window.clearTimeout(id);
    }

    return undefined;
  }, [est_en_ligne]);

  if (est_en_ligne && !afficher_retabli) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print w-full px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b transition-colors ${
        est_en_ligne
          ? 'bg-emerald-600 text-white border-emerald-500'
          : 'bg-amber-500 text-slate-950 border-amber-600/30'
      }`}
    >
      {est_en_ligne ? (
        <>
          <Wifi className="w-3.5 h-3.5 shrink-0" />
          <span>{t_ui("Connexion rétablie")}</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t_ui("Vous êtes hors ligne. Certaines fonctionnalités sont indisponibles")}</span>
        </>
      )}
    </div>
  );
};
