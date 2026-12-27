import React, { useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  CreditCard,
  Database,
  Download,
  FileText,
  Flag,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Tag,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Bouton } from '../../../composants/interface/Bouton';
import { Carte } from '../../../composants/interface/Carte';
import { t_ui, utiliserTraduction } from '../../../configuration/internationalisation';
import { utiliserErp } from '../../../contexte/ContexteErp';
import {
  AnnonceGlobalePlateforme,
  AutoriteTutelleConfig,
  CodePromoSaas,
  ConfigurationEtablissement,
  FactureSaas,
  JournalAuditPlateforme,
  ModeleConfigurationType,
  OrganisationReseau,
  PaiementSaas,
  RolePlateforme,
  SantePlateforme,
  SauvegardeTenantLog,
  SessionActiveUtilisateur,
  TentativeConnexion,
  TicketSupportPlateforme,
  TypeEtablissementConfig,
  UtilisateurPlateforme,
} from '../../../modeles/erp';
import {
  changer_role_plateforme_utilisateur_api,
  creer_annonce_plateforme_api,
  creer_code_promo_api,
  creer_organisation_reseau_api,
  creer_tutelle_config_api,
  creer_type_etab_config_api,
  declencher_sauvegarde_plateforme_api,
  est_mode_backend_actif,
  mettre_a_jour_ticket_plateforme_api,
  modifier_annonce_plateforme_api,
  modifier_code_promo_api,
  refuser_paiement_saas_api,
  rembourser_paiement_saas_api,
  revoquer_session_plateforme_api,
  supprimer_annonce_plateforme_api,
  supprimer_code_promo_api,
  telecharger_export_audit_plateforme_csv_api,
  valider_paiement_saas_api,
} from '../../../services/client_api_django';

type ModePanneauGouvernance =
  | 'facturation'
  | 'gouvernance'
  | 'securite'
  | 'marque_drapeaux'
  | 'paiements'
  | 'coupons'
  | 'tickets'
  | 'annonces'
  | 'audit'
  | 'sante'
  | 'configuration';

interface ProprietesPanneauGouvernancePlateforme {
  mode: ModePanneauGouvernance;
  etablissements: ConfigurationEtablissement[];
  utilisateurs_globaux: UtilisateurPlateforme[];
  paiements_saas: PaiementSaas[];
  factures_saas: FactureSaas[];
  codes_promo: CodePromoSaas[];
  organisations: OrganisationReseau[];
  types_config: TypeEtablissementConfig[];
  tutelles_config: AutoriteTutelleConfig[];
  modeles_config: ModeleConfigurationType[];
  tickets: TicketSupportPlateforme[];
  erreur_tickets?: string | null;
  chargement_tickets?: boolean;
  annonces: AnnonceGlobalePlateforme[];
  audit_logs: JournalAuditPlateforme[];
  sauvegardes: SauvegardeTenantLog[];
  sessions_plateforme: SessionActiveUtilisateur[];
  tentatives_connexion: TentativeConnexion[];
  sante: SantePlateforme | null;
  sur_rafraichir_tout: () => Promise<void>;
}

export const PanneauGouvernancePlateforme: React.FC<ProprietesPanneauGouvernancePlateforme> = ({
  mode,
  etablissements,
  utilisateurs_globaux,
  paiements_saas,
  factures_saas,
  codes_promo,
  organisations,
  types_config,
  tutelles_config,
  modeles_config,
  tickets,
  erreur_tickets = null,
  chargement_tickets = false,
  annonces,
  audit_logs,
  sauvegardes,
  sessions_plateforme,
  tentatives_connexion,
  sante,
  sur_rafraichir_tout,
}) => {
  const { locale } = utiliserTraduction();
  const { configuration_plateforme, mettre_a_jour_configuration_plateforme, ajouter_toast } =
    utiliserErp();
  const backend = est_mode_backend_actif();

  // États formulaires Facturation / Promos
  const [motif_paiement, definir_motif_paiement] = useState('');
  const [nouveau_promo_code, definir_nouveau_promo_code] = useState('');
  const [nouveau_promo_type, definir_nouveau_promo_type] =
    useState<CodePromoSaas['type_reduction']>('POURCENTAGE');
  const [nouveau_promo_valeur, definir_nouveau_promo_valeur] = useState('20');

  // États Organisations & Catalogue
  const [org_nom, definir_org_nom] = useState('');
  const [org_code, definir_org_code] = useState('');
  const [org_pays, definir_org_pays] = useState('HT');
  const [type_code, definir_type_code] = useState('');
  const [type_libelle, definir_type_libelle] = useState('');
  const [tutelle_pays, definir_tutelle_pays] = useState('HT');
  const [tutelle_nom, definir_tutelle_nom] = useState('');
  const [tutelle_sigle, definir_tutelle_sigle] = useState('');

  // États Tickets & Annonces
  const [reponse_ticket, definir_reponse_ticket] = useState<Record<string, string>>({});
  const [annonce_titre, definir_annonce_titre] = useState('');
  const [annonce_message, definir_annonce_message] = useState('');
  const [annonce_niveau, definir_annonce_niveau] =
    useState<AnnonceGlobalePlateforme['niveau']>('INFO');

  // États Sauvegardes
  const [sauvegarde_etab_id, definir_sauvegarde_etab_id] = useState('');
  const [sauvegarde_type, definir_sauvegarde_type] =
    useState<SauvegardeTenantLog['type_operation']>('EXPORT_METADONNEES');

  // États Drapeaux & Paramètres système
  const [drapeaux, definir_drapeaux] = useState<Record<string, boolean>>(
    () => ({
      mode_hors_ligne_pwa: true,
      verification_publique_qr: true,
      connexion_google: true,
      support_exceptionnel_tenant: true,
      ...(configuration_plateforme.drapeaux_fonctionnalites ?? {}),
    })
  );
  const [duree_essai_jours, definir_duree_essai_jours] = useState<number>(
    Number(configuration_plateforme.parametres_systeme?.duree_essai_jours ?? 14)
  );
  const [retention_corbeille_jours, definir_retention_corbeille_jours] = useState<number>(
    Number(configuration_plateforme.parametres_systeme?.retention_corbeille_jours ?? 30)
  );

  const [en_cours, definir_en_cours] = useState(false);

  const executer_action = async (fn: () => Promise<void>, message_succes: string) => {
    definir_en_cours(true);
    try {
      await fn();
      await sur_rafraichir_tout();
      ajouter_toast({ titre: message_succes, variante: 'success' });
    } catch (err) {
      ajouter_toast({
        titre: t_ui("Action impossible"),
        description: err instanceof Error ? err.message : undefined,
        variante: 'error',
      });
    } finally {
      definir_en_cours(false);
    }
  };

  if (mode === 'marque_drapeaux') {
    const cles_drapeaux = Object.keys(drapeaux);
    return (
      <Carte className="space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-display font-bold">
              {t_ui("Drapeaux de fonctionnalités & Paramètres système")}
            </h3>
          </div>
          <Bouton
            type="button"
            variante="principal"
            taille="sm"
            onClick={() => {
              mettre_a_jour_configuration_plateforme({
                drapeaux_fonctionnalites: drapeaux,
                parametres_systeme: {
                  ...(configuration_plateforme.parametres_systeme ?? {}),
                  duree_essai_jours,
                  retention_corbeille_jours,
                },
              });
            }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t_ui("Enregistrer les paramètres")}</span>
          </Bouton>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cles_drapeaux.map((cle) => (
            <label
              key={cle}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
            >
              <span className="font-mono text-[11px]">{cle}</span>
              <input
                type="checkbox"
                checked={Boolean(drapeaux[cle])}
                onChange={(e) =>
                  definir_drapeaux((prev) => ({ ...prev, [cle]: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block font-semibold mb-1">
              {t_ui("Durée par défaut de l'essai gratuit (jours)")}
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={duree_essai_jours}
              onChange={(e) => definir_duree_essai_jours(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">
              {t_ui("Rétention corbeille avant purge (jours)")}
            </label>
            <input
              type="number"
              min={7}
              max={365}
              value={retention_corbeille_jours}
              onChange={(e) =>
                definir_retention_corbeille_jours(Math.max(7, Number(e.target.value)))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>
        </div>
      </Carte>
    );
  }

  if (!backend) {
    return (
      <Carte className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2.5">
        <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
        <span>
          {t_ui("Ces modules de gouvernance (paiements SaaS, factures, codes promo, organisations multi-campus, tickets, santé serveur et journal d'audit) sont activés automatiquement lorsque le backend Django est connecté.")}
        </span>
      </Carte>
    );
  }

  const afficher_paiements = mode === 'facturation' || mode === 'paiements';
  const afficher_coupons = mode === 'facturation' || mode === 'coupons';
  const afficher_factures = mode === 'facturation' || mode === 'paiements';

  if (afficher_paiements || afficher_coupons) {
    return (
      <div className="space-y-4 text-xs">
        {/* Paiements SaaS */}
        {afficher_paiements && (
        <Carte className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-display font-bold">
                {t_ui("Journal des paiements SaaS ({p0})", { p0: paiements_saas.length })}
              </h3>
            </div>
            <input
              type="text"
              value={motif_paiement}
              onChange={(e) => definir_motif_paiement(e.target.value)}
              placeholder={t_ui("Motif (requis pour refus / remboursement)...")}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 min-w-[260px]"
            />
          </div>

          {paiements_saas.length === 0 ? (
            <div className="text-slate-500 py-4 text-center">
              {t_ui("Aucun paiement SaaS enregistré.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-3 text-left">{t_ui("Établissement")}</th>
                    <th className="py-2 px-3 text-left">{t_ui("Forfait & Moyen")}</th>
                    <th className="py-2 px-3 text-left">{t_ui("Référence")}</th>
                    <th className="py-2 px-3 text-right">{t_ui("Montant net")}</th>
                    <th className="py-2 px-3 text-left">{t_ui("Statut")}</th>
                    <th className="py-2 px-3 text-right">{t_ui("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paiements_saas.slice(0, 25).map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-3 font-medium">
                        {p.etablissement_nom}{' '}
                        <span className="font-mono text-[10px] text-slate-400">
                          {p.etablissement_code}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        {t_ui(p.offre_saas)} · {p.moyen_paiement_saas}
                        {p.code_promo && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px]">
                            {p.code_promo}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {p.reference_paiement}
                        {p.reference_doublon_detectee && (
                          <span className="ml-1.5 text-amber-600 font-semibold">⚠ Doublon</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        ${p.montant_usd_net.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 font-semibold">{p.statut}</td>
                      <td className="py-2 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {p.statut === 'EN_ATTENTE' && (
                            <>
                              <Bouton
                                type="button"
                                variante="principal"
                                taille="sm"
                                disabled={en_cours}
                                onClick={() =>
                                  void executer_action(
                                    () => valider_paiement_saas_api(p.id, motif_paiement).then(() => undefined),
                                    t_ui("Paiement SaaS validé")
                                  )
                                }
                              >
                                <Check className="w-3 h-3" />
                              </Bouton>
                              <Bouton
                                type="button"
                                variante="danger"
                                taille="sm"
                                disabled={en_cours || motif_paiement.trim().length < 3}
                                onClick={() =>
                                  void executer_action(
                                    () => refuser_paiement_saas_api(p.id, motif_paiement.trim()).then(() => undefined),
                                    t_ui("Paiement refusé")
                                  )
                                }
                              >
                                <XCircle className="w-3 h-3" />
                              </Bouton>
                            </>
                          )}
                          {p.statut === 'VALIDE' && (
                            <Bouton
                              type="button"
                              variante="secondaire"
                              taille="sm"
                              disabled={en_cours || motif_paiement.trim().length < 3}
                              onClick={() =>
                                void executer_action(
                                  () =>
                                    rembourser_paiement_saas_api(p.id, motif_paiement.trim()).then(
                                      () => undefined
                                    ),
                                  t_ui("Paiement remboursé")
                                )
                              }
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{t_ui("Rembourser")}</span>
                            </Bouton>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Carte>
        )}

        {/* Codes Promo & Factures */}
        <div className={`grid grid-cols-1 ${afficher_coupons && afficher_factures ? 'lg:grid-cols-2' : ''} gap-4`}>
          {afficher_coupons && (
          <Carte className="space-y-3">
            <div className="flex items-center gap-2 font-display font-bold">
              <Tag className="w-4 h-4 text-indigo-600" />
              <span>{t_ui("Codes promotionnels ({p0})", { p0: codes_promo.length })}</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!nouveau_promo_code.trim()) return;
                void executer_action(async () => {
                  await creer_code_promo_api({
                    code: nouveau_promo_code.trim().toUpperCase(),
                    type_reduction: nouveau_promo_type,
                    valeur: Number(nouveau_promo_valeur) || 10,
                    est_actif: true,
                  });
                  definir_nouveau_promo_code('');
                }, t_ui("Code promo créé"));
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                required
                value={nouveau_promo_code}
                onChange={(e) => definir_nouveau_promo_code(e.target.value.toUpperCase())}
                placeholder="RENTREE26"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase flex-1 min-w-[110px]"
              />
              <select
                value={nouveau_promo_type}
                onChange={(e) =>
                  definir_nouveau_promo_type(e.target.value as CodePromoSaas['type_reduction'])
                }
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="POURCENTAGE">%</option>
                <option value="MONTANT_USD">$ USD</option>
              </select>
              <input
                type="number"
                min={1}
                value={nouveau_promo_valeur}
                onChange={(e) => definir_nouveau_promo_valeur(e.target.value)}
                className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <Bouton type="submit" variante="principal" taille="sm" disabled={en_cours}>
                <Plus className="w-3.5 h-3.5" />
                <span>{t_ui("Ajouter")}</span>
              </Bouton>
            </form>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {codes_promo.map((cp) => (
                <div key={cp.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold">{cp.code}</span> ·{' '}
                    {cp.type_reduction === 'POURCENTAGE' ? `-${cp.valeur}%` : `-$${cp.valeur} USD`}{' '}
                    <span className="text-slate-400">
                      ({cp.utilisations_actuelles}/{cp.utilisations_max ?? '∞'})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void executer_action(
                          () =>
                            modifier_code_promo_api(cp.id, { est_actif: !cp.est_actif }).then(
                              () => undefined
                            ),
                          t_ui("Code promo mis à jour")
                        )
                      }
                      className="text-[11px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      {cp.est_actif ? t_ui("Actif") : t_ui("Inactif")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void executer_action(
                          () => supprimer_code_promo_api(cp.id),
                          t_ui("Code promo supprimé")
                        )
                      }
                      className="text-red-500 p-1 cursor-pointer"
                      aria-label={t_ui("Supprimer")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Carte>
          )}

          {afficher_factures && (
          <Carte className="space-y-3">
            <div className="flex items-center gap-2 font-display font-bold">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>{t_ui("Factures SaaS émises ({p0})", { p0: factures_saas.length })}</span>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {factures_saas.length === 0 ? (
                <div className="text-slate-500 py-4 text-center">
                  {t_ui("Aucune facture émise.")}
                </div>
              ) : (
                factures_saas.map((f) => (
                  <div key={f.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-semibold">{f.numero_facture}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {f.etablissement_nom} · {f.periode_debut} → {f.periode_fin}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-semibold">${f.montant_usd.toFixed(2)}</div>
                      <div className="text-[10px] text-slate-500">{f.statut}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Carte>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'securite' || mode === 'audit') {
    const est_audit_complet = mode === 'audit';
    return (
      <div className="space-y-4 text-xs">
        {/* Journal d'audit (mode audit uniquement ici) */}
        {est_audit_complet && (
          <Carte className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-bold">
                <FileText className="w-4 h-4 text-indigo-600" />
                <span>{t_ui("Journal d'audit plateforme ({p0})", { p0: audit_logs.length })}</span>
              </div>
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() => void telecharger_export_audit_plateforme_csv_api()}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t_ui("Export CSV")}</span>
              </Bouton>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {audit_logs.length === 0 ? (
                <div className="text-slate-500 py-4 text-center">
                  {t_ui("Aucune entrée d'audit enregistrée.")}
                </div>
              ) : (
                audit_logs.map((log) => (
                  <div key={log.id} className="py-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{log.action}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(log.horodatage).toLocaleString(locale)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {log.acteur_courriel} · {log.cible_type} ({log.cible_id})
                      {log.motif ? ` · ${log.motif}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Carte>
        )}

        {/* Rôles plateforme RBAC */}
        {mode === 'securite' && (
        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span>{t_ui("Équipe plateforme & Rôles RBAC")}</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {utilisateurs_globaux
              .filter((u) => u.est_super_admin_plateforme || u.role_plateforme)
              .map((u) => (
                <div
                  key={u.id}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold">{u.nom_complet}</span> ·{' '}
                    <span className="font-mono text-slate-500">{u.courriel}</span>
                  </div>
                  <select
                    value={u.role_plateforme || (u.est_super_admin_plateforme ? 'SUPER_ADMIN' : '')}
                    onChange={(e) =>
                      void executer_action(
                        () =>
                          changer_role_plateforme_utilisateur_api(
                            u.id,
                            e.target.value as RolePlateforme
                          ).then(() => undefined),
                        t_ui("Rôle plateforme mis à jour")
                      )
                    }
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    <option value="SUPPORT_PLATEFORME">SUPPORT_PLATEFORME</option>
                    <option value="FINANCE_PLATEFORME">FINANCE_PLATEFORME</option>
                    <option value="AUDIT_PLATEFORME">AUDIT_PLATEFORME</option>
                    <option value="">{t_ui("Retirer rôle plateforme")}</option>
                  </select>
                </div>
              ))}
          </div>
        </Carte>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sessions actives */}
          <Carte className="space-y-3">
            <div className="font-display font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>{t_ui("Sessions actives récentes ({p0})", { p0: sessions_plateforme.length })}</span>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {sessions_plateforme.slice(0, 20).map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {s.utilisateur_nom} ({s.utilisateur_courriel})
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {s.adresse_ip || '—'} · {s.methode_connexion} ·{' '}
                      {new Date(s.derniere_activite_le).toLocaleString(locale)}
                    </div>
                  </div>
                  {!s.revoquee ? (
                    <Bouton
                      type="button"
                      variante="secondaire"
                      taille="sm"
                      onClick={() =>
                        void executer_action(
                          () => revoquer_session_plateforme_api(s.id).then(() => undefined),
                          t_ui("Session révoquée")
                        )
                      }
                    >
                      {t_ui("Révoquer")}
                    </Bouton>
                  ) : (
                    <span className="text-[10px] text-slate-400">{t_ui("Révoquée")}</span>
                  )}
                </div>
              ))}
            </div>
          </Carte>

          {/* Échecs de connexion */}
          <Carte className="space-y-3">
            <div className="font-display font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-600" />
              <span>
                {t_ui("Tentatives de connexion ({p0})", { p0: tentatives_connexion.length })}
              </span>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {tentatives_connexion.slice(0, 20).map((t) => (
                <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono truncate">{t.identifiant}</div>
                    <div className="text-[10px] text-slate-500">
                      {t.adresse_ip || '—'} · {new Date(t.horodatage).toLocaleString(locale)}
                      {t.motif_echec ? ` · ${t.motif_echec}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      t.succes
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                    }`}
                  >
                    {t.succes ? t_ui("OK") : t_ui("Échec")}
                  </span>
                </div>
              ))}
            </div>
          </Carte>
        </div>
      </div>
    );
  }

  const afficher_sante = mode === 'gouvernance' || mode === 'sante';
  const afficher_config_org = mode === 'gouvernance' || mode === 'configuration';
  const afficher_tickets = mode === 'gouvernance' || mode === 'tickets';
  const afficher_annonces = mode === 'gouvernance' || mode === 'annonces';
  const afficher_audit_gov = mode === 'gouvernance';
  const afficher_sauvegardes = mode === 'gouvernance' || mode === 'sante';

  return (
    <div className="space-y-4 text-xs">
      {/* Santé technique réelle */}
      {afficher_sante && sante && (
        <Carte className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold">
              <Activity className="w-4 h-4 text-emerald-600" />
              <span>{t_ui("Santé technique réelle (télémétrie serveur)")}</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                sante.base_donnees_ok
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {sante.base_donnees_ok ? t_ui("Base de données opérationnelle") : t_ui("Incident BDD")}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{t_ui("Latence DB")}</div>
              <div className="font-mono font-bold text-sm mt-0.5">{sante.latence_db_ms.toFixed(1)} ms</div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{t_ui("Stockage média")}</div>
              <div className="font-mono font-bold text-sm mt-0.5">
                {(sante.media_octets_utilises / (1024 * 1024)).toFixed(1)} Mo
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{t_ui("Requêtes API 24h")}</div>
              <div className="font-mono font-bold text-sm mt-0.5">{sante.requetes_api_24h}</div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{t_ui("Erreurs 5xx (24h)")}</div>
              <div className="font-mono font-bold text-sm mt-0.5 text-red-600">
                {sante.erreurs_5xx_24h}
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{t_ui("Échecs auth 24h")}</div>
              <div className="font-mono font-bold text-sm mt-0.5 text-amber-600">
                {sante.echecs_connexion_24h}
              </div>
            </div>
          </div>
          {sante.alertes_quotas.length > 0 && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300">
              {t_ui("Alertes quotas (>= 80%) :")}{' '}
              {sante.alertes_quotas
                .map((q) => `${q.etablissement_nom} (${q.apprenants}/${q.quota})`)
                .join(' · ')}
            </div>
          )}
        </Carte>
      )}

      {/* Organisations multi-campus + Types / Tutelles */}
      {afficher_config_org && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span>{t_ui("Organisations & Groupes multi-campus ({p0})", { p0: organisations.length })}</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!org_nom.trim() || !org_code.trim()) return;
              void executer_action(async () => {
                await creer_organisation_reseau_api({
                  nom: org_nom.trim(),
                  code: org_code.trim().toUpperCase(),
                  code_pays: org_pays,
                  est_actif: true,
                });
                definir_org_nom('');
                definir_org_code('');
              }, t_ui("Organisation créée"));
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              required
              value={org_nom}
              onChange={(e) => definir_org_nom(e.target.value)}
              placeholder={t_ui("Nom du réseau / congrégation")}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 flex-1 min-w-[140px]"
            />
            <input
              type="text"
              required
              value={org_code}
              onChange={(e) => definir_org_code(e.target.value.toUpperCase())}
              placeholder="CODE"
              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase"
            />
            <input
              type="text"
              maxLength={5}
              value={org_pays}
              onChange={(e) => definir_org_pays(e.target.value.toUpperCase())}
              className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <Bouton type="submit" variante="principal" taille="sm" disabled={en_cours}>
              <Plus className="w-3.5 h-3.5" />
            </Bouton>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
            {organisations.map((org) => (
              <div key={org.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">{org.nom}</span>{' '}
                  <span className="font-mono text-slate-400">({org.code})</span>
                </div>
                <span className="font-mono text-slate-500">
                  {org.nombre_etablissements} {t_ui("campus")}
                </span>
              </div>
            ))}
          </div>
        </Carte>

        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>
              {t_ui("Catalogue extensible : Types ({p0}), Tutelles ({p1}), Modèles ({p2})", {
                p0: types_config.length,
                p1: tutelles_config.length,
                p2: modeles_config.length,
              })}
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!type_code.trim() || !type_libelle.trim()) return;
              void executer_action(async () => {
                await creer_type_etab_config_api({
                  code: type_code.trim().toUpperCase(),
                  libelle: type_libelle.trim(),
                  categorie_systeme: 'PRO',
                  est_actif: true,
                });
                definir_type_code('');
                definir_type_libelle('');
              }, t_ui("Type d'établissement ajouté"));
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={type_code}
              onChange={(e) => definir_type_code(e.target.value.toUpperCase())}
              placeholder={t_ui("Code type (ex: PREPA)")}
              className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              value={type_libelle}
              onChange={(e) => definir_type_libelle(e.target.value)}
              placeholder={t_ui("Libellé du type...")}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <Bouton type="submit" variante="secondaire" taille="sm" disabled={en_cours}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t_ui("Type")}</span>
            </Bouton>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tutelle_nom.trim() || !tutelle_sigle.trim()) return;
              void executer_action(async () => {
                await creer_tutelle_config_api({
                  code_pays: tutelle_pays,
                  nom: tutelle_nom.trim(),
                  sigle: tutelle_sigle.trim().toUpperCase(),
                  est_actif: true,
                });
                definir_tutelle_nom('');
                definir_tutelle_sigle('');
              }, t_ui("Autorité de tutelle ajoutée"));
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              maxLength={5}
              value={tutelle_pays}
              onChange={(e) => definir_tutelle_pays(e.target.value.toUpperCase())}
              className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              value={tutelle_sigle}
              onChange={(e) => definir_tutelle_sigle(e.target.value.toUpperCase())}
              placeholder="MENFP"
              className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <input
              type="text"
              value={tutelle_nom}
              onChange={(e) => definir_tutelle_nom(e.target.value)}
              placeholder={t_ui("Nom de l'autorité de tutelle")}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <Bouton type="submit" variante="secondaire" taille="sm" disabled={en_cours}>
              <Plus className="w-3.5 h-3.5" />
              <span>{t_ui("Tutelle")}</span>
            </Bouton>
          </form>
        </Carte>
      </div>
      )}

      {/* Tickets Support & Annonces Globales */}
      {(afficher_tickets || afficher_annonces) && (
      <div className={`grid grid-cols-1 ${afficher_tickets && afficher_annonces ? 'lg:grid-cols-2' : ''} gap-4`}>
        {afficher_tickets && (
        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <span>{t_ui("Tickets support des établissements ({p0})", { p0: tickets.length })}</span>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {erreur_tickets ? (
              <div role="alert" className="text-amber-700 dark:text-amber-300 py-4 text-center">
                {erreur_tickets}
              </div>
            ) : chargement_tickets ? (
              <div className="py-4 text-center text-slate-500">{t_ui("Chargement des tickets…")}</div>
            ) : tickets.length === 0 ? (
              <div className="text-slate-500 py-4 text-center">
                {t_ui("Aucun ticket pour le moment. Les utilisateurs peuvent en envoyer depuis Mon profil > Établissements affiliés > Contacter le support SaaS.")}
              </div>
            ) : (
              tickets.map((tk) => (
                <div
                  key={tk.id}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      [{tk.priorite}] {tk.sujet}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                      {tk.statut}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {tk.etablissement_nom || '—'} · {tk.cree_par_courriel || t_ui("Utilisateur")} ·{' '}
                    {new Date(tk.cree_le).toLocaleString(locale)} · {tk.message_initial}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={reponse_ticket[tk.id] ?? tk.reponse_plateforme ?? ''}
                      onChange={(e) =>
                        definir_reponse_ticket((prev) => ({
                          ...prev,
                          [tk.id]: e.target.value,
                        }))
                      }
                      placeholder={t_ui("Réponse support...")}
                      className="flex-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <Bouton
                      type="button"
                      variante="principal"
                      taille="sm"
                      disabled={en_cours}
                      onClick={() =>
                        void executer_action(
                          () =>
                            mettre_a_jour_ticket_plateforme_api(tk.id, {
                              statut: 'RESOLU',
                              reponse_plateforme:
                                reponse_ticket[tk.id] ?? tk.reponse_plateforme ?? '',
                            }).then(() => undefined),
                          t_ui("Ticket mis à jour")
                        )
                      }
                    >
                      {t_ui("Résoudre")}
                    </Bouton>
                  </div>
                </div>
              ))
            )}
          </div>
        </Carte>
        )}

        {afficher_annonces && (
        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <Megaphone className="w-4 h-4 text-amber-600" />
            <span>{t_ui("Annonces globales plateforme ({p0})", { p0: annonces.length })}</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!annonce_titre.trim() || !annonce_message.trim()) return;
              void executer_action(async () => {
                await creer_annonce_plateforme_api({
                  titre: annonce_titre.trim(),
                  message: annonce_message.trim(),
                  niveau: annonce_niveau,
                  est_active: true,
                });
                definir_annonce_titre('');
                definir_annonce_message('');
              }, t_ui("Annonce publiée"));
            }}
            className="space-y-2"
          >
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={annonce_titre}
                onChange={(e) => definir_annonce_titre(e.target.value)}
                placeholder={t_ui("Titre de l'annonce...")}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <select
                value={annonce_niveau}
                onChange={(e) =>
                  definir_annonce_niveau(e.target.value as AnnonceGlobalePlateforme['niveau'])
                }
                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="INFO">INFO</option>
                <option value="AVERTISSEMENT">AVERTISSEMENT</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={annonce_message}
                onChange={(e) => definir_annonce_message(e.target.value)}
                placeholder={t_ui("Message affiché aux directions...")}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <Bouton type="submit" variante="principal" taille="sm" disabled={en_cours}>
                <Plus className="w-3.5 h-3.5" />
                <span>{t_ui("Publier")}</span>
              </Bouton>
            </div>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
            {annonces.map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    [{a.niveau}] {a.titre}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{a.message}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void executer_action(
                        () =>
                          modifier_annonce_plateforme_api(a.id, {
                            est_active: !a.est_active,
                          }).then(() => undefined),
                        t_ui("Annonce mise à jour")
                      )
                    }
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] cursor-pointer"
                  >
                    {a.est_active ? t_ui("Active") : t_ui("Masquée")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void executer_action(
                        () => supprimer_annonce_plateforme_api(a.id),
                        t_ui("Annonce supprimée")
                      )
                    }
                    className="p-1 text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Carte>
        )}
      </div>
      )}

      {/* Audit Plateforme & Sauvegardes / RGPD */}
      {(afficher_audit_gov || afficher_sauvegardes) && (
      <div className={`grid grid-cols-1 ${afficher_audit_gov && afficher_sauvegardes ? 'lg:grid-cols-2' : ''} gap-4`}>
        {afficher_audit_gov && (
        <Carte className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold">
              <FileText className="w-4 h-4 text-indigo-600" />
              <span>{t_ui("Journal d'audit plateforme ({p0})", { p0: audit_logs.length })}</span>
            </div>
            <Bouton
              type="button"
              variante="secondaire"
              taille="sm"
              onClick={() => void telecharger_export_audit_plateforme_csv_api()}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t_ui("Export CSV")}</span>
            </Bouton>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {audit_logs.slice(0, 25).map((log) => (
              <div key={log.id} className="py-2">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{log.action}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(log.horodatage).toLocaleString(locale)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {log.acteur_courriel} · {log.cible_type} ({log.cible_id})
                  {log.motif ? ` · ${log.motif}` : ''}
                </div>
              </div>
            ))}
          </div>
        </Carte>
        )}

        {afficher_sauvegardes && (
        <Carte className="space-y-3">
          <div className="flex items-center gap-2 font-display font-bold">
            <Database className="w-4 h-4 text-emerald-600" />
            <span>{t_ui("Sauvegardes, intégrité & RGPD ({p0})", { p0: sauvegardes.length })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={sauvegarde_etab_id}
              onChange={(e) => definir_sauvegarde_etab_id(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">{t_ui("Toute la plateforme")}</option>
              {etablissements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nom_court} ({e.code})
                </option>
              ))}
            </select>
            <select
              value={sauvegarde_type}
              onChange={(e) =>
                definir_sauvegarde_type(e.target.value as SauvegardeTenantLog['type_operation'])
              }
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="EXPORT_METADONNEES">EXPORT_METADONNEES</option>
              <option value="VERIFICATION_INTEGRITE">VERIFICATION_INTEGRITE</option>
              <option value="PURGE_RGPD">PURGE_RGPD</option>
            </select>
            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              disabled={en_cours}
              onClick={() =>
                void executer_action(
                  () =>
                    declencher_sauvegarde_plateforme_api({
                      ...(sauvegarde_etab_id ? { id_etablissement: sauvegarde_etab_id } : {}),
                      type_operation: sauvegarde_type,
                    }).then(() => undefined),
                  t_ui("Opération enregistrée")
                )
              }
            >
              <span>{t_ui("Exécuter")}</span>
            </Bouton>
          </div>
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {sauvegardes.slice(0, 15).map((sg) => (
              <div key={sg.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">{sg.type_operation}</span> ·{' '}
                  {sg.etablissement_nom || t_ui("Global")}
                  <div className="text-[10px] text-slate-500">
                    {new Date(sg.cree_le).toLocaleString(locale)} · {sg.statut}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {(sg.taille_octets / 1024).toFixed(1)} Ko
                </span>
              </div>
            ))}
          </div>
        </Carte>
        )}
      </div>
      )}
    </div>
  );
};
