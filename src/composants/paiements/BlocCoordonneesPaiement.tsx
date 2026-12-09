import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  COORDONNEES_PAIEMENT_OFFICIELLES,
  CoordonneePaiementOfficielle,
  DefinitionMoyenPaiementSaas,
} from '../../configuration/paiements_saas';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';

interface ProprietesBlocCoordonneesPaiement {
  moyen_selectionne?: DefinitionMoyenPaiementSaas;
  compact?: boolean;
}

async function copier_texte_presse_papier(texte: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texte);
      return true;
    }
  } catch {
    // repli execCommand
  }
  try {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(zone);
    return ok;
  } catch {
    return false;
  }
}

export const BlocCoordonneesPaiement: React.FC<ProprietesBlocCoordonneesPaiement> = ({
  moyen_selectionne,
  compact = false,
}) => {
  utiliserTraduction();
  const [id_copie, definir_id_copie] = useState<string | null>(null);

  const gerer_copie = async (coord: CoordonneePaiementOfficielle) => {
    const ok = await copier_texte_presse_papier(coord.valeur_copier);
    if (ok) {
      definir_id_copie(coord.id);
      window.setTimeout(() => {
        definir_id_copie((actuel) => (actuel === coord.id ? null : actuel));
      }, 2200);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 overflow-hidden">
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          {t_ui("Coordonnées officielles de transfert (copie en 1 clic)")}
        </span>
        {moyen_selectionne && (
          <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 truncate">
            {moyen_selectionne.nom}
          </span>
        )}
      </div>

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
        {COORDONNEES_PAIEMENT_OFFICIELLES.map((coord) => {
          const est_actif =
            moyen_selectionne &&
            (coord.id === moyen_selectionne.id_coordonnee_principale ||
              coord.moyens_lies.includes(moyen_selectionne.id));
          const est_copie = id_copie === coord.id;

          return (
            <div
              key={coord.id}
              className={`px-3.5 ${compact ? 'py-2' : 'py-2.5'} flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors ${
                est_actif
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                  : 'bg-white/70 dark:bg-slate-900/40'
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {coord.libelle} :
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 select-all">
                    {coord.valeur_principale}
                  </span>
                  {est_actif && (
                    <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                      · {t_ui("Sélectionné")}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {t_ui("Titulaire :")} <span className="font-medium text-slate-800 dark:text-slate-200">{coord.titulaire}</span>
                  {coord.localisation ? `, ${coord.localisation}` : ''}
                  {coord.telephone && coord.telephone !== coord.valeur_principale
                    ? ` — ${t_ui("Tél :")} ${coord.telephone}`
                    : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void gerer_copie(coord)}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  est_copie
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {est_copie ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{t_ui("Copié !")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t_ui("Copier")}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
