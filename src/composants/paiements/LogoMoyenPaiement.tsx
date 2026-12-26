import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Landmark, Smartphone, Wallet } from 'lucide-react';
import { DefinitionMoyenPaiementSaas } from '../../configuration/paiements_saas';

interface ProprietesLogoMoyenPaiement {
  moyen: DefinitionMoyenPaiementSaas;
  taille?: 'sm' | 'md' | 'lg';
  className?: string;
}

function construire_sources_logo(moyen: DefinitionMoyenPaiementSaas): string[] {
  const candidats: string[] = [
    `/images/payments/${moyen.fichier_logo}`,
    ...(moyen.fichiers_repli ?? []).map((f) => `/images/payments/${f}`),
    `/${moyen.fichier_logo}`,
    ...(moyen.fichiers_repli ?? []).map((f) => `/${f}`),
    `/static/images/${moyen.fichier_logo}`,
  ];
  return Array.from(new Set(candidats));
}

export const LogoMoyenPaiement: React.FC<ProprietesLogoMoyenPaiement> = ({
  moyen,
  taille = 'md',
  className = '',
}) => {
  const sources = useMemo(() => construire_sources_logo(moyen), [moyen]);
  const [source_index, definir_source_index] = useState<number>(0);

  useEffect(() => {
    definir_source_index(0);
  }, [moyen.id, moyen.fichier_logo]);

  // Hauteur uniforme 24–28px (sm=24px, md=28px) sur fond blanc propre en object-contain
  const dimensions =
    taille === 'sm'
      ? 'h-6 w-10 rounded-md px-1'
      : taille === 'lg'
        ? 'h-10 w-16 rounded-xl px-1.5 py-1'
        : 'h-7 w-12 rounded-lg px-1 py-0.5';

  const taille_icone = taille === 'sm' ? 'w-3.5 h-3.5' : taille === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  const src_courante = source_index < sources.length ? sources[source_index] : null;

  if (!src_courante) {
    const IconeRepli =
      moyen.id === 'CARTE_BANCAIRE'
        ? CreditCard
        : moyen.id === 'APPLE_PAY' || moyen.id === 'GOOGLE_PAY'
          ? Smartphone
          : moyen.id === 'PAYPAL' || moyen.id === 'MONCASH' || moyen.id === 'NATCASH_AGENT'
            ? Wallet
            : Landmark;

    return (
      <div
        title={moyen.nom}
        aria-label={moyen.nom}
        className={`${dimensions} inline-flex items-center justify-center bg-white border border-slate-200 dark:border-slate-700 text-slate-700 shrink-0 select-none ${className}`}
      >
        <IconeRepli className={taille_icone} />
      </div>
    );
  }

  return (
    <div
      className={`${dimensions} inline-flex items-center justify-center overflow-hidden bg-white border border-slate-200/90 dark:border-slate-700 shrink-0 ${className}`}
    >
      <img
        src={src_courante}
        alt={moyen.nom}
        referrerPolicy="no-referrer"
        onError={() => definir_source_index((prev) => prev + 1)}
        className="w-full h-full object-contain"
      />
    </div>
  );
};
