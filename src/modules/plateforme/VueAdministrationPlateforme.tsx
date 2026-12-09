import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Globe,
  Mail,
  MapPin,
  Palette,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { BadgeTypeEtablissement } from '../../composants/interface/BadgeTypeEtablissement';
import { Bouton } from '../../composants/interface/Bouton';
import { Carte } from '../../composants/interface/Carte';
import { LogoEtablissement } from '../../composants/interface/LogoEtablissement';
import { LogoPlateforme } from '../../composants/interface/LogoPlateforme';
import { ModaleConfirmationAction } from '../../composants/interface/ModaleConfirmationAction';
import {
  convertir_prix_forfait_devise_vers_usd,
  convertir_prix_forfait_usd_vers_devise,
  obtenir_definition_forfait,
  obtenir_catalogue_forfaits_localise,
  TARIFS_FORFAITS_SAAS_PAR_DEFAUT,
  resoudre_statut_abonnement_saas,
} from '../../configuration/forfaits_saas';
import { obtenir_nom_pays_localise } from '../../configuration/regions_devises';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  ConfigurationEtablissement,
  ConfigurationPlateforme,
  ConfigurationTarifsForfaits,
  UtilisateurPlateforme,
} from '../../modeles/erp';
import {
  convertir_devise_vers_pivot,
  formater_date_fr,
  formater_montant,
} from '../../services/service_donnees';
import {
  est_mode_backend_actif,
  lister_tout_api,
  verifier_document_public_api,
} from '../../services/client_api_django';
import { traiter_image_logo } from '../../utilitaires/image_logo';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';

const COULEURS_MARQUE: {
  id: ConfigurationPlateforme['couleur_marque'];
  libelle: string;
  pastille: string;
}[] = [
  { id: 'slate', libelle: 'Anthracite', pastille: 'bg-slate-900' },
  { id: 'indigo', libelle: 'Indigo', pastille: 'bg-indigo-600' },
  { id: 'blue', libelle: 'Bleu Royal', pastille: 'bg-blue-700' },
  { id: 'emerald', libelle: 'Émeraude', pastille: 'bg-emerald-600' },
  { id: 'amber', libelle: 'Ambre', pastille: 'bg-amber-600' },
  { id: 'violet', libelle: 'Violet', pastille: 'bg-violet-600' },
];

export const VueAdministrationPlateforme: React.FC = () => {
  const { locale, langue } = utiliserTraduction();
  const {
    configuration_plateforme,
    mettre_a_jour_configuration_plateforme,
    actualiser_donnees_plateforme,
    reinitialiser_configuration_plateforme,
    etablissements,
    utilisateurs,
    utilisateur_actif,
    devise_active,
    etablissement_actif,
    tous_les_apprenants,
    tous_les_paiements,
    tous_les_documents,
    changer_etablissement,
    mettre_a_jour_etablissement,
    basculer_statut_etablissement,
    supprimer_etablissement,
    definir_modale_nouvel_etablissement_ouverte,
    definir_route_active,
    ajouter_toast,
  } = utiliserErp();

  const [onglet_actif, definir_onglet_actif] = useState<
    'reseau' | 'marque' | 'forfaits' | 'utilisateurs'
  >('reseau');
  const [actualisation_en_cours, definir_actualisation_en_cours] = useState(false);
  const [recherche_utilisateurs, definir_recherche_utilisateurs] = useState('');
  const [enregistrement_forfaits, definir_enregistrement_forfaits] = useState(false);
  const [tarifs_ebauche, definir_tarifs_ebauche] = useState<ConfigurationTarifsForfaits>(
    () => configuration_plateforme.tarifs_forfaits_usd ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT
  );
  const [utilisateurs_globaux, definir_utilisateurs_globaux] = useState<UtilisateurPlateforme[]>(
    () =>
      utilisateurs.map((utilisateur) => ({
        id: utilisateur.id,
        nom_complet: utilisateur.nom_complet,
        courriel: utilisateur.courriel,
        telephone: utilisateur.telephone,
        initiales_avatar: utilisateur.initiales_avatar,
        est_super_admin_plateforme: Boolean(utilisateur.est_super_admin_plateforme),
        est_actif: utilisateur.est_actif !== false,
        cree_le: '',
        affiliations: utilisateur.affiliations,
      }))
  );
  const [recherche_verification, definir_recherche_verification] = useState('');
  const [verification_serveur_plateforme, definir_verification_serveur_plateforme] = useState<{
    numero_document: string;
    type_document: string;
    emis_le: string;
    etablissement: string;
    autorite_tutelle: string;
  } | null>(null);
  const [cible_suppression, definir_cible_suppression] =
    useState<ConfigurationEtablissement | null>(null);
  const [cible_suspension, definir_cible_suspension] =
    useState<ConfigurationEtablissement | null>(null);
  const [confirmation_reinit_marque, definir_confirmation_reinit_marque] = useState(false);
  const ref_champ_logo = useRef<HTMLInputElement>(null);

  const [ebauche, definir_ebauche] = useState<ConfigurationPlateforme>(configuration_plateforme);

  useEffect(() => {
    definir_ebauche(configuration_plateforme);
  }, [configuration_plateforme]);

  useEffect(() => {
    definir_tarifs_ebauche(
      configuration_plateforme.tarifs_forfaits_usd ?? TARIFS_FORFAITS_SAAS_PAR_DEFAUT
    );
  }, [configuration_plateforme.tarifs_forfaits_usd]);

  const actualiser_donnees = useCallback(async () => {
    definir_actualisation_en_cours(true);
    try {
      const actualisation_ok = await actualiser_donnees_plateforme();
      if (!actualisation_ok) return;
      if (est_mode_backend_actif()) {
        const comptes = await lister_tout_api<UtilisateurPlateforme>(
          '/api/plateforme/utilisateurs/'
        );
        definir_utilisateurs_globaux(comptes);
      } else {
        definir_utilisateurs_globaux(
          utilisateurs.map((utilisateur) => ({
            id: utilisateur.id,
            nom_complet: utilisateur.nom_complet,
            courriel: utilisateur.courriel,
            telephone: utilisateur.telephone,
            initiales_avatar: utilisateur.initiales_avatar,
            est_super_admin_plateforme: Boolean(utilisateur.est_super_admin_plateforme),
            est_actif: utilisateur.est_actif !== false,
            cree_le: '',
            affiliations: utilisateur.affiliations,
          }))
        );
      }
      ajouter_toast({
        titre: t_ui("Données de la plateforme actualisées"),
        variante: 'success',
      });
    } catch (erreur) {
      ajouter_toast({
        titre: t_ui("Actualisation des utilisateurs impossible"),
        description:
          erreur instanceof Error
            ? erreur.message
            : t_ui("Erreur de synchronisation avec le serveur."),
        variante: 'error',
      });
    } finally {
      definir_actualisation_en_cours(false);
    }
  }, [actualiser_donnees_plateforme, utilisateurs, ajouter_toast]);

  useEffect(() => {
    void actualiser_donnees();
  }, [actualiser_donnees]);

  const catalogue_forfaits = useMemo(
    () =>
      obtenir_catalogue_forfaits_localise(
        langue,
        tarifs_ebauche,
        devise_active,
        etablissement_actif.taux_change_usd
      ),
    [langue, tarifs_ebauche, devise_active, etablissement_actif.taux_change_usd]
  );

  const modifier_tarif_forfait = (
    offre: ConfigurationEtablissement['offre_saas'],
    modifications: Partial<ConfigurationTarifsForfaits[ConfigurationEtablissement['offre_saas']]>
  ) => {
    definir_tarifs_ebauche((precedent) => ({
      ...precedent,
      [offre]: { ...precedent[offre], ...modifications },
    }));
  };

  const enregistrer_tarifs_forfaits = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    definir_enregistrement_forfaits(true);
    try {
      await mettre_a_jour_configuration_plateforme({ tarifs_forfaits_usd: tarifs_ebauche });
    } finally {
      definir_enregistrement_forfaits(false);
    }
  };

  const indicateurs = useMemo(() => {
    const nombre_pays = new Set(etablissements.map((etab) => etab.code_pays)).size;
    const total_apprenants = tous_les_apprenants.length;
    const nombre_essais = etablissements.filter(
      (etab) => resoudre_statut_abonnement_saas(etab) === 'ESSAI_14J'
    ).length;
    const abonnements_payes = etablissements.filter(
      (etab) => resoudre_statut_abonnement_saas(etab) === 'PAYE'
    ).length;
    const revenu_mensuel_usd = etablissements.reduce((somme, etab) => {
      if (resoudre_statut_abonnement_saas(etab) !== 'PAYE') return somme;
      return (
        somme +
        obtenir_definition_forfait(etab.offre_saas, langue, configuration_plateforme.tarifs_forfaits_usd)
          .prix_mensuel_usd
      );
    }, 0);
    const total_encaisse_pivot = tous_les_paiements
      .filter((paiement) => paiement.statut === 'VALIDE')
      .reduce((somme, paiement) => somme + paiement.montant_htg, 0);
    return {
      nombre_pays,
      total_apprenants,
      nombre_essais,
      abonnements_payes,
      utilisateurs_actifs: utilisateurs_globaux.filter((u) => u.est_actif).length,
      revenu_mensuel_pivot_htg: convertir_devise_vers_pivot(
        revenu_mensuel_usd,
        'USD',
        etablissement_actif.taux_change_usd
      ),
      total_encaisse_pivot,
    };
  }, [
    etablissements,
    tous_les_apprenants,
    tous_les_paiements,
    utilisateurs_globaux,
    configuration_plateforme.tarifs_forfaits_usd,
    etablissement_actif.taux_change_usd,
    langue,
  ]);

  const proprietaires_par_etablissement = useMemo(() => {
    const carte = new Map<string, { nom_complet: string; courriel: string }>();
    for (const etab of etablissements) {
      const utilisateur_designe = etab.id_proprietaire
        ? utilisateurs_globaux.find((u) => u.id === etab.id_proprietaire)
        : undefined;
      if (utilisateur_designe) {
        carte.set(etab.id, {
          nom_complet: utilisateur_designe.nom_complet,
          courriel: utilisateur_designe.courriel,
        });
        continue;
      }

      const utilisateurs_etab = utilisateurs_globaux.filter(
        (u) =>
          !u.est_super_admin_plateforme &&
          u.affiliations.some((aff) => aff.id_etablissement === etab.id)
      );
      const directeur = utilisateurs_etab.find((u) =>
        u.affiliations.some(
          (aff) => aff.id_etablissement === etab.id && aff.id_role === 'DIRECTEUR'
        )
      );
      if (directeur) {
        carte.set(etab.id, {
          nom_complet: directeur.nom_complet,
          courriel: directeur.courriel,
        });
        continue;
      }

      const admin_etab = utilisateurs_etab.find((u) =>
        u.affiliations.some(
          (aff) => aff.id_etablissement === etab.id && aff.id_role === 'ADMIN_ETAB'
        )
      );
      if (admin_etab) {
        carte.set(etab.id, {
          nom_complet: admin_etab.nom_complet,
          courriel: admin_etab.courriel,
        });
        continue;
      }

      const premier_affilie = utilisateurs_etab[0];
      if (premier_affilie) {
        carte.set(etab.id, {
          nom_complet: premier_affilie.nom_complet,
          courriel: premier_affilie.courriel,
        });
        continue;
      }

      carte.set(etab.id, {
        nom_complet: (etab.proprietaire_nom || etab.nom_direction || '').trim(),
        courriel: (etab.proprietaire_courriel || etab.courriel || '').trim(),
      });
    }
    return carte;
  }, [etablissements, utilisateurs_globaux]);

  const utilisateurs_filtres = useMemo(() => {
    const requete = recherche_utilisateurs.trim().toLocaleLowerCase(locale);
    if (!requete) return utilisateurs_globaux;
    return utilisateurs_globaux.filter(
      (utilisateur) =>
        utilisateur.nom_complet.toLocaleLowerCase(locale).includes(requete) ||
        utilisateur.courriel.toLocaleLowerCase(locale).includes(requete) ||
        utilisateur.telephone.toLocaleLowerCase(locale).includes(requete)
    );
  }, [utilisateurs_globaux, recherche_utilisateurs, locale]);

  const document_correspondant = useMemo(() => {
    const requete = recherche_verification.trim().toLowerCase();
    if (!requete) return null;
    return (
      tous_les_documents.find(
        (doc) =>
          doc.empreinte_verification.toLowerCase() === requete ||
          doc.numero_document.toLowerCase() === requete
      ) ?? null
    );
  }, [recherche_verification, tous_les_documents]);

  useEffect(() => {
    const requete = recherche_verification.trim();
    if (!est_mode_backend_actif() || !requete || document_correspondant || requete.length < 6) {
      definir_verification_serveur_plateforme(null);
      return;
    }
    let annule = false;
    const minuteur = setTimeout(() => {
      verifier_document_public_api(requete)
        .then((res) => {
          if (annule || !res.valide) return;
          definir_verification_serveur_plateforme({
            numero_document: res.numero_document,
            type_document: res.type_document,
            emis_le: res.emis_le,
            etablissement: res.etablissement,
            autorite_tutelle: res.autorite_tutelle,
          });
        })
        .catch(() => {
          if (!annule) definir_verification_serveur_plateforme(null);
        });
    }, 300);
    return () => {
      annule = true;
      clearTimeout(minuteur);
    };
  }, [recherche_verification, document_correspondant]);

  const gerer_fichier_logo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    try {
      const url_donnees = await traiter_image_logo(fichier, 256);
      definir_ebauche((precedent) => ({ ...precedent, url_logo: url_donnees }));
      mettre_a_jour_configuration_plateforme({ url_logo: url_donnees });
    } catch (erreur) {
      ajouter_toast({
        titre: erreur instanceof Error ? erreur.message : t_ui("Impossible de charger ce logo"),
        variante: 'error',
      });
    } finally {
      if (ref_champ_logo.current) ref_champ_logo.current.value = '';
    }
  };

  const gerer_enregistrement_plateforme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ebauche.nom_plateforme.trim()) return;
    mettre_a_jour_configuration_plateforme({
      ...ebauche,
      nom_plateforme: ebauche.nom_plateforme.trim(),
      initiales_logo: (
        ebauche.initiales_logo.trim() ||
        ebauche.nom_plateforme.trim()[0] ||
        'K'
      ).toUpperCase(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
            {t_ui("Console SaaS Multi-Pays & Configuration Plateforme")}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t_ui("Pilotage global des établissements hébergés, marque blanche (nom, logo, slogan, coordonnées) et vérification universelle de diplômes.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Bouton
            variante={onglet_actif === 'reseau' ? 'principal' : 'secondaire'}
            taille="sm"
            onClick={() => definir_onglet_actif('reseau')}
          >
            <Globe className="w-4 h-4" />
            <span>{t_ui("Réseau (")}{etablissements.length})</span>
          </Bouton>
          <Bouton
            variante={onglet_actif === 'forfaits' ? 'principal' : 'secondaire'}
            taille="sm"
            onClick={() => definir_onglet_actif('forfaits')}
          >
            <CreditCard className="w-4 h-4" />
            <span>{t_ui("Forfaits & tarifs")}</span>
          </Bouton>
          <Bouton
            variante={onglet_actif === 'utilisateurs' ? 'principal' : 'secondaire'}
            taille="sm"
            onClick={() => definir_onglet_actif('utilisateurs')}
          >
            <Users className="w-4 h-4" />
            <span>{t_ui("Utilisateurs globaux (")}{utilisateurs_globaux.length})</span>
          </Bouton>
          <Bouton
            variante={onglet_actif === 'marque' ? 'principal' : 'secondaire'}
            taille="sm"
            onClick={() => definir_onglet_actif('marque')}
          >
            <Palette className="w-4 h-4" />
            <span>{t_ui("Identité & Marque blanche")}</span>
          </Bouton>
          <Bouton
            variante="secondaire"
            taille="sm"
            disabled={actualisation_en_cours}
            onClick={() => void actualiser_donnees()}
            title={t_ui("Actualiser les données de la plateforme")}
          >
            <RotateCcw
              className={`w-4 h-4 ${actualisation_en_cours ? 'animate-spin' : ''}`}
            />
            <span>{t_ui("Actualiser")}</span>
          </Bouton>
          <Bouton
            variante="secondaire"
            taille="sm"
            onClick={() => definir_modale_nouvel_etablissement_ouverte(true)}
          >
            <Plus className="w-4 h-4" />
            <span>{t_ui("Déployer un établissement")}</span>
          </Bouton>
        </div>
      </div>

      {onglet_actif === 'reseau' ? (
        <>
          {/* Indicateurs plateforme mondiale */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7 gap-4">
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Établissements actifs")}</div>
              <div className="text-2xl font-display font-bold mt-1 tabular-nums">
                {etablissements.filter((etab) => etab.statut !== 'SUSPENDU').length}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {t_ui("Déployés dans")} {indicateurs.nombre_pays} {t_ui("pays")}
              </div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Apprenants hébergés")}</div>
              <div className="text-2xl font-display font-bold mt-1 tabular-nums">
                {indicateurs.total_apprenants}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {t_ui("Isolation stricte par id_etablissement")}
              </div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Essais en cours")}</div>
              <div className="text-2xl font-display font-bold mt-1 tabular-nums">
                {indicateurs.nombre_essais}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{t_ui("Abonnements d’essai actifs")}</div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Abonnements payés")}</div>
              <div className="text-2xl font-display font-bold mt-1 tabular-nums">
                {indicateurs.abonnements_payes}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{t_ui("Forfaits facturés")}</div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Utilisateurs actifs globaux")}</div>
              <div className="text-2xl font-display font-bold mt-1 tabular-nums">
                {indicateurs.utilisateurs_actifs}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {t_ui("Sur")} {utilisateurs_globaux.length} {t_ui("comptes")}
              </div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("MRR Plateforme (estimé)")}</div>
              <div className="text-2xl font-display font-bold mt-1 font-mono tabular-nums text-emerald-600">
                {formater_montant(
                  indicateurs.revenu_mensuel_pivot_htg,
                  devise_active,
                  etablissement_actif.taux_change_usd,
                  locale
                )}{' '}
                {t_ui("/mois")}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {t_ui("Devise affichée : {p0}", { p0: devise_active })}
              </div>
            </Carte>
            <Carte>
              <div className="text-xs text-slate-500">{t_ui("Volume encaissé consolidé")}</div>
              <div className="text-2xl font-display font-bold mt-1 font-mono tabular-nums">
                {formater_montant(
                  indicateurs.total_encaisse_pivot,
                  devise_active,
                  etablissement_actif.taux_change_usd,
                  locale
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {t_ui("Devise affichée : {p0}", { p0: devise_active })}
              </div>
            </Carte>
          </div>

          {/* Tableau consolidé des établissements dans le monde */}
          <Carte rembourrage="aucun">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-display font-bold">
                {t_ui("Réseau mondial des établissements (")}{etablissements.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-slate-500">
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Établissement")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Propriétaire")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Pays & Fuseau")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Tutelle / Norme")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Devise")}</th>
                    <th className="px-4 py-2.5 text-right font-semibold">{t_ui("Apprenants")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Statut")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Plan SaaS")}</th>
                    <th className="px-4 py-2.5 text-right font-semibold">{t_ui("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {etablissements.map((etab) => {
                    const effectif = tous_les_apprenants.filter(
                      (apprenant) => apprenant.id_etablissement === etab.id
                    ).length;
                    const proprietaire = proprietaires_par_etablissement.get(etab.id) ?? {
                      nom_complet: (etab.proprietaire_nom || etab.nom_direction || '').trim(),
                      courriel: (etab.proprietaire_courriel || etab.courriel || '').trim(),
                    };
                    const peut_basculer =
                      !est_mode_backend_actif() || etab.id_proprietaire === utilisateur_actif.id;
                    return (
                      <tr key={etab.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <LogoEtablissement
                              type={etab.type}
                              code={etab.code}
                              url_logo={etab.url_logo}
                              nom={etab.nom}
                              taille="petit"
                            />
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {etab.nom}
                              </div>
                              <div className="mt-0.5">
                                <BadgeTypeEtablissement type={etab.type} compact />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {proprietaire.nom_complet || t_ui("Propriétaire non renseigné")}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {proprietaire.courriel || t_ui("Courriel non renseigné")}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {etab.nom_pays} ({etab.code_pays}) · {etab.ville}
                          </div>
                          <div className="text-[11px] text-slate-500">{etab.fuseau_horaire}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {etab.autorite_tutelle}
                        </td>
                        <td className="px-4 py-3 font-mono font-semibold">{etab.devise_defaut}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {effectif}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              etab.statut === 'SUSPENDU'
                                ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            }`}
                          >
                            {etab.statut === 'SUSPENDU' ? t_ui("Suspendu") : t_ui("Actif")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <select
                              value={etab.offre_saas}
                              onChange={(e) => {
                                const nouvelle_offre = e.target
                                  .value as ConfigurationEtablissement['offre_saas'];
                                mettre_a_jour_etablissement(etab.id, {
                                  offre_saas: nouvelle_offre,
                                  statut_abonnement_saas:
                                    nouvelle_offre === 'Gratuit'
                                      ? 'GRATUIT'
                                      : etab.statut_abonnement_saas === 'GRATUIT' ||
                                          !etab.statut_abonnement_saas
                                        ? 'PAYE'
                                        : etab.statut_abonnement_saas,
                                });
                              }}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            >
                              {catalogue_forfaits.map((f) => (
                                <option key={f.nom} value={f.nom}>
                                  {t_ui(f.nom)} ({f.libelle_prix})
                                </option>
                              ))}
                            </select>
                            {etab.offre_saas !== 'Gratuit' && (
                              <select
                                value={resoudre_statut_abonnement_saas(etab)}
                                onChange={(e) =>
                                  mettre_a_jour_etablissement(etab.id, {
                                    statut_abonnement_saas: e.target.value as NonNullable<
                                      ConfigurationEtablissement['statut_abonnement_saas']
                                    >,
                                  })
                                }
                                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]"
                              >
                                <option value="PAYE">{t_ui("Payé")}</option>
                                <option value="ESSAI_14J">{t_ui("Essai 14j (non payé)")}</option>
                                <option value="EN_ATTENTE_PAIEMENT">{t_ui("En attente paiement")}</option>
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Bouton
                              variante="secondaire"
                              taille="sm"
                              disabled={!peut_basculer}
                              title={
                                peut_basculer
                                  ? t_ui("Ouvrir cet établissement")
                                  : t_ui("Vous ne pouvez ouvrir que vos propres établissements.")
                              }
                              onClick={() => {
                                changer_etablissement(etab.id);
                                if (peut_basculer) definir_route_active('tableau_de_bord');
                              }}
                            >
                              <span>{t_ui("Ouvrir")}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Bouton>
                            <Bouton
                              variante={etab.statut === 'SUSPENDU' ? 'principal' : 'fantome'}
                              taille="sm"
                              title={
                                etab.statut === 'SUSPENDU'
                                  ? t_ui("Réactiver {p0}", { p0: etab.nom_court })
                                  : t_ui("Suspendre {p0}", { p0: etab.nom_court })
                              }
                              onClick={() => {
                                if (etab.statut === 'SUSPENDU') {
                                  basculer_statut_etablissement(etab.id);
                                } else {
                                  definir_cible_suspension(etab);
                                }
                              }}
                            >
                              {etab.statut === 'SUSPENDU' ? (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>{t_ui("Réactiver")}</span>
                                </>
                              ) : (
                                <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                              )}
                            </Bouton>
                            <Bouton
                              variante="fantome"
                              taille="sm"
                              disabled={etablissements.length <= 1}
                              title={
                                etablissements.length <= 1
                                  ? t_ui("Au moins un établissement doit rester actif")
                                  : t_ui("Supprimer {p0}", { p0: etab.nom_court })
                              }
                              onClick={() => definir_cible_suppression(etab)}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                            </Bouton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Carte>

          {/* Portail universel de vérification QR multi-établissements */}
          <Carte className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-display font-bold">
                {t_ui("Vérificateur mondial d’authenticité des diplômes & relevés")}
              </h3>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <div className="relative flex-1 w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recherche_verification}
                  onChange={(e) => definir_recherche_verification(e.target.value)}
                  placeholder={t_ui("Saisissez un code QR (ex. SN-ISPD-31F8C2, FR-LHI-66B9A1, HT-IUT-72E0B5)...")}
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {document_correspondant ? (
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-xs flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    {t_ui("Document authentique certifié ·")} {document_correspondant.type_document} (
                    {document_correspondant.numero_document})
                  </div>
                  <div className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                    {t_ui("Émis par")}{' '}
                    {
                      etablissements.find(
                        (etab) => etab.id === document_correspondant.id_etablissement
                      )?.nom
                    }{' '}
                    (
                    {(() => {
                      const etab_doc = etablissements.find(
                        (etab) => etab.id === document_correspondant.id_etablissement
                      );
                      return etab_doc ? obtenir_nom_pays_localise(etab_doc.code_pays) : '';
                    })()}
                    {t_ui(") le")} {formater_date_fr(document_correspondant.emis_le)} {t_ui("· Signataire :")}{' '}
                    {document_correspondant.emis_par}
                  </div>
                </div>
              </div>
            ) : (
              verification_serveur_plateforme && (
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-xs flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                      {t_ui("Document authentique certifié ·")}{' '}
                      {verification_serveur_plateforme.type_document} (
                      {verification_serveur_plateforme.numero_document})
                    </div>
                    <div className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {t_ui("Émis par")} {verification_serveur_plateforme.etablissement}{' '}
                      {t_ui("le")} {formater_date_fr(verification_serveur_plateforme.emis_le)} ·{' '}
                      {verification_serveur_plateforme.autorite_tutelle}
                    </div>
                  </div>
                </div>
              )
            )}
          </Carte>
        </>
      ) : onglet_actif === 'marque' ? (
        /* Onglet 2 : Configuration Marque Blanche de la plateforme SaaS */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={gerer_enregistrement_plateforme} className="lg:col-span-8 space-y-6">
            <Carte className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-display font-bold">
                    {t_ui("Identité visuelle & Marque blanche SaaS")}
                  </h3>
                </div>
                <Bouton
                  type="button"
                  variante="fantome"
                  taille="sm"
                  onClick={() => definir_confirmation_reinit_marque(true)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t_ui("Réinitialiser")}</span>
                </Bouton>
              </div>

              {/* Téléversement Logo + Couleur */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                <LogoPlateforme configuration={ebauche} taille="grand" />
                <div className="flex-1 space-y-2">
                  <div className="text-xs font-semibold">{t_ui("Logo officiel de la plateforme")}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={ref_champ_logo}
                      type="file"
                      accept="image/*"
                      onChange={gerer_fichier_logo}
                      className="hidden"
                    />
                    <Bouton
                      type="button"
                      variante="secondaire"
                      taille="sm"
                      onClick={() => ref_champ_logo.current?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{ebauche.url_logo ? t_ui("Changer le logo") : t_ui("Importer un logo")}</span>
                    </Bouton>
                    {ebauche.url_logo && (
                      <Bouton
                        type="button"
                        variante="fantome"
                        taille="sm"
                        onClick={() => {
                          definir_ebauche((precedent) => ({ ...precedent, url_logo: undefined }));
                          mettre_a_jour_configuration_plateforme({ url_logo: undefined });
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>{t_ui("Retirer")}</span>
                      </Bouton>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {t_ui("PNG, SVG, JPG ou WebP. En l’absence de logo image, le monogramme et la couleur ci-dessous sont affichés.")}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">{t_ui("Nom de la plateforme *")}</label>
                  <input
                    type="text"
                    required
                    value={ebauche.nom_plateforme}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, nom_plateforme: e.target.value })
                    }
                    placeholder={t_ui("Ex: EduNova Cloud, CampusSuite...")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Sous-titre court")}</label>
                  <input
                    type="text"
                    value={ebauche.accroche_courte}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, accroche_courte: e.target.value })
                    }
                    placeholder={t_ui("Ex: SaaS Éducatif Multi-Établissements")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Monogramme (1 à 3 lettres)")}</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={ebauche.initiales_logo}
                    onChange={(e) =>
                      definir_ebauche({
                        ...ebauche,
                        initiales_logo: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Couleur du badge marque")}</label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {COULEURS_MARQUE.map((couleur) => (
                      <button
                        key={couleur.id}
                        type="button"
                        onClick={() => definir_ebauche({ ...ebauche, couleur_marque: couleur.id })}
                        title={t_ui(couleur.libelle)}
                        className={`w-7 h-7 rounded-lg ${couleur.pastille} cursor-pointer transition-transform ${
                          ebauche.couleur_marque === couleur.id
                            ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110 dark:ring-offset-slate-900'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Slogan / Bandeau d’accroche")}</label>
                  <input
                    type="text"
                    value={ebauche.slogan}
                    onChange={(e) => definir_ebauche({ ...ebauche, slogan: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    {t_ui("Titre principal de la page d’accueil")}
                  </label>
                  <input
                    type="text"
                    value={ebauche.titre_banniere}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, titre_banniere: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">
                    {t_ui("Présentation affichée dans le pied de page")}
                  </label>
                  <textarea
                    rows={2}
                    value={ebauche.resume_pied_page ?? ''}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, resume_pied_page: e.target.value })
                    }
                    placeholder={t_ui("Description institutionnelle de la plateforme affichée dans le pied de page public...")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </Carte>

            <Carte className="space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Building2 className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-display font-bold">
                  {t_ui("Coordonnées de l’opérateur & Support SaaS (Pied de page)")}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Raison sociale / Éditeur")}</label>
                  <input
                    type="text"
                    value={ebauche.entite_legale}
                    onChange={(e) => definir_ebauche({ ...ebauche, entite_legale: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Courriel de support")}</label>
                  <input
                    type="email"
                    value={ebauche.courriel_support}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, courriel_support: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Téléphone / Hotline")}</label>
                  <input
                    type="text"
                    value={ebauche.telephone_support}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, telephone_support: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Site web officiel")}</label>
                  <input
                    type="url"
                    value={ebauche.site_web}
                    onChange={(e) => definir_ebauche({ ...ebauche, site_web: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">{t_ui("Bureaux / Siège")}</label>
                  <input
                    type="text"
                    value={ebauche.adresse_siege}
                    onChange={(e) => definir_ebauche({ ...ebauche, adresse_siege: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">{t_ui("Horaires d’assistance support")}</label>
                  <input
                    type="text"
                    value={ebauche.horaires_support ?? ''}
                    onChange={(e) =>
                      definir_ebauche({ ...ebauche, horaires_support: e.target.value })
                    }
                    placeholder={t_ui("Ex: Lun–Sam · 07h30–18h00 (GMT-5 / GMT+1)")}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ebauche.autoriser_creation_autonome}
                      onChange={(e) =>
                        definir_ebauche({
                          ...ebauche,
                          autoriser_creation_autonome: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    <span className="font-medium">
                      {t_ui("Autoriser la création libre d’établissement depuis la page d’accueil publique")}
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Bouton type="submit" variante="principal" taille="sm">
                  <Save className="w-4 h-4" />
                  <span>{t_ui("Enregistrer la configuration plateforme")}</span>
                </Bouton>
              </div>
            </Carte>
          </form>

          {/* Aperçu temps réel */}
          <Carte className="lg:col-span-4 space-y-4">
            <div className="text-xs font-semibold text-slate-400">
              {t_ui("Aperçu en direct (Barre latérale & Page d’accueil)")}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                <LogoPlateforme configuration={ebauche} taille="moyen" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">
                    {ebauche.nom_plateforme || t_ui("Nom Plateforme")}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {ebauche.accroche_courte}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  {ebauche.slogan}
                </span>
                <div className="text-sm font-display font-bold leading-snug">
                  {ebauche.titre_banniere}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-500">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  {ebauche.entite_legale}
                </div>
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.courriel_support}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.telephone_support}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{ebauche.adresse_siege}</span>
                </div>
              </div>
            </div>
          </Carte>
        </div>
      ) : onglet_actif === 'forfaits' ? (
        <form onSubmit={enregistrer_tarifs_forfaits} className="space-y-4">
          <Carte className="space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-display font-bold">{t_ui("Forfaits SaaS & quotas")}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {t_ui("Les prix sont saisis en {p0} et convertis en USD avant enregistrement.", {
                    p0: devise_active,
                  })}{' '}
                  {t_ui("Laissez le quota vide pour un nombre d’apprenants illimité.")}
                </p>
              </div>
              <CreditCard className="w-5 h-5 text-slate-400 shrink-0" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {catalogue_forfaits.map((forfait) => {
                const tarif = tarifs_ebauche[forfait.nom];
                return (
                  <div
                    key={forfait.nom}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm">{t_ui(forfait.nom)}</div>
                      {forfait.recommande && (
                        <span className="text-[10px] rounded-full border px-2 py-0.5">
                          {t_ui("Recommandé")}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500 min-h-8">
                      {forfait.description}
                    </p>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {t_ui("Prix mensuel ({p0})", { p0: devise_active })}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={convertir_prix_forfait_usd_vers_devise(
                          tarif.prix_mensuel_usd,
                          devise_active,
                          etablissement_actif.taux_change_usd
                        )}
                        onChange={(e) =>
                          modifier_tarif_forfait(forfait.nom, {
                            prix_mensuel_usd:
                              e.currentTarget.value === ''
                                ? 0
                                : convertir_prix_forfait_devise_vers_usd(
                                    Number(e.currentTarget.value),
                                    devise_active,
                                    etablissement_actif.taux_change_usd
                                  ),
                          })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {t_ui("Quota d’apprenants")}
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={tarif.quota_apprenants ?? ''}
                        placeholder={t_ui("Illimité")}
                        onChange={(e) =>
                          modifier_tarif_forfait(forfait.nom, {
                            quota_apprenants:
                              e.currentTarget.value === ''
                                ? null
                                : Number(e.currentTarget.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end pt-1">
              <Bouton
                type="submit"
                variante="principal"
                taille="sm"
                disabled={enregistrement_forfaits}
              >
                <Save className="w-4 h-4" />
                <span>{t_ui("Enregistrer les forfaits")}</span>
              </Bouton>
            </div>
          </Carte>
        </form>
      ) : (
        <div className="space-y-4">
          <Carte className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold">{t_ui("Utilisateurs globaux")}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {t_ui("{p0} comptes sur l’ensemble de la plateforme", {
                    p0: utilisateurs_globaux.length,
                  })}
                </p>
              </div>
              <div className="relative w-full sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={recherche_utilisateurs}
                  onChange={(e) => definir_recherche_utilisateurs(e.target.value)}
                  placeholder={t_ui("Rechercher par nom, courriel ou téléphone")}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </Carte>
          <Carte rembourrage="aucun">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 text-slate-500">
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Utilisateur")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Courriel")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Téléphone")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Établissements")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Statut")}</th>
                    <th className="px-4 py-2.5 text-left font-semibold">{t_ui("Créé le")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {utilisateurs_filtres.map((utilisateur) => {
                    const noms_etablissements = utilisateur.affiliations
                      .map(
                        (affiliation) =>
                          etablissements.find((etab) => etab.id === affiliation.id_etablissement)
                            ?.nom_court ?? affiliation.id_etablissement
                      )
                      .join(', ');
                    return (
                      <tr key={utilisateur.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {utilisateur.nom_complet}
                          </div>
                          {utilisateur.est_super_admin_plateforme && (
                            <div className="text-[10px] text-indigo-600 dark:text-indigo-300">
                              {t_ui("Super-administrateur plateforme")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">{utilisateur.courriel}</td>
                        <td className="px-4 py-3">{utilisateur.telephone || '—'}</td>
                        <td className="px-4 py-3">
                          {noms_etablissements || t_ui("Aucune affiliation")}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              utilisateur.est_actif
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {utilisateur.est_actif ? t_ui("Actif") : t_ui("Inactif")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {utilisateur.cree_le
                            ? new Date(utilisateur.cree_le).toLocaleDateString(locale)
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                  {utilisateurs_filtres.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {t_ui("Aucun utilisateur trouvé.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Carte>
        </div>
      )}

      <ModaleConfirmationAction
        ouverte={Boolean(cible_suppression)}
        sur_fermeture={() => definir_cible_suppression(null)}
        sur_confirmation={() => {
          if (cible_suppression) supprimer_etablissement(cible_suppression.id);
        }}
        tonalite="danger"
        titre={t_ui("Supprimer définitivement {p0}", { p0: cible_suppression?.nom_court ?? '' })}
        sous_titre={t_ui("{p0} · Code {p1}", { p0: cible_suppression?.nom ?? '', p1: cible_suppression?.code ?? '' })}
        description={t_ui("Cette opération supprime l’établissement du réseau SaaS et purge l’intégralité de ses dossiers apprenants, paiements et documents.")}
        elements_impact={
          cible_suppression
            ? [
                {
                  libelle: t_ui("Pays & Devise"),
                  valeur: `${cible_suppression.nom_pays} (${cible_suppression.devise_defaut})`,
                },
                {
                  libelle: t_ui("Apprenants supprimés"),
                  valeur: tous_les_apprenants.filter(
                    (apprenant) => apprenant.id_etablissement === cible_suppression.id
                  ).length,
                },
                {
                  libelle: t_ui("Transactions & Reçus"),
                  valeur: tous_les_paiements.filter(
                    (paiement) => paiement.id_etablissement === cible_suppression.id
                  ).length,
                },
                {
                  libelle: t_ui("Documents officiels"),
                  valeur: tous_les_documents.filter(
                    (doc) => doc.id_etablissement === cible_suppression.id
                  ).length,
                },
              ]
            : undefined
        }
        note_irreversible={t_ui("Suppression permanente et irréversible sur l’ensemble de la base multi-établissements.")}
        phrase_requise={cible_suppression?.code}
        libelle_phrase_requise={t_ui("Pour confirmer la suppression, saisissez le code de l’établissement")}
        libelle_confirmation={t_ui("Supprimer définitivement")}
      />

      <ModaleConfirmationAction
        ouverte={Boolean(cible_suspension)}
        sur_fermeture={() => definir_cible_suspension(null)}
        sur_confirmation={() => {
          if (cible_suspension) basculer_statut_etablissement(cible_suspension.id);
        }}
        tonalite="avertissement"
        titre={t_ui("Suspendre {p0}", { p0: cible_suspension?.nom_court ?? '' })}
        sous_titre={t_ui("{p0} · Code {p1}", { p0: cible_suspension?.nom ?? '', p1: cible_suspension?.code ?? '' })}
        description={t_ui("Tous les utilisateurs de cet établissement (hors Super Admin) verront immédiatement un écran de blocage opérationnel jusqu’à réactivation.")}
        note_irreversible={t_ui("Les données restent intégralement conservées et peuvent être réactivées à tout moment.")}
        libelle_confirmation={t_ui("Suspendre l’établissement")}
      />

      <ModaleConfirmationAction
        ouverte={confirmation_reinit_marque}
        sur_fermeture={() => definir_confirmation_reinit_marque(false)}
        sur_confirmation={reinitialiser_configuration_plateforme}
        tonalite="avertissement"
        titre={t_ui("Réinitialiser l’identité marque blanche")}
        sous_titre={configuration_plateforme.nom_plateforme}
        description={t_ui("Le nom de la plateforme, le logo personnalisé, le slogan et les coordonnées opérateur seront remis à leurs valeurs par défaut.")}
        note_irreversible={t_ui("Votre logo téléversé et vos textes personnalisés actuels seront perdus.")}
        libelle_confirmation={t_ui("Réinitialiser la marque")}
      />
    </div>
  );
};
