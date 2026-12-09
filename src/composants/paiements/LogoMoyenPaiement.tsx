import React, { useEffect, useState } from 'react';
import { DefinitionMoyenPaiementSaas } from '../../configuration/paiements_saas';

interface ProprietesLogoMoyenPaiement {
  moyen: DefinitionMoyenPaiementSaas;
  taille?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const LogoMoyenPaiement: React.FC<ProprietesLogoMoyenPaiement> = ({
  moyen,
  taille = 'md',
  className = '',
}) => {
  const [source_index, definir_source_index] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    definir_source_index(0);
  }, [moyen.fichier_logo]);

  const dimensions =
    taille === 'sm'
      ? 'w-7 h-7 text-[10px] rounded-md'
      : taille === 'lg'
        ? 'w-12 h-12 text-sm rounded-xl'
        : 'w-9 h-9 text-xs rounded-lg';

  const sources = [
    `/static/images/${moyen.fichier_logo}`,
    `/images/${moyen.fichier_logo}`,
  ] as const;

  const src_courante =
    source_index === 0 ? sources[0] : source_index === 1 ? sources[1] : null;

  if (!src_courante) {
    return (
      <div
        title={moyen.nom}
        aria-label={moyen.nom}
        style={{ backgroundColor: moyen.couleur_badge }}
        className={`${dimensions} inline-flex items-center justify-center font-mono font-bold text-white shrink-0 select-none ${className}`}
      >
        {moyen.monogramme}
      </div>
    );
  }

  return (
    <div
      className={`${dimensions} inline-flex items-center justify-center overflow-hidden bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 shrink-0 p-1 ${className}`}
    >
      <img
        src={src_courante}
        alt={moyen.nom}
        referrerPolicy="no-referrer"
        onError={() => definir_source_index((prev) => (prev === 0 ? 1 : 2))}
        className="w-full h-full object-contain"
      />
    </div>
  );
};
