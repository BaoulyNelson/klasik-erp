import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Save,
  Send,
  Settings,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Bouton } from '../../../composants/interface/Bouton';
import { LogoEtablissement } from '../../../composants/interface/LogoEtablissement';
import { Modale } from '../../../composants/interface/Modale';
import { obtenir_catalogue_forfaits_localise } from '../../../configuration/forfaits_saas';
import { t_ui, utiliserTraduction } from '../../../configuration/internationalisation';
import { utiliserErp } from '../../../contexte/ContexteErp';
import {
  ConfigurationEtablissement,
  FactureSaas,
  OrganisationReseau,
  PaiementSaas,
} from '../../../modeles/erp';
import {
  est_mode_backend_actif,
  modifier_etablissement_plateforme_api,
  refuser_paiement_saas_api,
  relancer_essai_etablissement_api,
  rembourser_paiement_saas_api,
  valider_paiement_saas_api,
} from '../../../services/client_api_django';

type OngletGestionTenant = 'abonnement' | 'paiements' | 'modules' | 'securite';

interface ProprietesModaleGestionEtablissement {
  etablissement: ConfigurationEtablissement | null;
  sur_fermeture: () => void;
  organisations: OrganisationReseau[];
  paiements_saas: PaiementSaas[];
  factures_saas: FactureSaas[];
  sur_etablissement_mis_a_jour: (etab: ConfigurationEtablissement) => void;
  sur_donnees_facturation_mises_a_jour: () => Promise<void> | void;
}

export const ModaleGestionEtablissement: React.FC<ProprietesModaleGestionEtablissement> = ({
  etablissement,
  sur_fermeture,
  organisations,
  paiements_saas,
  factures_saas,
  sur_etablissement_mis_a_jour,
  sur_donnees_facturation_mises_a_jour,
}) => {
  const { locale, langue } = utiliserTraduction();
  const {
    configuration_plateforme,
    devise_active,
    etablissement_actif,
    etablissements,
    mettre_a_jour_etablissement,
    basculer_statut_etablissement,
    supprimer_etablissement,
    restaurer_etablissement,
    ajouter_toast,
  } = utiliserErp();

  const [onglet, definir_onglet] = useState<OngletGestionTenant>('abonnement');
  const [enregistrement, definir_enregistrement] = useState(false);

  // Onglet Abonnement
  const [offre_saas, definir_offre_saas] =
    useState<ConfigurationEtablissement['offre_saas']>('Gratuit');
  const [statut_abonnement_saas, definir_statut_abonnement_saas] =
    useState<NonNullable<ConfigurationEtablissement['statut_abonnement_saas']>>('GRATUIT');
  const [date_expiration, definir_date_expiration] = useState('');
  const [motif_abonnement, definir_motif_abonnement] = useState('');

  // Onglet Paiements
  const [motif_paiement, definir_motif_paiement] = useState('');

  // Onglet Modules & Quotas
  const [services_actifs, definir_services_actifs] = useState({
    bibliotheque: true,
    cantine: false,
    transport: false,
    infirmerie: true,
    anciens: true,
  });
  const [bloquer_documents_si_impaye, definir_bloquer_documents] = useState(true);
  const [quota_personnalise, definir_quota_personnalise] = useState('');
  const [id_organisation, definir_id_organisation] = useState('');
  const [motif_modules, definir_motif_modules] = useState('');

  // Onglet Sécurité
  const [motif_statut, definir_motif_statut] = useState('');
  const [motif_suppression, definir_motif_suppression] = useState('');
  const [confirmation_nom, definir_confirmation_nom] = useState('');
  const [motif_restauration, definir_motif_restauration] = useState('');

  useEffect(() => {
    if (!etablissement) return;
    definir_onglet('abonnement');
    definir_offre_saas(etablissement.offre_saas);
    definir_statut_abonnement_saas(etablissement.statut_abonnement_saas ?? 'GRATUIT');
    definir_date_expiration(etablissement.date_expiration_abonnement ?? '');
    definir_motif_abonnement('');
    definir_motif_paiement('');
    definir_services_actifs({ ...etablissement.services_actifs });
    definir_bloquer_documents(Boolean(etablissement.bloquer_documents_si_impaye));
    definir_quota_personnalise(
      etablissement.quota_apprenants_personnalise != null
        ? String(etablissement.quota_apprenants_personnalise)
        : ''
    );
    definir_id_organisation(etablissement.id_organisation ?? '');
    definir_motif_modules('');
    definir_motif_statut('');
    definir_motif_suppression('');
    definir_confirmation_nom('');
    definir_motif_restauration('');
  }, [etablissement]);

  const catalogue_forfaits = useMemo(
    () =>
      obtenir_catalogue_forfaits_localise(
        langue,
        configuration_plateforme.tarifs_forfaits_usd,
        devise_active,
        etablissement_actif.taux_change_usd
      ),
    [
      langue,
      configuration_plateforme.tarifs_forfaits_usd,
      devise_active,
      etablissement_actif.taux_change_usd,
    ]
  );

  const paiements_tenant = useMemo(
    () =>
      etablissement
        ? paiements_saas.filter((p) => p.id_etablissement === etablissement.id)
        : [],
    [etablissement, paiements_saas]
  );

  const factures_tenant = useMemo(
    () =>
      etablissement
        ? factures_saas.filter((f) => f.id_etablissement === etablissement.id)
        : [],
    [etablissement, factures_saas]
  );

  if (!etablissement) return null;

  const sauvegarder_abonnement = async (e: React.FormEvent) => {
    e.preventDefault();
    const motif = motif_abonnement.trim() || 'Mise à jour forfait SaaS';
    definir_enregistrement(true);
    try {
      const payload: Record<string, unknown> = {
        offre_saas,
        statut_abonnement_saas,
        date_expiration_abonnement: date_expiration.trim() || null,
        motif,
      };
      if (est_mode_backend_actif()) {
        const maj = await modifier_etablissement_plateforme_api(etablissement.id, payload);
        sur_etablissement_mis_a_jour(maj);
      } else {
        mettre_a_jour_etablissement(etablissement.id, {
          offre_saas,
          statut_abonnement_saas,
          date_expiration_abonnement: date_expiration.trim() || null,
        });
      }
      ajouter_toast({
        titre: t_ui("Abonnement mis à jour"),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Mise à jour impossible"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_enregistrement(false);
    }
  };

  const relancer_essai = async () => {
    if (!est_mode_backend_actif()) {
      ajouter_toast({
        titre: t_ui("Relance simulée en mode autonome"),
        description: etablissement.proprietaire_courriel || etablissement.courriel,
        variante: 'info',
      });
      return;
    }
    definir_enregistrement(true);
    try {
      const res = await relancer_essai_etablissement_api(etablissement.id);
      ajouter_toast({
        titre: t_ui("Relance envoyée"),
        description: res.destinataire,
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Relance impossible"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_enregistrement(false);
    }
  };

  const traiter_paiement_saas = async (
    id_paiement: string,
    action: 'valider' | 'refuser' | 'rembourser'
  ) => {
    const motif = motif_paiement.trim();
    if ((action === 'refuser' || action === 'rembourser') && motif.length < 3) {
      ajouter_toast({
        titre: t_ui("Motif obligatoire"),
        description: t_ui("Saisissez un motif de décision avant de refuser ou rembourser."),
        variante: 'error',
      });
      return;
    }
    definir_enregistrement(true);
    try {
      if (action === 'valider') await valider_paiement_saas_api(id_paiement, motif);
      if (action === 'refuser') await refuser_paiement_saas_api(id_paiement, motif);
      if (action === 'rembourser') await rembourser_paiement_saas_api(id_paiement, motif);
      await sur_donnees_facturation_mises_a_jour();
      definir_motif_paiement('');
      ajouter_toast({
        titre: t_ui("Paiement SaaS mis à jour"),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Opération impossible"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_enregistrement(false);
    }
  };

  const sauvegarder_modules = async (e: React.FormEvent) => {
    e.preventDefault();
    const motif = motif_modules.trim() || 'Mise à jour quotas et modules';
    const quota_num =
      quota_personnalise.trim() === '' ? null : Math.max(1, Number(quota_personnalise));
    definir_enregistrement(true);
    try {
      const payload: Record<string, unknown> = {
        services_actifs,
        bloquer_documents_si_impaye,
        quota_apprenants_personnalise: quota_num,
        id_organisation: id_organisation || null,
        motif,
      };
      if (est_mode_backend_actif()) {
        const maj = await modifier_etablissement_plateforme_api(etablissement.id, payload);
        sur_etablissement_mis_a_jour(maj);
      } else {
        mettre_a_jour_etablissement(etablissement.id, {
          services_actifs,
          bloquer_documents_si_impaye,
          quota_apprenants_personnalise: quota_num,
          id_organisation: id_organisation || null,
        });
      }
      ajouter_toast({
        titre: t_ui("Modules & quotas enregistrés"),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Enregistrement impossible"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_enregistrement(false);
    }
  };

  const etabs_actifs_restants = etablissements.filter((e) => !e.est_supprime).length;

  return (
    <Modale
      ouverte={Boolean(etablissement)}
      sur_fermeture={sur_fermeture}
      titre={t_ui("Gérer : {p0}", { p0: etablissement.nom_court })}
      sous_titre={`${etablissement.nom} (${etablissement.code})`}
      classe_largeur_max="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <LogoEtablissement
              type={etablissement.type}
              code={etablissement.code}
              url_logo={etablissement.url_logo}
              nom={etablissement.nom}
              taille="petit"
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'abonnement', label: 'Abonnement' },
                  { id: 'paiements', label: `Paiements (${paiements_tenant.length})` },
                  { id: 'modules', label: 'Modules & Quotas' },
                  { id: 'securite', label: 'Action & Sécurité' },
                ] as { id: OngletGestionTenant; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => definir_onglet(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    onglet === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {t_ui(tab.label)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {onglet === 'abonnement' && (
          <form onSubmit={sauvegarder_abonnement} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">{t_ui("Forfait SaaS")}</label>
                <select
                  value={offre_saas}
                  onChange={(e) => {
                    const nouv = e.target.value as ConfigurationEtablissement['offre_saas'];
                    definir_offre_saas(nouv);
                    if (nouv === 'Gratuit') {
                      definir_statut_abonnement_saas('GRATUIT');
                    } else if (
                      statut_abonnement_saas === 'GRATUIT' ||
                      statut_abonnement_saas === 'ESSAI_14J'
                    ) {
                      definir_statut_abonnement_saas('EN_ATTENTE_PAIEMENT');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {catalogue_forfaits.map((f) => (
                    <option key={f.nom} value={f.nom}>
                      {t_ui(f.nom)} ({f.libelle_prix}/mois)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t_ui("Statut d'abonnement")}</label>
                <select
                  value={statut_abonnement_saas}
                  onChange={(e) =>
                    definir_statut_abonnement_saas(
                      e.target.value as NonNullable<
                        ConfigurationEtablissement['statut_abonnement_saas']
                      >
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="GRATUIT">{t_ui("Gratuit")}</option>
                  {(offre_saas === 'Gratuit' ||
                    etablissement.statut_abonnement_saas === 'ESSAI_14J') && (
                    <option value="ESSAI_14J" disabled={offre_saas !== 'Gratuit'}>
                      {t_ui("Essai gratuit")}
                    </option>
                  )}
                  <option value="PAYE">{t_ui("Payé / Actif")}</option>
                  <option value="EN_ATTENTE_PAIEMENT">{t_ui("En attente paiement")}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Date d'expiration de l'abonnement")}
                </label>
                <input
                  type="date"
                  value={date_expiration}
                  onChange={(e) => definir_date_expiration(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Motif de modification (journalisé)")}
                </label>
                <input
                  type="text"
                  value={motif_abonnement}
                  onChange={(e) => definir_motif_abonnement(e.target.value)}
                  placeholder={t_ui("Ex: Passage au forfait Croissance")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                disabled={enregistrement}
                onClick={() => void relancer_essai()}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t_ui("Relancer le responsable par courriel")}</span>
              </Bouton>
              <Bouton type="submit" variante="principal" taille="sm" disabled={enregistrement}>
                <Save className="w-3.5 h-3.5" />
                <span>{t_ui("Enregistrer l'abonnement")}</span>
              </Bouton>
            </div>
          </form>
        )}

        {onglet === 'paiements' && (
          <div className="space-y-4">
            {!est_mode_backend_actif() ? (
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                {t_ui("L'historique détaillé des paiements et factures SaaS est géré côté serveur Django.")}
              </div>
            ) : (
              <>
                <div>
                  <label className="block font-semibold mb-1">
                    {t_ui("Motif de décision (requis pour refus ou remboursement)")}
                  </label>
                  <input
                    type="text"
                    value={motif_paiement}
                    onChange={(e) => definir_motif_paiement(e.target.value)}
                    placeholder={t_ui("Ex: Référence Moncash vérifiée / Doublon remboursé")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="space-y-2">
                  <div className="font-semibold flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{t_ui("Paiements SaaS enregistrés ({p0})", { p0: paiements_tenant.length })}</span>
                  </div>
                  {paiements_tenant.length === 0 ? (
                    <div className="p-3 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-slate-500">
                      {t_ui("Aucun paiement SaaS enregistré pour cet établissement.")}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                      {paiements_tenant.map((p) => (
                        <div
                          key={p.id}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold">
                              {t_ui(p.offre_saas)} · ${p.montant_usd_net.toFixed(2)} USD ({p.moyen_paiement_saas})
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {t_ui("Réf.")} {p.reference_paiement} · {p.statut}
                              {p.reference_doublon_detectee && (
                                <span className="ml-2 text-amber-600 font-semibold">
                                  ⚠ {t_ui("Référence dupliquée")}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {p.statut === 'EN_ATTENTE' && (
                              <>
                                <Bouton
                                  type="button"
                                  variante="principal"
                                  taille="sm"
                                  disabled={enregistrement}
                                  onClick={() => void traiter_paiement_saas(p.id, 'valider')}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{t_ui("Valider")}</span>
                                </Bouton>
                                <Bouton
                                  type="button"
                                  variante="danger"
                                  taille="sm"
                                  disabled={enregistrement}
                                  onClick={() => void traiter_paiement_saas(p.id, 'refuser')}
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>{t_ui("Refuser")}</span>
                                </Bouton>
                              </>
                            )}
                            {p.statut === 'VALIDE' && (
                              <Bouton
                                type="button"
                                variante="secondaire"
                                taille="sm"
                                disabled={enregistrement}
                                onClick={() => void traiter_paiement_saas(p.id, 'rembourser')}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{t_ui("Rembourser")}</span>
                              </Bouton>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {factures_tenant.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-semibold">{t_ui("Factures émises ({p0})", { p0: factures_tenant.length })}</div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                      {factures_tenant.map((f) => (
                        <div key={f.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                          <div>
                            <span className="font-mono font-semibold">{f.numero_facture}</span> ·{' '}
                            {f.periode_debut} → {f.periode_fin}
                          </div>
                          <div className="font-mono font-semibold">
                            ${f.montant_usd.toFixed(2)} USD · {f.statut}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {onglet === 'modules' && (
          <form onSubmit={sauvegarder_modules} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Quota personnalisé d'apprenants (vide = forfait)")}
                </label>
                <input
                  type="number"
                  min={1}
                  value={quota_personnalise}
                  onChange={(e) => definir_quota_personnalise(e.target.value)}
                  placeholder={t_ui("Par défaut selon forfait")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Organisation / Réseau multi-campus")}
                </label>
                <select
                  value={id_organisation}
                  onChange={(e) => definir_id_organisation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">{t_ui("Établissement indépendant")}</option>
                  {organisations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.nom} ({org.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="font-semibold flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-indigo-600" />
                <span>{t_ui("Services annexes activés")}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { cle: 'bibliotheque', label: 'Bibliothèque' },
                    { cle: 'cantine', label: 'Cantine' },
                    { cle: 'transport', label: 'Transport' },
                    { cle: 'infirmerie', label: 'Infirmerie' },
                    { cle: 'anciens', label: 'Anciens / Alumni' },
                  ] as const
                ).map((srv) => (
                  <label key={srv.cle} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={services_actifs[srv.cle]}
                      onChange={(e) =>
                        definir_services_actifs((prev) => ({
                          ...prev,
                          [srv.cle]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-300"
                    />
                    <span>{t_ui(srv.label)}</span>
                  </label>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 pt-2 cursor-pointer border-t border-slate-100 dark:border-slate-800 w-full">
                <input
                  type="checkbox"
                  checked={bloquer_documents_si_impaye}
                  onChange={(e) => definir_bloquer_documents(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{t_ui("Bloquer l'émission de documents officiels si impayé")}</span>
              </label>
            </div>

            <div>
              <label className="block font-semibold mb-1">{t_ui("Motif de modification")}</label>
              <input
                type="text"
                value={motif_modules}
                onChange={(e) => definir_motif_modules(e.target.value)}
                placeholder={t_ui("Ex: Extension quota accordée par contrat")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="flex justify-end">
              <Bouton type="submit" variante="principal" taille="sm" disabled={enregistrement}>
                <Save className="w-3.5 h-3.5" />
                <span>{t_ui("Enregistrer modules & quotas")}</span>
              </Bouton>
            </div>
          </form>
        )}

        {onglet === 'securite' && (
          <div className="space-y-4">
            {/* Suspension / Réactivation avec motif obligatoire */}
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5">
              <div className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>
                  {etablissement.statut === 'SUSPENDU'
                    ? t_ui("Réactiver l'établissement")
                    : t_ui("Suspendre l'accès de l'établissement")}
                </span>
              </div>
              <input
                type="text"
                value={motif_statut}
                onChange={(e) => definir_motif_statut(e.target.value)}
                placeholder={t_ui("Motif obligatoire (min. 3 caractères)...")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="flex justify-end">
                <Bouton
                  type="button"
                  variante={etablissement.statut === 'SUSPENDU' ? 'principal' : 'secondaire'}
                  taille="sm"
                  disabled={motif_statut.trim().length < 3}
                  onClick={() => {
                    basculer_statut_etablissement(etablissement.id, motif_statut.trim());
                    sur_fermeture();
                  }}
                >
                  {etablissement.statut === 'SUSPENDU' ? (
                    <>
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>{t_ui("Réactiver l'établissement")}</span>
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                      <span>{t_ui("Suspendre l'établissement")}</span>
                    </>
                  )}
                </Bouton>
              </div>
            </div>

            {etablissement.est_supprime ? (
              <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2.5">
                <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                  {t_ui("Restaurer depuis la corbeille")}
                </div>
                {etablissement.purge_prevue_le && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t_ui("Purge prévue le {p0}", {
                      p0: new Date(etablissement.purge_prevue_le).toLocaleDateString(locale),
                    })}
                  </p>
                )}
                <input
                  type="text"
                  value={motif_restauration}
                  onChange={(e) => definir_motif_restauration(e.target.value)}
                  placeholder={t_ui("Motif de restauration (obligatoire)...")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div className="flex justify-end">
                  <Bouton
                    type="button"
                    variante="principal"
                    taille="sm"
                    disabled={motif_restauration.trim().length < 3}
                    onClick={async () => {
                      const ok = await restaurer_etablissement(
                        etablissement.id,
                        motif_restauration.trim()
                      );
                      if (ok) {
                        void sur_donnees_facturation_mises_a_jour();
                        sur_fermeture();
                      }
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t_ui("Restaurer l'établissement")}</span>
                  </Bouton>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 space-y-2.5">
                <div className="font-semibold text-red-900 dark:text-red-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{t_ui("Mise en corbeille logique (suppression réversible 30 jours)")}</span>
                </div>
                <input
                  type="text"
                  value={motif_suppression}
                  onChange={(e) => definir_motif_suppression(e.target.value)}
                  placeholder={t_ui("Motif de mise en corbeille (min. 3 caractères)...")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div>
                  <label className="block font-medium mb-1 text-red-800 dark:text-red-300">
                    {t_ui("Saisissez exactement le nom « {p0} » pour confirmer", {
                      p0: etablissement.nom,
                    })}
                  </label>
                  <input
                    type="text"
                    value={confirmation_nom}
                    onChange={(e) => definir_confirmation_nom(e.target.value)}
                    placeholder={etablissement.nom}
                    className="w-full px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div className="flex justify-end">
                  <Bouton
                    type="button"
                    variante="danger"
                    taille="sm"
                    disabled={
                      etabs_actifs_restants <= 1 ||
                      motif_suppression.trim().length < 3 ||
                      confirmation_nom.trim() !== etablissement.nom.trim()
                    }
                    onClick={async () => {
                      const ok = await supprimer_etablissement(
                        etablissement.id,
                        motif_suppression.trim(),
                        confirmation_nom.trim()
                      );
                      if (ok) {
                        void sur_donnees_facturation_mises_a_jour();
                        sur_fermeture();
                      }
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t_ui("Archiver en corbeille")}</span>
                  </Bouton>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modale>
  );
};
