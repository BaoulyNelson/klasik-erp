import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Lock,
  Sparkles,
} from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { EST_MODE_DEMO } from '../../configuration/mode_demo';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  calculer_conversion_moyen_paiement,
  CATALOGUE_MOYENS_ABONNEMENT_SAAS,
  CATALOGUE_MOYENS_EN_LIGNE_SAAS,
  CATALOGUE_MOYENS_INSTANTANES_DON,
  CATALOGUE_MOYENS_PAIEMENT_SAAS,
  DefinitionMoyenPaiementSaas,
  DonneesRecuPaiementSaas,
  generer_reference_pay,
  IdentifiantMoyenPaiementSaas,
  obtenir_moyen_paiement_saas,
  telecharger_recu_paiement,
} from '../../configuration/paiements_saas';
import { generer_cle_idempotence } from '../../services/client_api_django';
import { Bouton } from '../interface/Bouton';
import { BlocCoordonneesPaiement } from './BlocCoordonneesPaiement';
import { LogoMoyenPaiement } from './LogoMoyenPaiement';

export interface BrouillonPaiementSaas {
  moyen: DefinitionMoyenPaiementSaas;
  reference: string;
  simuler_confirmation: boolean;
  confirme: boolean;
  recu: DonneesRecuPaiementSaas | null;
}

interface ProprietesPanneauPaiementSaas {
  type_operation_recu: 'ABONNEMENT' | 'DON';
  titre_objet: string;
  montant_usd: number;
  payeur_nom: string;
  payeur_detail?: string;
  nom_plateforme?: string;
  inclure_paiement_instantane?: boolean;
  inclure_en_ligne_saas?: boolean;
  mode_creation_assistant?: boolean;
  id_moyen_initial?: IdentifiantMoyenPaiementSaas | string;
  reference_initiale?: string;
  recu_initial?: DonneesRecuPaiementSaas | null;
  desactive?: boolean;
  en_cours?: boolean;
  libelle_bouton_soumission?: string;
  sur_changement_brouillon?: (brouillon: BrouillonPaiementSaas) => void;
  sur_continuer_instantane?: (donnees: {
    moyen: DefinitionMoyenPaiementSaas;
    montant_usd: number;
    idempotency_key: string;
  }) => Promise<void> | void;
  sur_confirmer: (donnees: {
    moyen: DefinitionMoyenPaiementSaas;
    reference: string;
    simuler_confirmation: boolean;
    recu: DonneesRecuPaiementSaas;
    idempotency_key: string;
  }) => Promise<DonneesRecuPaiementSaas | boolean | void> | DonneesRecuPaiementSaas | boolean | void;
}

export const PanneauPaiementSaas: React.FC<ProprietesPanneauPaiementSaas> = ({
  type_operation_recu,
  titre_objet,
  montant_usd,
  payeur_nom,
  payeur_detail,
  nom_plateforme = 'Klasik ERP',
  inclure_paiement_instantane = false,
  inclure_en_ligne_saas = false,
  mode_creation_assistant = false,
  id_moyen_initial,
  reference_initiale = '',
  recu_initial = null,
  desactive = false,
  en_cours = false,
  libelle_bouton_soumission,
  sur_changement_brouillon,
  sur_continuer_instantane,
  sur_confirmer,
}) => {
  const { langue: langue_active, locale } = utiliserTraduction();
  const { ajouter_toast } = utiliserErp();
  const peut_simuler_dev_test = EST_MODE_DEMO || Boolean(import.meta.env.DEV);

  const resoudre_moyen_saas = (id_ou_nom?: string | null): DefinitionMoyenPaiementSaas => {
    if (inclure_en_ligne_saas && !inclure_paiement_instantane) {
      const propre = (id_ou_nom ?? '').trim().toUpperCase();
      return (
        CATALOGUE_MOYENS_ABONNEMENT_SAAS.find(
          (m) => m.id === propre || m.nom.toUpperCase() === propre
        ) ?? CATALOGUE_MOYENS_ABONNEMENT_SAAS[0]
      );
    }
    return obtenir_moyen_paiement_saas(id_ou_nom);
  };

  const [id_moyen, definir_id_moyen] = useState<IdentifiantMoyenPaiementSaas>(() => {
    if (id_moyen_initial) return resoudre_moyen_saas(id_moyen_initial).id;
    if (inclure_paiement_instantane || inclure_en_ligne_saas) return 'CARTE_BANCAIRE';
    return CATALOGUE_MOYENS_PAIEMENT_SAAS[0].id;
  });
  const [reference, definir_reference] = useState<string>(reference_initiale);
  const [simuler_confirmation, definir_simuler_confirmation] = useState<boolean>(false);
  const [recu_genere, definir_recu_genere] = useState<DonneesRecuPaiementSaas | null>(recu_initial);
  const [soumission_locale, definir_soumission_locale] = useState<boolean>(false);
  const ref_action_en_cours = useRef(false);
  const ref_cles_idempotence = useRef(new Map<string, string>());

  const obtenir_cle_idempotence = (signature: string): string => {
    const existante = ref_cles_idempotence.current.get(signature);
    if (existante) return existante;
    const nouvelle = generer_cle_idempotence();
    ref_cles_idempotence.current.set(signature, nouvelle);
    return nouvelle;
  };

  useEffect(() => {
    if (id_moyen_initial) {
      definir_id_moyen(resoudre_moyen_saas(id_moyen_initial).id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id_moyen_initial, inclure_en_ligne_saas, inclure_paiement_instantane]);

  useEffect(() => {
    if (reference_initiale && !reference) {
      definir_reference(reference_initiale);
    }
  }, [reference_initiale, reference]);

  useEffect(() => {
    definir_recu_genere(recu_initial);
  }, [recu_initial]);

  const moyen_actif = useMemo(
    () => resoudre_moyen_saas(id_moyen),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id_moyen, inclure_en_ligne_saas, inclure_paiement_instantane]
  );
  const est_canal_en_ligne_saas =
    inclure_en_ligne_saas &&
    !inclure_paiement_instantane &&
    (moyen_actif.id === 'CARTE_BANCAIRE' || moyen_actif.id === 'PAYPAL');
  const est_canal_instantane =
    (inclure_paiement_instantane && moyen_actif.categorie === 'INSTANTANE') ||
    est_canal_en_ligne_saas;
  const montant_usd_formate = `${montant_usd.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;

  const conversion_active = useMemo(
    () => calculer_conversion_moyen_paiement(montant_usd, moyen_actif, langue_active),
    [montant_usd, moyen_actif, langue_active]
  );

  const reference_normalisee = reference.trim();
  const reference_valide = reference_normalisee.length >= 4 && montant_usd > 0;
  const occupe = en_cours || soumission_locale;

  const notifier_brouillon = (
    moyen: DefinitionMoyenPaiementSaas,
    ref: string,
    simuler: boolean,
    confirme: boolean,
    recu: DonneesRecuPaiementSaas | null
  ) => {
    sur_changement_brouillon?.({
      moyen,
      reference: ref,
      simuler_confirmation: simuler,
      confirme,
      recu,
    });
  };

  const construire_recu = (
    moyen: DefinitionMoyenPaiementSaas,
    ref: string,
    simule: boolean
  ): DonneesRecuPaiementSaas => {
    const conv = calculer_conversion_moyen_paiement(montant_usd, moyen, langue_active);
    const statut_libelle = simule
      ? t_ui('Confirmé (mode dev/test)')
      : moyen.id === 'NATCASH_AGENT'
        ? t_ui("En attente d'approbation de l'agent")
        : t_ui('Référence soumise — En attente de validation');

    return {
      type_recu: type_operation_recu,
      reference_transaction: ref,
      moyen,
      montant_usd: conv.montant_usd,
      montant_converti: conv.montant_converti,
      montant_formate: conv.montant_formate,
      taux_formate: conv.taux_formate,
      coordonnees_utilisees: moyen.coordonnees_resume,
      libelle_objet: titre_objet,
      payeur_nom: payeur_nom || t_ui('Établissement / Contributeur'),
      payeur_detail,
      statut_libelle,
      date_iso: new Date().toISOString(),
      nom_plateforme,
    };
  };

  const executer_confirmation = async (mode_simule: boolean) => {
    if (desactive || occupe || ref_action_en_cours.current || montant_usd <= 0) return;

    let ref_finale = reference_normalisee;
    if (mode_simule && ref_finale.length < 4) {
      ref_finale = generer_reference_pay();
      definir_reference(ref_finale);
    }
    if (ref_finale.length < 4) return;

    definir_simuler_confirmation(mode_simule);
    ref_action_en_cours.current = true;
    definir_soumission_locale(true);
    const recu_pret = construire_recu(moyen_actif, ref_finale, mode_simule);

    try {
      const resultat = await sur_confirmer({
        moyen: moyen_actif,
        reference: ref_finale,
        simuler_confirmation: mode_simule,
        recu: recu_pret,
        idempotency_key: obtenir_cle_idempotence(
          `confirmation:${moyen_actif.id}:${ref_finale}`
        ),
      });
      if (resultat === false) return;
      const recu_final =
        resultat && typeof resultat === 'object' ? resultat : recu_pret;
      definir_recu_genere(recu_final);
      notifier_brouillon(moyen_actif, ref_finale, mode_simule, true, recu_final);
    } finally {
      ref_action_en_cours.current = false;
      definir_soumission_locale(false);
    }
  };

  const executer_continuation_instantanee = async () => {
    if (desactive || occupe || ref_action_en_cours.current || montant_usd <= 0) return;
    ref_action_en_cours.current = true;
    definir_soumission_locale(true);
    try {
      await sur_continuer_instantane?.({
        moyen: moyen_actif,
        montant_usd: Number(montant_usd.toFixed(2)),
        idempotency_key: obtenir_cle_idempotence(
          `session:${titre_objet}:${moyen_actif.id}:${montant_usd.toFixed(2)}`
        ),
      });
    } finally {
      ref_action_en_cours.current = false;
      definir_soumission_locale(false);
    }
  };

  const selectionner_moyen = (moyen: DefinitionMoyenPaiementSaas) => {
    definir_id_moyen(moyen.id);
    definir_recu_genere(null);
    notifier_brouillon(moyen, reference_normalisee, false, false, null);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Groupe 1 : Paiement instantané en ligne (USD) */}
      {inclure_paiement_instantane && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {t_ui("Paiement instantané en ligne (USD)")}
            </span>
            <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              {t_ui("Montant de base :")} {montant_usd.toFixed(2)} USD
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATALOGUE_MOYENS_INSTANTANES_DON.map((moyen) => {
              const actif = moyen.id === moyen_actif.id;
              return (
                <button
                  key={moyen.id}
                  type="button"
                  disabled={desactive || occupe}
                  onClick={() => selectionner_moyen(moyen)}
                  className={`text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer disabled:opacity-60 ${
                    actif
                      ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <LogoMoyenPaiement moyen={moyen} taille="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t_ui(moyen.nom)}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {montant_usd.toFixed(2)} USD
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {moyen.sous_titre ? t_ui(moyen.sous_titre) : t_ui("Paiement en ligne")}
                      </span>
                    </div>
                  </div>
                  {actif && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Groupe 2 : Mobile Money & virements bancaires (Haïti / USD) ou 9 canaux SaaS */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {inclure_paiement_instantane
              ? t_ui("Mobile Money & virements bancaires (Haïti / USD)")
              : inclure_en_ligne_saas
                ? t_ui("Choisissez votre moyen de paiement ({p0} canaux)", {
                    p0: CATALOGUE_MOYENS_ABONNEMENT_SAAS.length,
                  })
                : t_ui("Choisissez votre moyen de paiement (7 canaux)")}
          </span>
          {!inclure_paiement_instantane && (
            <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              {t_ui("Montant de base :")} {montant_usd_formate}
            </span>
          )}
        </div>

        {inclure_en_ligne_saas && !inclure_paiement_instantane && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATALOGUE_MOYENS_EN_LIGNE_SAAS.map((moyen) => {
              const actif = moyen.id === moyen_actif.id;
              return (
                <button
                  key={moyen.id}
                  type="button"
                  disabled={desactive || occupe}
                  onClick={() => selectionner_moyen(moyen)}
                  className={`text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer disabled:opacity-60 ${
                    actif
                      ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <LogoMoyenPaiement moyen={moyen} taille="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t_ui(moyen.nom)}
                        {moyen.sous_titre && moyen.id === 'CARTE_BANCAIRE'
                          ? ` (${t_ui(moyen.sous_titre)})`
                          : ''}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {montant_usd_formate}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">{t_ui(moyen.type_operation)}</span>
                      <span className="truncate shrink-0 font-medium text-emerald-700 dark:text-emerald-400">
                        {moyen.id === 'CARTE_BANCAIRE' ? 'Stripe' : 'PayPal'}
                      </span>
                    </div>
                  </div>
                  {actif && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CATALOGUE_MOYENS_PAIEMENT_SAAS.map((moyen) => {
            const actif = moyen.id === moyen_actif.id;
            const conv = calculer_conversion_moyen_paiement(montant_usd, moyen, langue_active);
            return (
              <button
                key={moyen.id}
                type="button"
                disabled={desactive || occupe}
                onClick={() => selectionner_moyen(moyen)}
                className={`text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer disabled:opacity-60 ${
                  actif
                    ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <LogoMoyenPaiement moyen={moyen} taille="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {moyen.nom}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                      {conv.montant_formate}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums truncate">{conv.taux_formate}</span>
                    <span className="truncate shrink-0">
                      {t_ui(moyen.type_operation)}
                    </span>
                  </div>
                </div>
                {actif && <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode instantané : masque coordonnées officielles & référence, affiche bouton « Continuer vers le paiement » */}
      {est_canal_instantane ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {est_canal_en_ligne_saas
                ? t_ui("Récapitulatif du paiement en ligne")
                : t_ui("Récapitulatif du don en ligne")}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              <Lock className="w-3 h-3" />
              <span>{t_ui("Paiement sécurisé")}</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LogoMoyenPaiement moyen={moyen_actif} taille="md" />
            <div className="min-w-0 flex-1 space-y-1 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">{t_ui("Moyen choisi")}</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {t_ui(moyen_actif.nom)}
                  {moyen_actif.sous_titre ? ` (${t_ui(moyen_actif.sous_titre)})` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">{t_ui("Montant facturé")}</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {montant_usd_formate}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                {t_ui(moyen_actif.instructions)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              disabled={desactive || occupe || montant_usd <= 0}
              onClick={() => void executer_continuation_instantanee()}
            >
              <span>
                {est_canal_en_ligne_saas
                  ? mode_creation_assistant
                    ? moyen_actif.id === 'CARTE_BANCAIRE'
                      ? t_ui("Continuer avec Stripe (à l’étape finale)")
                      : t_ui("Continuer avec PayPal (à l’étape finale)")
                    : moyen_actif.id === 'CARTE_BANCAIRE'
                      ? t_ui("Continuer vers Stripe Checkout")
                      : t_ui("Continuer vers PayPal Checkout")
                  : t_ui("Continuer vers le paiement")}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Bouton>
          </div>
        </div>
      ) : (
        <>
          {/* Instructions immédiates + Coordonnées complètes copiables */}
          <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/25 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <LogoMoyenPaiement moyen={moyen_actif} taille="sm" />
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {moyen_actif.nom} · {t_ui(moyen_actif.type_operation)}
                </span>
              </div>
              <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                {conversion_active.montant_formate}
              </span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              {t_ui(moyen_actif.instructions)}
            </p>
          </div>

          <BlocCoordonneesPaiement moyen_selectionne={moyen_actif} compact />

          {/* Référence de transaction PAY-... ou simulation dev/test */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Référence de transaction / preuve de paiement (PAY-...)")} *
              </label>
              <button
                type="button"
                disabled={desactive || occupe}
                onClick={() => {
                  const gen = generer_reference_pay();
                  definir_reference(gen);
                  definir_recu_genere(null);
                  notifier_brouillon(moyen_actif, gen, simuler_confirmation, false, null);
                }}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                {t_ui("Générer une référence PAY-...")}
              </button>
            </div>

            <input
              type="text"
              disabled={desactive || occupe}
              value={reference}
              onChange={(e) => {
                const val = e.target.value;
                definir_reference(val);
                definir_recu_genere(null);
                notifier_brouillon(moyen_actif, val.trim(), false, false, null);
              }}
              placeholder="PAY-20261209-482910"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            />
            {!reference_valide && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {t_ui("Saisissez votre référence de transaction (min. 4 caractères, ex. PAY-...) ou utilisez la confirmation simulée en mode test.")}
              </p>
            )}
          </div>

          {/* Récapitulatif avant confirmation */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Récapitulatif avant confirmation")}
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {reference_normalisee || t_ui("PAY-... en attente")}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <LogoMoyenPaiement moyen={moyen_actif} taille="md" />
              <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">{t_ui("Moyen choisi")}</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {moyen_actif.nom} · {t_ui(moyen_actif.type_operation)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">{t_ui("Taux de change appliqué")}</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {conversion_active.taux_formate}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">{t_ui("Montant exact converti")}</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {conversion_active.montant_formate}
                  </span>
                </div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 shrink-0">
                    {t_ui("Coordonnées utilisées")}
                  </span>
                  <span className="text-right font-medium text-slate-700 dark:text-slate-300">
                    {moyen_actif.coordonnees_resume}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Bouton
                type="button"
                variante="principal"
                taille="sm"
                disabled={desactive || occupe || !reference_valide}
                onClick={() => void executer_confirmation(false)}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>
                  {libelle_bouton_soumission ||
                    (moyen_actif.id === 'NATCASH_AGENT'
                      ? t_ui("Soumettre pour approbation de l'agent")
                      : t_ui("Soumettre la confirmation de paiement"))}
                </span>
              </Bouton>

              {peut_simuler_dev_test && (
                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  disabled={desactive || occupe || montant_usd <= 0}
                  onClick={() => void executer_confirmation(true)}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{t_ui("Simuler confirmation (dev/test)")}</span>
                </Bouton>
              )}
            </div>
          </div>

          {/* Reçu généré après paiement */}
          {recu_genere && (
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <LogoMoyenPaiement moyen={recu_genere.moyen} taille="md" />
                  <div className="min-w-0">
                    <div className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      {recu_genere.statut_libelle.toLowerCase().includes('attente') ? (
                        <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <span className="truncate">{t_ui("Reçu prêt")} · {recu_genere.moyen.nom}</span>
                    </div>
                    <div className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 tabular-nums">
                      {recu_genere.reference_transaction} · {recu_genere.taux_formate}
                    </div>
                  </div>
                </div>

                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  onClick={() => {
                    void telecharger_recu_paiement(recu_genere).catch((erreur: unknown) => {
                      ajouter_toast({
                        titre: t_ui("Téléchargement du reçu impossible"),
                        description: erreur instanceof Error ? erreur.message : undefined,
                        variante: 'error',
                      });
                    });
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t_ui("Télécharger le reçu")}</span>
                </Bouton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] pt-2 border-t border-emerald-200/80 dark:border-emerald-900/60 text-emerald-950 dark:text-emerald-100">
                <div>
                  <span className="text-emerald-700 dark:text-emerald-400">{t_ui("Montant réglé :")}</span>{' '}
                  <span className="font-mono font-bold tabular-nums">{recu_genere.montant_formate}</span>
                </div>
                <div>
                  <span className="text-emerald-700 dark:text-emerald-400">{t_ui("Statut :")}</span>{' '}
                  <span className="font-semibold">{recu_genere.statut_libelle}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-emerald-700 dark:text-emerald-400">{t_ui("Coordonnées :")}</span>{' '}
                  <span>{recu_genere.coordonnees_utilisees}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
