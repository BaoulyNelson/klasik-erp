import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { DonneesRecuPaiementSaas } from '../../configuration/paiements_saas';
import { utiliserErp } from '../../contexte/ContexteErp';
import { Modale } from '../interface/Modale';
import { PanneauPaiementSaas } from './PanneauPaiementSaas';

const MONTANTS_DON_SUGGERES = [10, 25, 50, 100];

export const ModaleDon: React.FC = () => {
  utiliserTraduction();
  const {
    modale_don_ouverte,
    definir_modale_don_ouverte,
    configuration_plateforme,
    utilisateur_actif,
    est_authentifie,
    ajouter_toast,
  } = utiliserErp();

  const [montant_usd, definir_montant_usd] = useState<number>(25);
  const [donateur_nom, definir_donateur_nom] = useState<string>('');
  const [donateur_courriel, definir_donateur_courriel] = useState<string>('');
  const [message_soutien, definir_message_soutien] = useState<string>('');

  useEffect(() => {
    if (modale_don_ouverte && est_authentifie) {
      definir_donateur_nom((precedent) => precedent || utilisateur_actif.nom_complet || '');
      definir_donateur_courriel((precedent) => precedent || utilisateur_actif.courriel || '');
    }
  }, [modale_don_ouverte, est_authentifie, utilisateur_actif.nom_complet, utilisateur_actif.courriel]);

  const montant_valide = Number.isFinite(montant_usd) && montant_usd >= 1 ? Number(montant_usd.toFixed(2)) : 0;

  return (
    <Modale
      ouverte={modale_don_ouverte}
      sur_fermeture={() => definir_modale_don_ouverte(false)}
      titre={t_ui("Soutenir la plateforme & Faire un don")}
      sous_titre={`${configuration_plateforme.nom_plateforme} · ${t_ui("Contribution volontaire multi-devises")}`}
      classe_largeur_max="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/20 p-3.5 flex items-start gap-3">
          <Heart className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            {t_ui("Votre contribution soutient le développement continu de l’infrastructure éducative, l’hébergement sécurisé et l’accès gratuit pour les écoles pilotes. Choisissez un paiement instantané en USD ou un transfert local ci-dessous.")}
          </p>
        </div>

        {/* Sélection du montant en USD */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3.5">
          <div className="space-y-2">
            <label className="block font-semibold text-slate-900 dark:text-slate-100">
              {t_ui("Montant du don (USD)")} *
            </label>
            <div className="flex flex-wrap gap-2">
              {MONTANTS_DON_SUGGERES.map((preset) => {
                const actif = Math.abs(montant_usd - preset) < 0.01;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => definir_montant_usd(preset)}
                    className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      actif
                        ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    ${preset} USD
                  </button>
                );
              })}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  step="1"
                  aria-label={t_ui("Montant personnalisé en USD")}
                  value={montant_usd || ''}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    definir_montant_usd(Number.isFinite(val) ? Math.max(0, val) : 0);
                  }}
                  className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  USD
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t_ui("Nom / Organisation (optionnel)")}
              </label>
              <input
                type="text"
                value={donateur_nom}
                onChange={(e) => definir_donateur_nom(e.target.value)}
                placeholder={t_ui("Ex. Baouly Nelson / Fondation...")}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t_ui("Courriel pour le reçu (optionnel)")}
              </label>
              <input
                type="email"
                value={donateur_courriel}
                onChange={(e) => definir_donateur_courriel(e.target.value)}
                placeholder="contact@exemple.org"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t_ui("Message de soutien (optionnel)")}
              </label>
              <input
                type="text"
                value={message_soutien}
                onChange={(e) => definir_message_soutien(e.target.value)}
                placeholder={t_ui("Note affichée sur votre reçu de don...")}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Panneau unifié : 4 canaux instantanés + 7 canaux locaux, logos officiels, coordonnées copiables & reçu */}
        <PanneauPaiementSaas
          type_operation_recu="DON"
          inclure_paiement_instantane
          titre_objet={
            message_soutien.trim()
              ? `${t_ui("Don de soutien")} — ${message_soutien.trim()}`
              : t_ui("Don de soutien à la plateforme")
          }
          montant_usd={montant_valide}
          payeur_nom={donateur_nom.trim() || t_ui("Contributeur solidaire")}
          payeur_detail={donateur_courriel.trim() || undefined}
          nom_plateforme={configuration_plateforme.nom_plateforme}
          libelle_bouton_soumission={t_ui("Enregistrer ma contribution")}
          sur_continuer_instantane={({ moyen, montant_usd: montant }) => {
            ajouter_toast({
              variante: 'info',
              titre: t_ui("Passerelle de paiement en ligne requise"),
              description: t_ui(
                "Le canal {p0} ({p1} USD) nécessite l’activation de la passerelle serveur (Stripe / PayPal). Vous pouvez aussi choisir un transfert Mobile Money ou bancaire ci-dessous.",
                { p0: t_ui(moyen.nom), p1: montant.toFixed(2) }
              ),
            });
          }}
          sur_confirmer={({ moyen, reference, simuler_confirmation, recu }): DonneesRecuPaiementSaas => {
            ajouter_toast({
              variante: simuler_confirmation ? 'success' : 'info',
              titre: simuler_confirmation
                ? t_ui("Contribution simulée confirmée")
                : t_ui("Référence de don enregistrée"),
              description: `${moyen.nom} · ${recu.montant_formate} · ${reference}`,
            });
            return recu;
          }}
        />
      </div>
    </Modale>
  );
};
