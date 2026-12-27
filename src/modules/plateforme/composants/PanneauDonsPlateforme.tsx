import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Heart,
  RefreshCw,
} from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../../configuration/internationalisation';
import { DonPlateforme, StatutPasserellesDons } from '../../../modeles/erp';
import {
  charger_statut_passerelles_dons_api,
  est_mode_backend_actif,
  lister_dons_plateforme_api,
  obtenir_url_admin_django,
} from '../../../services/client_api_django';
import { Bouton } from '../../../composants/interface/Bouton';
import { Carte } from '../../../composants/interface/Carte';

export const PanneauDonsPlateforme: React.FC = () => {
  const { langue, locale } = utiliserTraduction();
  const [statut, definir_statut] = useState<StatutPasserellesDons | null>(null);
  const [chargement, definir_chargement] = useState<boolean>(true);
  const [erreur, definir_erreur] = useState<string | null>(null);
  const [dons, definir_dons] = useState<DonPlateforme[] | null>(null);
  const [chargement_historique, definir_chargement_historique] = useState(true);
  const [erreur_historique, definir_erreur_historique] = useState<string | null>(null);

  const verifier_passerelles = useCallback(async () => {
    definir_chargement(true);
    definir_erreur(null);
    if (!est_mode_backend_actif()) {
      definir_statut(null);
      definir_erreur(
        t_ui("API serveur non connectée : impossible d’interroger l’état en direct des passerelles Stripe et PayPal.")
      );
      definir_chargement(false);
      return;
    }
    try {
      const reponse = await charger_statut_passerelles_dons_api();
      definir_statut(reponse);
    } catch (err) {
      definir_statut(null);
      definir_erreur(
        err instanceof Error
          ? err.message
          : t_ui("Impossible de récupérer le statut des passerelles de dons depuis le serveur.")
      );
    } finally {
      definir_chargement(false);
    }
  }, []);

  const verifier_historique = useCallback(async () => {
    definir_chargement_historique(true);
    definir_erreur_historique(null);
    if (!est_mode_backend_actif()) {
      definir_dons(null);
      definir_erreur_historique(
        t_ui("L’historique des dons nécessite une connexion au serveur.")
      );
      definir_chargement_historique(false);
      return;
    }
    try {
      definir_dons(await lister_dons_plateforme_api());
    } catch (err) {
      definir_dons(null);
      definir_erreur_historique(
        err instanceof Error
          ? err.message
          : t_ui("Impossible de récupérer l’historique des dons depuis le serveur.")
      );
    } finally {
      definir_chargement_historique(false);
    }
  }, []);

  useEffect(() => {
    void verifier_passerelles();
    void verifier_historique();
  }, [verifier_passerelles, verifier_historique]);

  const url_admin_django = obtenir_url_admin_django(langue);

  return (
    <div className="space-y-4">
      {/* En-tête de section */}
      <div>
        <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
          {t_ui("Dons plateforme")}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t_ui("État en temps réel des passerelles de dons Stripe et PayPal.")}
        </p>
      </div>

      {/* Carte 1 : Passerelles de dons en ligne */}
      <Carte className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              {t_ui("Passerelles de dons en ligne")}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t_ui("Statut en direct récupéré depuis le serveur")}
            </p>
          </div>
          <Bouton
            type="button"
            variante="secondaire"
            taille="sm"
            disabled={chargement}
            onClick={() => void verifier_passerelles()}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${chargement ? 'animate-spin' : ''}`} />
            <span>{t_ui("Vérifier")}</span>
          </Bouton>
        </div>

        {erreur && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>{erreur}</span>
          </div>
        )}

        {chargement ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/40 animate-pulse p-3.5"
              />
            ))}
          </div>
        ) : statut ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Stripe */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">Stripe</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    statut.stripe.actif
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  {statut.stripe.actif ? t_ui("Actif") : t_ui("Inactif")}
                </span>
              </div>
              {statut.stripe.actif ? (
                <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <div>
                    {statut.stripe.cle_publique_configuree
                      ? t_ui("Clé publique configurée")
                      : t_ui("Clé publique manquante")}
                  </div>
                  <div>
                    {t_ui("Portefeuilles :")}{' '}
                    <span className="font-medium text-slate-800 dark:text-slate-100">
                      {statut.stripe.portefeuilles.length > 0
                        ? statut.stripe.portefeuilles.join(', ')
                        : t_ui("Carte bancaire")}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t_ui("Passerelle désactivée (variables Stripe non configurées sur le serveur).")}
                </p>
              )}
            </div>

            {/* PayPal */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">PayPal</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    statut.paypal.actif
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  {statut.paypal.actif ? t_ui("Actif") : t_ui("Inactif")}
                </span>
              </div>
              {statut.paypal.actif ? (
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {t_ui("Environnement :")}{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 uppercase">
                    {statut.paypal.environnement}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t_ui("Passerelle désactivée (identifiants PayPal non configurés sur le serveur).")}
                </p>
              )}
            </div>

            {/* Devises acceptées */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {t_ui("Devises acceptées")}
                </span>
                <Heart className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
              </div>
              {statut.devises_actives.length > 0 ? (
                <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {statut.devises_actives.join(' · ')}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t_ui("Aucune devise active")}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </Carte>

      {/* Carte 2 : Historique des dons */}
      <Carte className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
              {t_ui("Historique des dons")}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t_ui("Consultation des contributions enregistrées")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Bouton
              type="button"
              variante="secondaire"
              taille="sm"
              disabled={chargement_historique}
              onClick={() => void verifier_historique()}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${chargement_historique ? 'animate-spin' : ''}`}
              />
              <span>{t_ui("Actualiser")}</span>
            </Bouton>
            <a
              href={url_admin_django}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <span>{t_ui("Ouvrir Django Admin")}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>

        {erreur_historique ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            {erreur_historique}
          </div>
        ) : chargement_historique ? (
          <div className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/40 animate-pulse" />
        ) : dons && dons.length > 0 ? (
          <div className="max-h-[28rem] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[940px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t_ui("Date")}</th>
                  <th className="px-3 py-2 font-semibold">{t_ui("Donateur")}</th>
                  <th className="px-3 py-2 font-semibold">{t_ui("Montant")}</th>
                  <th className="px-3 py-2 font-semibold">{t_ui("Moyen")}</th>
                  <th className="px-3 py-2 font-semibold">{t_ui("Référence")}</th>
                  <th className="px-3 py-2 font-semibold">{t_ui("Statut")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dons.map((don) => (
                  <tr key={don.id} className="text-slate-700 dark:text-slate-300">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {new Date(don.cree_le).toLocaleString(locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {don.nom_donateur || don.donateur_nom_compte || t_ui("Contributeur")}
                      </div>
                      {(don.courriel_donateur || don.donateur_courriel_compte) && (
                        <div className="text-[11px] text-slate-500">
                          {don.courriel_donateur || don.donateur_courriel_compte}
                        </div>
                      )}
                      {don.mode_test && (
                        <span className="mt-1 inline-flex rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          {t_ui("TEST")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {Number(don.montant_converti).toLocaleString(locale, {
                          style: 'currency',
                          currency: don.devise,
                        })}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {Number(don.montant_usd).toLocaleString(locale, {
                          style: 'currency',
                          currency: 'USD',
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">{don.moyen_paiement}</td>
                    <td className="px-3 py-2.5 font-mono">{don.reference_transaction}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {don.statut === 'VALIDE'
                        ? t_ui("Validé")
                        : don.statut === 'REFUSE'
                          ? t_ui("Refusé")
                          : t_ui("En attente de vérification")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
            {t_ui("Aucun don enregistré pour le moment.")}
          </div>
        )}
      </Carte>
    </div>
  );
};
