import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import { DonPlateforme } from '../../modeles/erp';
import {
  enregistrer_don_plateforme_api,
  est_mode_backend_actif,
  lister_mes_dons_plateforme_api,
} from '../../services/client_api_django';
import { Modale } from '../interface/Modale';
import { PanneauPaiementSaas } from './PanneauPaiementSaas';

const MONTANTS_DON_SUGGERES = [10, 25, 50, 100];

export const ModaleDon: React.FC = () => {
  const { locale } = utiliserTraduction();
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
  const [historique_dons, definir_historique_dons] = useState<DonPlateforme[]>([]);
  const [chargement_historique, definir_chargement_historique] = useState(false);
  const [erreur_historique, definir_erreur_historique] = useState<string | null>(null);
  const requete_historique_ref = useRef(0);

  useEffect(() => {
    if (modale_don_ouverte && est_authentifie) {
      definir_donateur_nom((precedent) => precedent || utilisateur_actif.nom_complet || '');
      definir_donateur_courriel((precedent) => precedent || utilisateur_actif.courriel || '');
    }
  }, [modale_don_ouverte, est_authentifie, utilisateur_actif.nom_complet, utilisateur_actif.courriel]);

  const actualiser_historique = useCallback(async () => {
    const id_requete = ++requete_historique_ref.current;
    definir_historique_dons([]);
    definir_erreur_historique(null);
    if (!est_authentifie) {
      definir_chargement_historique(false);
      return;
    }
    if (!est_mode_backend_actif()) {
      definir_erreur_historique(
        t_ui("L’historique de vos dons nécessite une connexion au serveur.")
      );
      definir_chargement_historique(false);
      return;
    }

    definir_chargement_historique(true);
    try {
      const dons = await lister_mes_dons_plateforme_api();
      if (id_requete === requete_historique_ref.current) {
        definir_historique_dons(dons);
      }
    } catch (erreur) {
      if (id_requete === requete_historique_ref.current) {
        definir_erreur_historique(
          erreur instanceof Error
            ? erreur.message
            : t_ui("Impossible de charger votre historique de dons.")
        );
      }
    } finally {
      if (id_requete === requete_historique_ref.current) {
        definir_chargement_historique(false);
      }
    }
  }, [est_authentifie, utilisateur_actif.id]);

  useEffect(() => {
    if (modale_don_ouverte) {
      void actualiser_historique();
    } else {
      requete_historique_ref.current += 1;
    }
    return () => {
      requete_historique_ref.current += 1;
    };
  }, [modale_don_ouverte, actualiser_historique]);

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
          sur_confirmer={async ({ moyen, reference, simuler_confirmation, recu }) => {
            try {
              const don = await enregistrer_don_plateforme_api({
                nom_donateur: recu.payeur_nom,
                courriel_donateur: recu.payeur_detail || '',
                libelle_objet: recu.libelle_objet,
                moyen_paiement: moyen.id,
                reference_transaction: reference,
                montant_usd: recu.montant_usd,
                montant_converti: recu.montant_converti,
                devise: moyen.devise,
                taux_change_usd: moyen.taux_usd,
                simuler_confirmation,
              });
              requete_historique_ref.current += 1;
              definir_chargement_historique(false);
              if (est_authentifie) {
                definir_historique_dons((precedent) => [
                  don,
                  ...precedent.filter((element) => element.id !== don.id),
                ]);
              }
              ajouter_toast({
                variante: simuler_confirmation ? 'info' : 'success',
                titre: simuler_confirmation
                  ? t_ui("Don de test enregistré")
                  : t_ui("Référence de don enregistrée"),
                description: `${moyen.nom} · ${recu.montant_formate} · ${reference}`,
              });
              return recu;
            } catch (erreur) {
              ajouter_toast({
                variante: 'error',
                titre: t_ui("Enregistrement du don impossible"),
                description:
                  erreur instanceof Error
                    ? erreur.message
                    : t_ui("Impossible de transmettre le don au serveur."),
              });
              return false;
            }
          }}
        />

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              {t_ui("Historique de mes dons")}
            </h3>
            {est_authentifie && (
              <button
                type="button"
                onClick={() => void actualiser_historique()}
                disabled={chargement_historique}
                className="text-[11px] font-semibold text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
              >
                {t_ui("Actualiser")}
              </button>
            )}
          </div>
          {!est_authentifie ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t_ui("Connectez-vous pour consulter l’historique de vos dons.")}
            </p>
          ) : erreur_historique ? (
            <p role="alert" className="text-[11px] text-amber-700 dark:text-amber-300">
              {erreur_historique}
            </p>
          ) : chargement_historique ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t_ui("Chargement de votre historique…")}
            </p>
          ) : historique_dons.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t_ui("Vous n’avez pas encore de don enregistré.")}
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {historique_dons.map((don) => (
                <div key={don.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {don.reference_transaction}
                    </div>
                    {don.libelle_objet && (
                      <div className="max-w-[18rem] truncate text-[10px] text-slate-500 dark:text-slate-400">
                        {don.libelle_objet}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {don.moyen_paiement} · {new Date(don.cree_le).toLocaleString(locale)}
                      {don.mode_test ? ` · ${t_ui("TEST")}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {Number(don.montant_converti).toLocaleString(locale, {
                        style: 'currency',
                        currency: don.devise,
                      })}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {Number(don.montant_usd).toLocaleString(locale, {
                        style: 'currency',
                        currency: 'USD',
                      })}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {don.statut === 'VALIDE'
                        ? t_ui("Validé")
                        : don.statut === 'REFUSE'
                          ? t_ui("Refusé")
                          : t_ui("En attente de vérification")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </Modale>
  );
};
