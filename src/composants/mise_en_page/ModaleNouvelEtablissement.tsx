import React, { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronLeft, ChevronRight, CreditCard, ShieldCheck, Trash2, Upload } from 'lucide-react';
import {
  obtenir_catalogue_forfaits_localise,
  obtenir_definition_forfait,
} from '../../configuration/forfaits_saas';
import {
  calculer_conversion_moyen_paiement,
  DonneesRecuPaiementSaas,
  IdentifiantMoyenPaiementSaas,
  obtenir_moyen_paiement_saas,
} from '../../configuration/paiements_saas';
import { detecter_pays_navigateur, t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import {
  CATALOGUE_DEVISES,
  INDICATIFS_INTERNATIONAUX,
  obtenir_libelle_devise_localise,
  obtenir_nom_pays_localise,
  obtenir_profil_pays_localise,
  PROFILS_PAYS,
  TOUTES_LES_DEVISES,
  TOUS_LES_PAYS,
} from '../../configuration/regions_devises';
import { obtenir_terminologie } from '../../configuration/terminologie';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  AutoriteTutelleConfig,
  CodeDevise,
  CodePays,
  ConfigurationEtablissement,
  ElementPedagogique,
  OrganisationReseau,
  TypeEtablissement,
  TypeEtablissementConfig,
  UniteAcademique,
} from '../../modeles/erp';
import { traiter_image_logo } from '../../utilitaires/image_logo';
import {
  decomposer_telephone_pour_formulaire,
  formater_numero_local,
  obtenir_indicatif_verrouille,
  valider_courriel,
  valider_fuseau_iana,
  valider_telephone_pays,
} from '../../utilitaires/validation_metier';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import {
  charger_catalogue_configuration_api,
  creer_session_paiement_en_ligne_api,
  est_mode_backend_actif,
  est_url_checkout_securisee,
  lister_organisations_reseau_api,
  lister_tout_api,
  suivre_evenement_funnel_api,
  valider_code_promo_api,
} from '../../services/client_api_django';
import { BoutonConnexionGoogle } from '../authentification/BoutonConnexionGoogle';
import { AvatarUtilisateur } from '../interface/AvatarUtilisateur';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { Bouton } from '../interface/Bouton';
import { ChampMotDePasse } from '../interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../interface/JaugeForceMotDePasse';
import { LogoEtablissement } from '../interface/LogoEtablissement';
import { Modale } from '../interface/Modale';
import { LogoMoyenPaiement } from '../paiements/LogoMoyenPaiement';
import { PanneauPaiementSaas } from '../paiements/PanneauPaiementSaas';

export const ModaleNouvelEtablissement: React.FC = () => {
  const { langue, locale } = utiliserTraduction();
  const est_en_ligne = useOnlineStatus();
  const connexion_google_active = est_mode_backend_actif();
  const {
    modale_nouvel_etablissement_ouverte,
    definir_modale_nouvel_etablissement_ouverte,
    offre_saas_creation_selectionnee,
    configuration_plateforme,
    creer_etablissement_complet,
    connecter_avec_google,
    utilisateur_actif,
    est_authentifie,
    etablissements,
    utilisateurs,
    ajouter_toast,
  } = utiliserErp();

  const pays_initial = detecter_pays_navigateur();
  const profil_initial = PROFILS_PAYS[pays_initial];
  const fuseau_navigateur =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || profil_initial.fuseau_horaire
      : profil_initial.fuseau_horaire;

  const [etape, definir_etape] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [type, definir_type] = useState<TypeEtablissement>('SCOLAIRE');
  const [code_pays, definir_code_pays] = useState<CodePays>(pays_initial);
  const [nom_pays_personnalise, definir_nom_pays_personnalise] = useState('');
  const [indicatif_personnalise, definir_indicatif_personnalise] = useState(
    INDICATIFS_INTERNATIONAUX[0].indicatif
  );
  const [fuseau_personnalise, definir_fuseau_personnalise] = useState(fuseau_navigateur);
  const [echelle_notation, definir_echelle_notation] = useState<10 | 20 | 100>(
    profil_initial.echelle_notation_defaut
  );
  const [nom, definir_nom] = useState('');
  const [code, definir_code] = useState('');
  const [ville, definir_ville] = useState(
    pays_initial === 'INTL' ? '' : profil_initial.ville_defaut
  );
  const [telephone_local, definir_telephone_local] = useState('');
  const [devise, definir_devise] = useState<CodeDevise>(profil_initial.devise_defaut);
  const [nom_direction, definir_nom_direction] = useState('');
  const [annee_academique, definir_annee_academique] = useState('2026–2027');
  const [libelle_periode, definir_libelle_periode] = useState('1er Trimestre (Oct–Déc)');
  const [demarrer_vierge, definir_demarrer_vierge] = useState(true);
  const [nom_unite_defaut, definir_nom_unite_defaut] = useState('Secondaire — Cycle Terminal');
  const [frais_scolarite_pivot_htg, definir_frais_scolarite_pivot_htg] = useState(286000);
  const [frais_inscription_pivot_htg, definir_frais_inscription_pivot_htg] = useState(42900);
  const [courriel_admin, definir_courriel_admin] = useState('');
  const [telephone_responsable, definir_telephone_responsable] = useState('');
  const [mot_de_passe_admin, definir_mot_de_passe_admin] = useState('');
  const [chargement_google, definir_chargement_google] = useState(false);
  const [erreur_google, definir_erreur_google] = useState<string | null>(null);
  const [offre_saas, definir_offre_saas] =
    useState<ConfigurationEtablissement['offre_saas']>(offre_saas_creation_selectionnee);
  const [mode_activation_saas, definir_mode_activation_saas] = useState<'ESSAI_14J' | 'PAYE'>(
    'ESSAI_14J'
  );
  const [moyen_paiement_saas, definir_moyen_paiement_saas] =
    useState<IdentifiantMoyenPaiementSaas>('MONCASH');
  const [reference_paiement_saas, definir_reference_paiement_saas] = useState('');
  const [simuler_paiement_dev, definir_simuler_paiement_dev] = useState(false);
  const [recu_paiement_etape5, definir_recu_paiement_etape5] =
    useState<DonneesRecuPaiementSaas | null>(null);
  const [url_logo, definir_url_logo] = useState<string | undefined>(undefined);
  const [id_organisation, definir_id_organisation] = useState('');
  const [organisations_dispo, definir_organisations_dispo] = useState<OrganisationReseau[]>([]);
  const [types_dynamiques, definir_types_dynamiques] = useState<TypeEtablissementConfig[]>([]);
  const [tutelles_dynamiques, definir_tutelles_dynamiques] = useState<AutoriteTutelleConfig[]>([]);
  const [autorite_tutelle_saisie, definir_autorite_tutelle_saisie] = useState('');
  const [code_promo_saisi, definir_code_promo_saisi] = useState('');
  const [promo_valide, definir_promo_valide] = useState<{
    code: string;
    montant_usd_brut: number;
    reduction_usd: number;
    montant_usd_net: number;
  } | null>(null);
  const [erreur_promo, definir_erreur_promo] = useState<string | null>(null);
  const [verification_promo_en_cours, definir_verification_promo_en_cours] = useState(false);
  const [courriels_existants_plateforme, definir_courriels_existants_plateforme] = useState<string[]>([]);

  const ref_champ_logo = useRef<HTMLInputElement>(null);
  const ref_utilisateur_prerempli = useRef<string | null>(null);
  const ref_session_funnel = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `fun-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const ref_creation_terminee = useRef(false);

  const essai_gratuit_deja_utilise =
    est_authentifie &&
    (Boolean(utilisateur_actif.essai_gratuit_utilise) ||
      etablissements.some(
        (e) =>
          e.id_proprietaire === utilisateur_actif.id &&
          (e.statut_abonnement_saas === 'ESSAI_14J' || Boolean(e.date_fin_essai_saas))
      ));

  useEffect(() => {
    if (modale_nouvel_etablissement_ouverte) {
      ref_creation_terminee.current = false;
      definir_offre_saas(offre_saas_creation_selectionnee);
      definir_mode_activation_saas(essai_gratuit_deja_utilise ? 'PAYE' : 'ESSAI_14J');
      definir_moyen_paiement_saas('MONCASH');
      definir_reference_paiement_saas('');
      definir_simuler_paiement_dev(false);
      definir_recu_paiement_etape5(null);
      definir_erreur_google(null);
      definir_id_organisation('');
      definir_code_promo_saisi('');
      definir_promo_valide(null);
      definir_erreur_promo(null);
      definir_autorite_tutelle_saisie('');

      if (est_mode_backend_actif()) {
        void charger_catalogue_configuration_api()
          .then((cat) => {
            definir_types_dynamiques(cat.types_etablissements ?? []);
            definir_tutelles_dynamiques(cat.autorites_tutelle ?? []);
          })
          .catch(() => undefined);
        if (utilisateur_actif.est_super_admin_plateforme) {
          void lister_organisations_reseau_api()
            .then((orgs) => definir_organisations_dispo(orgs))
            .catch(() => undefined);
          void lister_tout_api<{ courriel: string }>('/api/plateforme/utilisateurs/')
            .then((comptes) =>
              definir_courriels_existants_plateforme(
                comptes
                  .map((c) => (c.courriel ?? '').trim().toLowerCase())
                  .filter(Boolean)
              )
            )
            .catch(() => undefined);
        } else {
          definir_courriels_existants_plateforme([]);
        }
      }
    }
  }, [
    modale_nouvel_etablissement_ouverte,
    offre_saas_creation_selectionnee,
    utilisateur_actif.est_super_admin_plateforme,
    essai_gratuit_deja_utilise,
  ]);

  useEffect(() => {
    if (!modale_nouvel_etablissement_ouverte) return;
    void suivre_evenement_funnel_api({
      id_session_navigateur: ref_session_funnel.current,
      etape,
      action: 'ENTREE',
      type_etablissement: type,
      code_pays,
      offre_saas,
    });
  }, [modale_nouvel_etablissement_ouverte, etape, type, code_pays, offre_saas]);

  useEffect(() => {
    if (!modale_nouvel_etablissement_ouverte) return;
    const cle_utilisateur = est_authentifie ? utilisateur_actif.id : '__ANONYME__';
    const changement_compte = ref_utilisateur_prerempli.current !== cle_utilisateur;

    if (est_authentifie && utilisateur_actif.nom_complet.trim()) {
      definir_nom_direction((precedent) =>
        changement_compte || !precedent.trim() ? utilisateur_actif.nom_complet : precedent
      );
      definir_courriel_admin((precedent) =>
        changement_compte || !precedent.trim() ? utilisateur_actif.courriel : precedent
      );
      definir_telephone_responsable((precedent) =>
        changement_compte || !precedent.trim() ? utilisateur_actif.telephone || '' : precedent
      );
      definir_mot_de_passe_admin((precedent) => (changement_compte ? '' : precedent));

      if (changement_compte && utilisateur_actif.telephone?.trim()) {
        const decomposition = decomposer_telephone_pour_formulaire(
          utilisateur_actif.telephone,
          code_pays
        );
        if (decomposition) {
          definir_telephone_local(decomposition.telephone_local);
          if (decomposition.code_pays !== code_pays) {
            const profil = PROFILS_PAYS[decomposition.code_pays];
            definir_code_pays(decomposition.code_pays);
            definir_devise(profil.devise_defaut);
            if (decomposition.code_pays !== 'INTL') {
              definir_ville((precedent) => precedent || profil.ville_defaut);
            }
          }
          if (decomposition.indicatif_intl) {
            definir_indicatif_personnalise(decomposition.indicatif_intl);
          }
        }
      }
      if (changement_compte && utilisateur_actif.ville?.trim()) {
        definir_ville(utilisateur_actif.ville.trim());
      }
    } else if (changement_compte) {
      definir_nom_direction('');
      definir_courriel_admin('');
      definir_telephone_responsable('');
      definir_mot_de_passe_admin('');
    }

    ref_utilisateur_prerempli.current = cle_utilisateur;
  }, [
    modale_nouvel_etablissement_ouverte,
    est_authentifie,
    utilisateur_actif.id,
    utilisateur_actif.courriel,
    utilisateur_actif.nom_complet,
    utilisateur_actif.telephone,
    utilisateur_actif.ville,
    code_pays,
  ]);

  const terminologie_apercu = obtenir_terminologie(type);
  const profil_pays = obtenir_profil_pays_localise(code_pays);
  const nom_pays_effectif =
    code_pays === 'INTL'
      ? nom_pays_personnalise.trim() || t_ui('International')
      : profil_pays.nom;
  const indicatif_effectif = obtenir_indicatif_verrouille(code_pays, indicatif_personnalise);
  const validation_telephone = valider_telephone_pays(
    code_pays,
    telephone_local,
    indicatif_personnalise
  );
  const fuseau_effectif =
    code_pays === 'INTL'
      ? fuseau_personnalise.trim() || 'UTC'
      : profil_pays.fuseau_horaire;

  const fuseau_valide = code_pays !== 'INTL' || valider_fuseau_iana(fuseau_personnalise);
  const etape2_valide =
    nom.trim().length >= 2 &&
    ville.trim().length >= 2 &&
    validation_telephone.valide &&
    (code_pays !== 'INTL' || (nom_pays_personnalise.trim().length >= 2 && fuseau_valide));
  const etape3_valide =
    annee_academique.trim().length >= 4 && libelle_periode.trim().length >= 2;
  const etape4_valide = demarrer_vierge || nom_unite_defaut.trim().length >= 2;
  const est_moyen_en_ligne_saas =
    moyen_paiement_saas === 'CARTE_BANCAIRE' || moyen_paiement_saas === 'PAYPAL';
  const etape5_valide =
    frais_inscription_pivot_htg >= 0 &&
    frais_scolarite_pivot_htg >= 0 &&
    (offre_saas === 'Gratuit' ||
      (mode_activation_saas === 'ESSAI_14J' && !essai_gratuit_deja_utilise) ||
      est_moyen_en_ligne_saas ||
      reference_paiement_saas.trim().length >= 4);

  const courriel_admin_propre = courriel_admin.trim().toLowerCase();
  const courriel_admin_valide = valider_courriel(courriel_admin);
  const rattache_utilisateur_courant =
    est_authentifie &&
    courriel_admin_propre === utilisateur_actif.courriel.toLowerCase();
  const courriel_existe_deja =
    courriel_admin_valide &&
    (utilisateurs.some((u) => u.courriel.toLowerCase() === courriel_admin_propre) ||
      (utilisateur_actif.est_super_admin_plateforme &&
        courriels_existants_plateforme.includes(courriel_admin_propre)));
  const rattache_compte_existant_super =
    est_authentifie &&
    utilisateur_actif.est_super_admin_plateforme &&
    !rattache_utilisateur_courant &&
    courriel_existe_deja;
  const rattache_compte_existant =
    rattache_utilisateur_courant || rattache_compte_existant_super;
  const courriel_en_conflit =
    courriel_admin_valide &&
    !rattache_compte_existant &&
    courriel_existe_deja;
  const mot_de_passe_requis = !rattache_compte_existant;
  const mot_de_passe_valide =
    !mot_de_passe_requis || mot_de_passe_admin.trim().length >= 8;
  const telephone_responsable_decomp = telephone_responsable.trim()
    ? decomposer_telephone_pour_formulaire(telephone_responsable, code_pays)
    : null;
  const validation_tel_responsable = telephone_responsable.trim()
    ? valider_telephone_pays(
        telephone_responsable_decomp?.code_pays ?? code_pays,
        telephone_responsable,
        telephone_responsable_decomp?.indicatif_intl ?? indicatif_personnalise
      )
    : null;
  const telephone_responsable_valide =
    !telephone_responsable.trim() || Boolean(validation_tel_responsable?.valide);
  const etape6_valide =
    nom_direction.trim().length >= 2 &&
    courriel_admin_valide &&
    !courriel_en_conflit &&
    mot_de_passe_valide &&
    telephone_responsable_valide;

  const gerer_selection_pays = (c: CodePays) => {
    definir_code_pays(c);
    const profil = PROFILS_PAYS[c];
    definir_ville(c === 'INTL' ? '' : profil.ville_defaut);
    definir_telephone_local('');
    definir_devise(profil.devise_defaut);
    definir_echelle_notation(type === 'PRO' ? 100 : profil.echelle_notation_defaut);
  };

  const gerer_selection_type = (t: TypeEtablissement) => {
    definir_type(t);
    definir_echelle_notation(t === 'PRO' ? 100 : PROFILS_PAYS[code_pays].echelle_notation_defaut);
    if (t === 'PRO') {
      definir_libelle_periode('Session Octobre 2026');
      definir_nom_unite_defaut('Électricité Bâtiment & Solaire');
      definir_frais_scolarite_pivot_htg(143000);
      definir_frais_inscription_pivot_htg(14300);
    } else if (t === 'SCOLAIRE') {
      definir_libelle_periode('1er Trimestre (Oct–Déc)');
      definir_nom_unite_defaut('Secondaire — Cycle Terminal');
      definir_frais_scolarite_pivot_htg(286000);
      definir_frais_inscription_pivot_htg(35750);
    } else {
      definir_libelle_periode('Semestre 1 (Automne)');
      definir_nom_unite_defaut('Licence 1 — Sciences Informatiques');
      definir_frais_scolarite_pivot_htg(357500);
      definir_frais_inscription_pivot_htg(42900);
    }
  };

  const gerer_connexion_google_assistant = async (id_token: string) => {
    if (chargement_google || !est_en_ligne) return;
    definir_erreur_google(null);
    definir_chargement_google(true);
    try {
      const resultat = await connecter_avec_google(id_token, {
        rester_dans_assistant_creation: true,
      });
      if (!resultat.ok) {
        definir_erreur_google(resultat.erreur ?? t_ui("Connexion Google impossible."));
      }
    } catch (erreur: unknown) {
      definir_erreur_google(
        erreur instanceof Error ? erreur.message : t_ui("Connexion Google impossible.")
      );
    } finally {
      definir_chargement_google(false);
    }
  };

  const gerer_fermeture = (est_terminee = false) => {
    if (!est_terminee && !ref_creation_terminee.current) {
      void suivre_evenement_funnel_api({
        id_session_navigateur: ref_session_funnel.current,
        etape,
        action: 'ABANDON',
        type_etablissement: type,
        code_pays,
        offre_saas,
      });
    }
    definir_modale_nouvel_etablissement_ouverte(false);
    definir_etape(1);
  };

  const verifier_code_promo = async () => {
    const code_net = code_promo_saisi.trim().toUpperCase();
    if (!code_net) {
      definir_promo_valide(null);
      definir_erreur_promo(null);
      return;
    }
    if (!est_mode_backend_actif()) {
      definir_erreur_promo(t_ui("Les codes promo nécessitent la connexion au serveur."));
      return;
    }
    definir_verification_promo_en_cours(true);
    definir_erreur_promo(null);
    try {
      const res = await valider_code_promo_api(code_net, offre_saas);
      definir_promo_valide({
        code: res.code,
        montant_usd_brut: res.montant_usd_brut,
        reduction_usd: res.reduction_usd,
        montant_usd_net: res.montant_usd_net,
      });
      ajouter_toast({
        titre: t_ui("Code promo appliqué : {p0}", { p0: res.code }),
        description: `-$${res.reduction_usd.toFixed(2)} USD`,
        variante: 'success',
      });
    } catch (err) {
      definir_promo_valide(null);
      definir_erreur_promo(err instanceof Error ? err.message : t_ui("Code promotionnel invalide."));
    } finally {
      definir_verification_promo_en_cours(false);
    }
  };

  const gerer_fichier_logo = async (evenement: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = evenement.target.files?.[0];
    if (!fichier) return;
    try {
      const url_donnees = await traiter_image_logo(fichier, 256);
      definir_url_logo(url_donnees);
    } catch (erreur) {
      ajouter_toast({
        titre: erreur instanceof Error ? erreur.message : t_ui("Impossible de charger ce logo"),
        variante: 'error',
      });
    } finally {
      if (ref_champ_logo.current) ref_champ_logo.current.value = '';
    }
  };

  const [creation_en_cours, definir_creation_en_cours] = useState(false);

  const gerer_creation = async () => {
    if (!etape2_valide) {
      ajouter_toast({
        titre: !validation_telephone.valide
          ? t_ui("Numéro de téléphone invalide")
          : t_ui("Informations d’identité incomplètes"),
        description: !validation_telephone.valide
          ? validation_telephone.erreur
          : t_ui("Vérifiez le nom officiel, la ville, le pays et le fuseau horaire."),
        variante: 'error',
      });
      definir_etape(2);
      return;
    }

    if (!etape3_valide) {
      ajouter_toast({
        titre: t_ui("Période académique requise"),
        description: t_ui("Renseignez l’année académique et la période en cours."),
        variante: 'error',
      });
      definir_etape(3);
      return;
    }

    if (!etape4_valide) {
      ajouter_toast({
        titre: t_ui("Structure initiale incomplète"),
        description: t_ui("Indiquez le nom de la première {p0}.", { p0: terminologie_apercu.unite_singulier.toLowerCase() }),
        variante: 'error',
      });
      definir_etape(4);
      return;
    }

    if (!etape5_valide) {
      ajouter_toast({
        titre: t_ui("Tarifs ou référence SaaS invalides"),
        description:
          t_ui("Les frais doivent être positifs et une référence de règlement est requise pour un forfait payé."),
        variante: 'error',
      });
      definir_etape(5);
      return;
    }

    if (!etape6_valide) {
      ajouter_toast({
        titre: !telephone_responsable_valide
          ? t_ui("Numéro de téléphone du responsable invalide")
          : t_ui("Compte responsable invalide"),
        description: !telephone_responsable_valide
          ? validation_tel_responsable?.erreur
          : courriel_en_conflit
            ? t_ui("Ce courriel administrateur existe déjà sur la plateforme.")
            : t_ui("Renseignez un nom de responsable, un courriel valide et un mot de passe d’au moins 8 caractères."),
        variante: 'error',
      });
      return;
    }

    const code_nettoye = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const nom_sigle = nom.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const code_propre = (code_nettoye || nom_sigle.slice(0, 3) || 'ETB').slice(0, 4);
    const id = `t-custom-${Date.now()}`;
    const echelle_finale: 10 | 20 | 100 = type === 'PRO' ? 100 : echelle_notation;
    const note_passage_finale =
      echelle_finale === 100 ? 60 : echelle_finale === 20 ? 10 : 5;

    const moyen_def = obtenir_moyen_paiement_saas(moyen_paiement_saas);
    const forfait_choisi = obtenir_definition_forfait(
      offre_saas,
      undefined,
      configuration_plateforme.tarifs_forfaits_usd,
      'USD',
      132
    );
    const montant_net_usd = promo_valide
      ? promo_valide.montant_usd_net
      : forfait_choisi.prix_mensuel_usd;
    const conversion_saas = calculer_conversion_moyen_paiement(
      montant_net_usd,
      moyen_def,
      langue
    );
    const paiement_saisi = offre_saas !== 'Gratuit' && mode_activation_saas === 'PAYE';
    const paiement_en_ligne =
      paiement_saisi && (moyen_def.id === 'CARTE_BANCAIRE' || moyen_def.id === 'PAYPAL');

    const nouvel_etablissement: ConfigurationEtablissement & { code_promo?: string } = {
      id,
      code: code_propre,
      nom: nom.trim(),
      nom_court: nom.trim().slice(0, 22),
      type,
      code_pays,
      nom_pays: nom_pays_effectif,
      fuseau_horaire: fuseau_effectif,
      autorite_tutelle: autorite_tutelle_saisie.trim() || profil_pays.autorite_tutelle,
      ville: ville.trim(),
      adresse: `${ville.trim()}, ${nom_pays_effectif}`,
      telephone: validation_telephone.numero_normalise,
      courriel: courriel_admin.trim(),
      annee_academique: annee_academique.trim(),
      libelle_periode_courante: libelle_periode.trim(),
      devise_defaut: devise,
      taux_change_usd: 132,
      format_matricule: `${code_propre}-26-{SEQ}`,
      echelle_notation: echelle_finale,
      note_passage: type === 'PRO' ? 70 : note_passage_finale,
      couleur_accent: type === 'PRO' ? 'amber' : type === 'SCOLAIRE' ? 'blue' : 'violet',
      devise_etablissement: 'Savoir, Rigueur et Ouverture Mondiale',
      url_logo,
      titre_direction:
        type === 'UNIVERSITE'
          ? 'Recteur'
          : type === 'PRO'
            ? 'Directeur du centre'
            : 'Directeur d’établissement',
      nom_direction: nom_direction.trim() || 'Direction Générale',
      code_sceau: `SCEAU-${code_propre}-${code_pays}`,
      services_actifs: {
        bibliotheque: true,
        cantine: type === 'SCOLAIRE',
        transport: type === 'SCOLAIRE',
        infirmerie: true,
        anciens: true,
      },
      offre_saas,
      statut_abonnement_saas:
        offre_saas === 'Gratuit'
          ? 'GRATUIT'
          : paiement_en_ligne
            ? 'EN_ATTENTE_PAIEMENT'
            : paiement_saisi
              ? simuler_paiement_dev
                ? 'PAYE'
                : 'EN_ATTENTE_PAIEMENT'
              : 'ESSAI_14J',
      date_fin_essai_saas:
        offre_saas !== 'Gratuit' && mode_activation_saas === 'ESSAI_14J'
          ? new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
          : undefined,
      reference_paiement_saas:
        paiement_saisi && !paiement_en_ligne
          ? reference_paiement_saas.trim() || `PAY-${Date.now().toString().slice(-6)}`
          : undefined,
      moyen_paiement_saas: paiement_saisi ? moyen_def.id : undefined,
      devise_paiement_saas: paiement_saisi ? moyen_def.devise : undefined,
      taux_change_paiement_saas: paiement_saisi ? moyen_def.taux_usd : undefined,
      montant_paiement_saas: paiement_saisi ? conversion_saas.montant_converti : undefined,
      coordonnees_paiement_saas: paiement_saisi ? moyen_def.coordonnees_resume : undefined,
      date_paiement_saas:
        paiement_saisi && !paiement_en_ligne ? new Date().toISOString() : undefined,
      bloquer_documents_si_impaye: true,
      ...(id_organisation ? { id_organisation } : {}),
      ...(paiement_saisi && promo_valide ? { code_promo: promo_valide.code } : {}),
    };

    const id_unite = `u-init-${Date.now()}`;
    const nouvelle_unite: UniteAcademique = {
      id: id_unite,
      id_etablissement: id,
      code: `${code_propre}-01`,
      nom: nom_unite_defaut.trim() || terminologie_apercu.unite_singulier,
      categorie: terminologie_apercu.libelle_type_complet,
      niveau_ou_duree: type === 'PRO' ? '6 mois' : type === 'SCOLAIRE' ? 'Annuel' : 'Semestriel',
      capacite: 35,
      frais_inscription_htg: frais_inscription_pivot_htg,
      frais_scolarite_htg: frais_scolarite_pivot_htg,
      repartition_facturation: terminologie_apercu.libelle_modele_facturation,
      responsable_nom: nom_direction.trim() || 'Responsable pédagogique',
    };

    const nouvel_element: ElementPedagogique = {
      id: `pi-init-${Date.now()}`,
      id_etablissement: id,
      id_unite,
      code: `${code_propre}-MOD1`,
      nom:
        type === 'PRO'
          ? 'Module Pratique Fondamental'
          : type === 'SCOLAIRE'
            ? 'Mathématiques'
            : 'UE Fondamentale 101',
      nature: type === 'PRO' ? 'MODULE_PRATIQUE' : type === 'SCOLAIRE' ? 'MATIERE' : 'UE',
      coefficient_ou_credits: type === 'PRO' ? 120 : 5,
      volume_horaire_total: 60,
      id_enseignant: 'st-init',
      libelle_periode,
    };

    const telephone_fondateur_final =
      validation_tel_responsable?.valide
        ? validation_tel_responsable.numero_normalise
        : validation_telephone.numero_normalise;

    definir_creation_en_cours(true);
    try {
      let etab_cree_serveur: ConfigurationEtablissement | null = null;
      const ok = await creer_etablissement_complet(
        nouvel_etablissement,
        demarrer_vierge ? [] : [nouvelle_unite],
        demarrer_vierge ? [] : [nouvel_element],
        {
          nom_complet: nom_direction.trim(),
          courriel: courriel_admin.trim(),
          telephone: telephone_fondateur_final,
          mot_de_passe: mot_de_passe_admin.trim(),
        },
        {
          simuler_confirmation: paiement_saisi && !paiement_en_ligne && simuler_paiement_dev,
          rattacher_compte_existant: rattache_compte_existant,
          sur_etablissement_cree: (etab) => {
            etab_cree_serveur = etab;
          },
        }
      );
      if (!ok) return;
      ref_creation_terminee.current = true;
      void suivre_evenement_funnel_api({
        id_session_navigateur: ref_session_funnel.current,
        etape: 6,
        action: 'TERMINEE',
        type_etablissement: type,
        code_pays,
        offre_saas,
      });

      if (paiement_en_ligne) {
        const etab_cible = etab_cree_serveur as ConfigurationEtablissement | null;
        if (est_mode_backend_actif() && etab_cible) {
          try {
            const origine =
              typeof window !== 'undefined' ? window.location.origin : '';
            const session = await creer_session_paiement_en_ligne_api(etab_cible.id, {
              offre_saas,
              moyen_paiement_saas: moyen_def.id as 'CARTE_BANCAIRE' | 'PAYPAL',
              ...(promo_valide?.code ? { code_promo: promo_valide.code } : {}),
              ...(origine
                ? {
                    success_url: `${origine}/?paiement=succes&etab=${encodeURIComponent(etab_cible.id)}`,
                    cancel_url: `${origine}/?paiement=annule&etab=${encodeURIComponent(etab_cible.id)}`,
                  }
                : {}),
            });
            if (est_url_checkout_securisee(session.checkout_url)) {
              window.location.assign(session.checkout_url);
              return;
            }
            ajouter_toast({
              titre: t_ui("Session de paiement incomplète"),
              description: t_ui(
                "Votre établissement est créé en attente de paiement. Vous pourrez finaliser le règlement dans Paramètres."
              ),
              variante: 'warning',
            });
          } catch (err) {
            ajouter_toast({
              titre:
                moyen_def.id === 'CARTE_BANCAIRE'
                  ? t_ui("Passerelle Stripe non disponible")
                  : t_ui("Passerelle PayPal non disponible"),
              description:
                err instanceof Error
                  ? `${err.message} ${t_ui("Votre établissement reste prêt en attente de paiement dans Paramètres.")}`
                  : t_ui("Votre établissement reste prêt en attente de paiement dans Paramètres."),
              variante: 'warning',
            });
          }
        } else {
          ajouter_toast({
            titre: t_ui("Paiement en ligne en attente"),
            description: t_ui(
              "La redirection Stripe / PayPal nécessite le backend actif et les clés serveur configurées."
            ),
            variante: 'warning',
          });
        }
      }

      gerer_fermeture(true);
      definir_nom('');
      definir_code('');
      definir_telephone_local('');
      definir_nom_direction('');
      definir_courriel_admin('');
      definir_telephone_responsable('');
      definir_mot_de_passe_admin('');
      definir_url_logo(undefined);
    } finally {
      definir_creation_en_cours(false);
    }
  };

  return (
    <Modale
      ouverte={modale_nouvel_etablissement_ouverte}
      sur_fermeture={() => gerer_fermeture(false)}
      titre={t_ui("Assistant de création d’établissement (6 étapes)")}
      sous_titre={t_ui("Pré-remplissage intelligent des unités, tarifs et terminologie")}
      classe_largeur_max={etape === 5 && offre_saas !== 'Gratuit' && mode_activation_saas === 'PAYE' ? 'max-w-3xl' : 'max-w-2xl'}
      pied_page={
        <>
          {etape > 1 ? (
            <Bouton
              variante="secondaire"
              onClick={() => definir_etape((precedente) => (precedente - 1) as typeof etape)}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t_ui("Précédent")}</span>
            </Bouton>
          ) : (
            <Bouton variante="fantome" onClick={() => gerer_fermeture(false)}>
              {t_ui("Annuler")}
            </Bouton>
          )}
          {etape < 6 ? (
            <Bouton
              variante="principal"
              onClick={() => {
                void suivre_evenement_funnel_api({
                  id_session_navigateur: ref_session_funnel.current,
                  etape,
                  action: 'VALIDATION',
                  type_etablissement: type,
                  code_pays,
                  offre_saas,
                });
                definir_etape((precedente) => (precedente + 1) as typeof etape);
              }}
              disabled={
                (etape === 2 && !etape2_valide) ||
                (etape === 3 && !etape3_valide) ||
                (etape === 4 && !etape4_valide) ||
                (etape === 5 && !etape5_valide)
              }
            >
              <span>{t_ui("Continuer")}</span>
              <ChevronRight className="w-4 h-4" />
            </Bouton>
          ) : (
            <Bouton
              variante="principal"
              onClick={() => void gerer_creation()}
              disabled={!etape6_valide || creation_en_cours}
            >
              <Check className="w-4 h-4" />
              <span>
                {creation_en_cours
                  ? t_ui("Création en cours...")
                  : t_ui("Créer et basculer vers cet établissement")}
              </span>
            </Bouton>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-5 pb-3 border-b border-slate-200 dark:border-slate-800">
        {[
          '1. Type',
          '2. Identité',
          '3. Année',
          '4. Structure',
          '5. Tarifs',
          '6. Utilisateurs',
        ].map((libelle, indice) => (
          <span
            key={libelle}
            className={
              etape === indice + 1
                ? 'font-semibold text-indigo-600 dark:text-indigo-400'
                : etape > indice + 1
                  ? 'text-emerald-600'
                  : ''
            }
          >
            {t_ui(libelle)}
          </span>
        ))}
      </div>

      {etape === 1 && (
        <div className="space-y-3">
          {!est_authentifie && connexion_google_active ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t_ui("Créer avec votre compte Google")}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t_ui("Récupérez votre nom, prénom, courriel et photo automatiquement, sans mot de passe à créer.")}
                </p>
                {erreur_google && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{erreur_google}</p>
                )}
              </div>
              <BoutonConnexionGoogle
                sur_credential={gerer_connexion_google_assistant}
                en_cours={chargement_google}
                hors_ligne={!est_en_ligne}
                className="shrink-0 w-full sm:w-[250px]"
              />
            </div>
          ) : est_authentifie ? (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 px-3 py-2.5 flex items-center gap-2.5 text-xs">
              <AvatarUtilisateur utilisateur={utilisateur_actif} taille="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                  {utilisateur_actif.nom_complet} · {utilisateur_actif.courriel}
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  {t_ui("Vos nom, prénom et téléphone seront conservés sur votre profil après création.")}
                </p>
              </div>
            </div>
          ) : null}

          {(['PRO', 'SCOLAIRE', 'UNIVERSITE'] as TypeEtablissement[]).map((type_cand) => {
            const dictionnaire = obtenir_terminologie(type_cand);
            const est_selectionne = type === type_cand;
            return (
              <button
                key={type_cand}
                type="button"
                onClick={() => gerer_selection_type(type_cand)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  est_selectionne
                    ? 'border-indigo-600 bg-indigo-50/50 dark:border-indigo-400 dark:bg-indigo-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <BadgeTypeEtablissement type={type_cand} />
                    <span className="font-semibold text-sm">
                      {dictionnaire.libelle_type_complet}
                    </span>
                  </div>
                  {est_selectionne && <Check className="w-4 h-4 text-indigo-600" />}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {dictionnaire.apprenant_pluriel} · {dictionnaire.unite_pluriel} ·{' '}
                  {dictionnaire.libelle_modele_facturation}
                </p>
              </button>
            );
          })}
          {types_dynamiques.filter((t_dyn) => t_dyn.est_actif && !t_dyn.est_systeme).length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-500">
                {t_ui("Spécialisations plateforme disponibles")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {types_dynamiques
                  .filter((t_dyn) => t_dyn.est_actif && !t_dyn.est_systeme)
                  .map((t_dyn) => (
                    <button
                      key={t_dyn.id}
                      type="button"
                      onClick={() => gerer_selection_type(t_dyn.categorie_systeme)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {t_dyn.libelle} ({t_dyn.categorie_systeme})
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {etape === 2 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">{t_ui("Nom officiel *")}</label>
            <input
              type="text"
              required
              minLength={2}
              value={nom}
              onChange={(evenement) => definir_nom(evenement.target.value)}
              placeholder={t_ui("ex. Campus International Saint-Exupéry")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            {nom.length > 0 && nom.trim().length < 2 && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {t_ui("Indiquez au moins 2 caractères pour le nom de l’établissement.")}
              </p>
            )}
          </div>
          <div>
            <label className="block font-semibold mb-1">{t_ui("Sigle")}</label>
            <input
              type="text"
              maxLength={4}
              value={code}
              onChange={(evenement) =>
                definir_code(evenement.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
              }
              placeholder="CISE"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">{t_ui("Pays / Région")}</label>
            <select
              value={code_pays}
              onChange={(evenement) => gerer_selection_pays(evenement.target.value as CodePays)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {TOUS_LES_PAYS.map((c) => (
                <option key={c} value={c}>
                  {obtenir_nom_pays_localise(c)}
                  {c !== 'INTL' ? t_ui("({p0})", { p0: PROFILS_PAYS[c].indicatif_telephonique }) : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{t_ui("Ville *")}</label>
            <input
              type="text"
              required
              minLength={2}
              value={ville}
              onChange={(evenement) => definir_ville(evenement.target.value)}
              placeholder={t_ui("ex. Lyon, Montréal, Abidjan, Tokyo...")}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            {ville.trim().length < 2 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                {t_ui("Ville obligatoire (min. 2 caractères).")}
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">
              {t_ui("Téléphone officiel * (indicatif verrouillé :")} {indicatif_effectif})
            </label>
            <div className="flex items-stretch rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950 focus-within:ring-2 focus-within:ring-indigo-500/30">
              {code_pays === 'INTL' ? (
                <select
                  value={indicatif_personnalise}
                  onChange={(e) => definir_indicatif_personnalise(e.target.value)}
                  aria-label={t_ui("Indicatif international")}
                  className="px-2.5 py-2 text-xs font-mono font-semibold bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 shrink-0"
                >
                  {INDICATIFS_INTERNATIONAUX.map((item) => (
                    <option key={item.indicatif} value={item.indicatif}>
                      {t_ui(item.pays)}
                    </option>
                  ))}
                </select>
              ) : (
                <span
                  title={t_ui("Indicatif officiel verrouillé pour {p0}", { p0: profil_pays.nom })}
                  className="px-3 py-2 text-sm font-mono font-semibold bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 select-none shrink-0"
                >
                  {indicatif_effectif}
                </span>
              )}
              <input
                type="tel"
                inputMode="numeric"
                value={telephone_local}
                onChange={(evenement) => {
                  const brut = evenement.target.value.replace(/\D/g, '').slice(0, 12);
                  definir_telephone_local(formater_numero_local(brut));
                }}
                placeholder={profil_pays.validation_telephone.exemple_local}
                className="flex-1 min-w-0 px-3 py-2 text-sm font-mono bg-transparent focus:outline-none"
              />
            </div>
            {telephone_local.length > 0 && !validation_telephone.valide ? (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {validation_telephone.erreur}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">
                {t_ui("Format requis (")}{profil_pays.nom}) : {profil_pays.validation_telephone.format_masque}{' '}
                {t_ui("· Ex :")} {indicatif_effectif} {profil_pays.validation_telephone.exemple_local}
              </p>
            )}
          </div>
          {code_pays === 'INTL' && (
            <>
              <div>
                <label className="block font-semibold mb-1">{t_ui("Nom du pays *")}</label>
                <input
                  type="text"
                  value={nom_pays_personnalise}
                  onChange={(e) => definir_nom_pays_personnalise(e.target.value)}
                  placeholder={t_ui("ex. Colombie, Japon, Tunisie...")}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">{t_ui("Fuseau horaire (IANA) *")}</label>
                <input
                  type="text"
                  value={fuseau_personnalise}
                  onChange={(e) => definir_fuseau_personnalise(e.target.value)}
                  placeholder={t_ui("ex. Africa/Tunis")}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                {!fuseau_valide && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                    {t_ui("Fuseau IANA invalide (exemples : Europe/Paris, Africa/Tunis, Asia/Tokyo, UTC).")}
                  </p>
                )}
              </div>
            </>
          )}
          {tutelles_dynamiques.filter((t) => t.est_actif && t.code_pays === code_pays).length > 0 && (
            <div className="sm:col-span-3">
              <label className="block font-semibold mb-1">{t_ui("Autorité de tutelle")}</label>
              <select
                value={autorite_tutelle_saisie}
                onChange={(e) => definir_autorite_tutelle_saisie(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">{profil_pays.autorite_tutelle}</option>
                {tutelles_dynamiques
                  .filter((t) => t.est_actif && t.code_pays === code_pays)
                  .map((t) => (
                    <option key={t.id} value={t.sigle || t.nom}>
                      {t.sigle} — {t.nom}
                    </option>
                  ))}
              </select>
            </div>
          )}
          {utilisateur_actif.est_super_admin_plateforme && organisations_dispo.length > 0 && (
            <div className="sm:col-span-3">
              <label className="block font-semibold mb-1">
                {t_ui("Organisation / Réseau multi-campus (optionnel)")}
              </label>
              <select
                value={id_organisation}
                onChange={(e) => definir_id_organisation(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">{t_ui("Établissement indépendant")}</option>
                {organisations_dispo
                  .filter((o) => o.est_actif)
                  .map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.nom} ({org.code})
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="sm:col-span-3 flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 mt-1">
            <LogoEtablissement
              type={type}
              code={(code.trim() || nom.slice(0, 3) || 'ETB').toUpperCase()}
              url_logo={url_logo}
              nom={nom || t_ui("Nouvel établissement")}
              taille="moyen"
            />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Logo de l’établissement (optionnel)")}
              </div>
              <div className="text-[11px] text-slate-500">
                {t_ui("PNG, JPG, SVG ou WebP — modifiable à tout moment dans Paramètres.")}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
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
                <span>{url_logo ? t_ui("Changer") : t_ui("Importer")}</span>
              </Bouton>
              {url_logo && (
                <Bouton
                  type="button"
                  variante="fantome"
                  taille="sm"
                  onClick={() => definir_url_logo(undefined)}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                </Bouton>
              )}
            </div>
          </div>
        </div>
      )}

      {etape === 3 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">{t_ui("Année académique *")}</label>
            <input
              type="text"
              required
              minLength={4}
              value={annee_academique}
              onChange={(evenement) => definir_annee_academique(evenement.target.value)}
              placeholder={t_ui("ex. 2026–2027")}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            {annee_academique.trim().length < 4 && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {t_ui("Année académique obligatoire (ex. 2026–2027).")}
              </p>
            )}
          </div>
          <div>
            <label className="block font-semibold mb-1">
              {terminologie_apercu.periode_singulier} {t_ui("en cours *")}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={libelle_periode}
              onChange={(evenement) => definir_libelle_periode(evenement.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            {libelle_periode.trim().length < 2 && (
              <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                {t_ui("Libellé de période obligatoire.")}
              </p>
            )}
          </div>
          {type !== 'PRO' && (
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">{t_ui("Échelle de notation officielle")}</label>
              <select
                value={echelle_notation}
                onChange={(evenement) =>
                  definir_echelle_notation(Number(evenement.target.value) as 10 | 20 | 100)
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value={20}>{t_ui("Sur 20 (Système francophone / européen)")}</option>
                <option value={100}>{t_ui("Sur 100 (Amérique du Nord / Pourcentage)")}</option>
                <option value={10}>{t_ui("Sur 10 (Primaire / Amérique latine)")}</option>
              </select>
            </div>
          )}
        </div>
      )}

      {etape === 4 && (
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            {t_ui("Choisissez l’état initial des données de votre établissement (toujours isolé des autres écoles) :")}
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => definir_demarrer_vierge(true)}
              className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                demarrer_vierge
                  ? 'border-indigo-600 bg-indigo-50/60 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {t_ui("Démarrer avec un espace 100% vierge (Recommandé)")}
                </span>
                {demarrer_vierge && (
                  <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                )}
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                0 {terminologie_apercu.unite_singulier.toLowerCase()}, 0{' '}
                {terminologie_apercu.contenu_singulier.toLowerCase()}, 0{' '}
                {terminologie_apercu.apprenant_singulier.toLowerCase()}{t_ui(", 0 paiement — vous créez tout à votre rythme.")}
              </p>
            </button>

            <button
              type="button"
              onClick={() => definir_demarrer_vierge(false)}
              className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                !demarrer_vierge
                  ? 'border-indigo-600 bg-indigo-50/60 dark:border-indigo-400 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {t_ui("Créer une première")} {terminologie_apercu.unite_singulier.toLowerCase()} {t_ui("dès maintenant")}
                </span>
                {!demarrer_vierge && (
                  <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                )}
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-1">
                {t_ui("Aucun")} {terminologie_apercu.apprenant_singulier.toLowerCase()} {t_ui("ni paiement pré-rempli, uniquement votre 1ère")}{' '}
                {terminologie_apercu.unite_singulier.toLowerCase()}.
              </p>
            </button>
          </div>

          {!demarrer_vierge && (
            <div className="pt-1">
              <label className="block font-semibold mb-1">
                {t_ui("Nom de la première")} {terminologie_apercu.unite_singulier.toLowerCase()} *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={nom_unite_defaut}
                onChange={(evenement) => definir_nom_unite_defaut(evenement.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {nom_unite_defaut.trim().length < 2 && (
                <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                  {t_ui("Indiquez un nom valide (min. 2 caractères).")}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {etape === 5 && (
        <div className="space-y-4 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block font-semibold">{t_ui("Forfait SaaS de l’établissement")}</label>
              <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                {t_ui("Sélectionné :")} {t_ui(offre_saas)} ({obtenir_definition_forfait(offre_saas, undefined, configuration_plateforme.tarifs_forfaits_usd, devise, 132).libelle_prix}{t_ui("/mois)")}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {obtenir_catalogue_forfaits_localise(
                undefined,
                configuration_plateforme.tarifs_forfaits_usd,
                devise,
                132
              ).map((forfait_option) => {
                const actif = offre_saas === forfait_option.nom;
                return (
                  <button
                    key={forfait_option.nom}
                    type="button"
                    onClick={() => definir_offre_saas(forfait_option.nom)}
                    className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      actif
                        ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {t_ui(forfait_option.nom)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {forfait_option.libelle_prix}{t_ui("/mois")}
                        </span>
                        {actif && (
                          <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {forfait_option.libelle_quota}
                    </div>
                  </button>
                );
              })}
            </div>

            {offre_saas === 'Gratuit' ? (
              <div className="mt-2.5 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{t_ui("Forfait Gratuit (0 $/mois) :")}</strong> {t_ui("aucun paiement requis. Accès immédiat au tableau de bord avec un quota de 30 apprenants.")}
                </span>
              </div>
            ) : (
              <div className="mt-2.5 p-3 rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-amber-900 dark:text-amber-200">
                    {t_ui("Activation du forfait payant (")}{t_ui(offre_saas)} ·{' '}
                    {obtenir_definition_forfait(offre_saas, undefined, configuration_plateforme.tarifs_forfaits_usd, devise, 132).libelle_prix}{t_ui("/mois)")}
                  </span>
                  <button
                    type="button"
                    onClick={() => definir_offre_saas('Gratuit')}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {t_ui("Passer plutôt au forfait Gratuit (0 $)")}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={essai_gratuit_deja_utilise}
                    onClick={() => {
                      if (!essai_gratuit_deja_utilise) definir_mode_activation_saas('ESSAI_14J');
                    }}
                    className={`text-left p-2 rounded-lg border ${
                      essai_gratuit_deja_utilise
                        ? 'opacity-60 cursor-not-allowed border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/50'
                        : mode_activation_saas === 'ESSAI_14J'
                          ? 'cursor-pointer border-amber-600 bg-white dark:bg-slate-900'
                          : 'cursor-pointer border-amber-200/70 dark:border-amber-800/60 bg-white/50 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2">
                      <span>{t_ui("Essai gratuit 14 jours")}</span>
                      {essai_gratuit_deja_utilise && (
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {t_ui("Déjà utilisé")}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {essai_gratuit_deja_utilise
                        ? t_ui("Un seul essai gratuit de 14 jours est accordé par propriétaire de compte.")
                        : t_ui("Sans paiement immédiat · statut marqué « Essai (non payé) »")}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => definir_mode_activation_saas('PAYE')}
                    className={`text-left p-2 rounded-lg border cursor-pointer ${
                      mode_activation_saas === 'PAYE'
                        ? 'border-emerald-600 bg-white dark:bg-slate-900'
                        : 'border-amber-200/70 dark:border-amber-800/60 bg-white/50 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t_ui("Payer maintenant (9 moyens)")}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t_ui("Stripe, PayPal, Moncash, Natcash, Sogebank, Unibank, Zelle")}
                    </div>
                  </button>
                </div>

                {mode_activation_saas === 'PAYE' && (
                  <div className="space-y-3">
                    {est_mode_backend_actif() && (
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1.5">
                        <label className="block font-semibold">
                          {t_ui("Code promotionnel SaaS (optionnel)")}
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={code_promo_saisi}
                            onChange={(e) => {
                              definir_code_promo_saisi(e.target.value.toUpperCase());
                              definir_promo_valide(null);
                              definir_erreur_promo(null);
                            }}
                            placeholder="RENTREE26"
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase"
                          />
                          <Bouton
                            type="button"
                            variante="secondaire"
                            taille="sm"
                            disabled={verification_promo_en_cours || !code_promo_saisi.trim()}
                            onClick={() => void verifier_code_promo()}
                          >
                            {t_ui("Appliquer")}
                          </Bouton>
                        </div>
                        {promo_valide && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                            {t_ui("Réduction appliquée : -${p0} USD → Net ${p1} USD/mois", {
                              p0: promo_valide.reduction_usd.toFixed(2),
                              p1: promo_valide.montant_usd_net.toFixed(2),
                            })}
                          </div>
                        )}
                        {erreur_promo && (
                          <div className="text-[11px] text-red-600 dark:text-red-400">
                            {erreur_promo}
                          </div>
                        )}
                      </div>
                    )}
                    <PanneauPaiementSaas
                      type_operation_recu="ABONNEMENT"
                      titre_objet={`${t_ui("Forfait")} ${t_ui(offre_saas)}`}
                      montant_usd={
                        promo_valide
                          ? promo_valide.montant_usd_net
                          : obtenir_definition_forfait(
                              offre_saas,
                              langue,
                              configuration_plateforme.tarifs_forfaits_usd,
                              'USD',
                              132
                            ).prix_mensuel_usd
                      }
                      payeur_nom={nom.trim() || t_ui("Nouvel établissement")}
                      payeur_detail={courriel_admin.trim() || nom_pays_effectif}
                      nom_plateforme={configuration_plateforme.nom_plateforme}
                      inclure_en_ligne_saas
                      mode_creation_assistant
                      id_moyen_initial={moyen_paiement_saas}
                      reference_initiale={reference_paiement_saas}
                      recu_initial={recu_paiement_etape5}
                      libelle_bouton_soumission={t_ui("Valider le règlement pour l'étape finale")}
                      sur_changement_brouillon={(brouillon) => {
                        definir_moyen_paiement_saas(brouillon.moyen.id);
                        definir_reference_paiement_saas(brouillon.reference);
                        definir_simuler_paiement_dev(brouillon.simuler_confirmation);
                        if (!brouillon.confirme) {
                          definir_recu_paiement_etape5(null);
                        }
                      }}
                      sur_continuer_instantane={({ moyen, montant_usd }) => {
                        definir_moyen_paiement_saas(moyen.id);
                        definir_reference_paiement_saas('');
                        definir_simuler_paiement_dev(false);
                        definir_recu_paiement_etape5(null);
                        ajouter_toast({
                          titre:
                            moyen.id === 'CARTE_BANCAIRE'
                              ? t_ui("Stripe sélectionné")
                              : t_ui("PayPal sélectionné"),
                          description: `${montant_usd.toLocaleString(locale, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} USD · ${t_ui("Redirection sécurisée après la création de l’établissement.")}`,
                          variante: 'info',
                        });
                        definir_etape(6);
                      }}
                      sur_confirmer={({ moyen, reference, simuler_confirmation, recu }) => {
                        definir_moyen_paiement_saas(moyen.id);
                        definir_reference_paiement_saas(reference);
                        definir_simuler_paiement_dev(simuler_confirmation);
                        definir_recu_paiement_etape5(recu);
                        ajouter_toast({
                          titre: simuler_confirmation
                            ? t_ui("Confirmation simulée prête")
                            : t_ui("Confirmation de règlement prête"),
                          description: `${moyen.nom} · ${recu.montant_formate} (${reference})`,
                          variante: 'success',
                        });
                        return recu;
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1">{t_ui("Devise principale de facturation")}</label>
            <select
              value={devise}
              onChange={(evenement) => definir_devise(evenement.target.value as CodeDevise)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {TOUTES_LES_DEVISES.map((c) => (
                <option key={c} value={c}>
                  {obtenir_libelle_devise_localise(c)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t_ui("Frais d’inscription (")}{devise})</label>
              <input
                type="number"
                min={0}
                value={Math.round(
                  frais_inscription_pivot_htg / CATALOGUE_DEVISES[devise].pivot_htg_par_unite
                )}
                onChange={(evenement) =>
                  definir_frais_inscription_pivot_htg(
                    Math.max(
                      0,
                      Math.round(
                        (Number(evenement.target.value) || 0) *
                          CATALOGUE_DEVISES[devise].pivot_htg_par_unite
                      )
                    )
                  )
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t_ui("Scolarité principale (")}{devise})</label>
              <input
                type="number"
                min={0}
                value={Math.round(
                  frais_scolarite_pivot_htg / CATALOGUE_DEVISES[devise].pivot_htg_par_unite
                )}
                onChange={(evenement) =>
                  definir_frais_scolarite_pivot_htg(
                    Math.max(
                      0,
                      Math.round(
                        (Number(evenement.target.value) || 0) *
                          CATALOGUE_DEVISES[devise].pivot_htg_par_unite
                      )
                    )
                  )
                }
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>
        </div>
      )}

      {etape === 6 && (
        <div className="space-y-3 text-xs">
          {est_authentifie ? (
            <div className="p-2.5 rounded-lg border border-indigo-200 bg-indigo-50/70 dark:border-indigo-900/60 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 text-[11px] flex items-center gap-2.5">
              <AvatarUtilisateur utilisateur={utilisateur_actif} taille="sm" />
              <div>
                {t_ui("Pré-rempli avec votre profil connecté (")}<strong>{utilisateur_actif.nom_complet}</strong>
                {t_ui("). Vos nom, prénom et téléphone seront conservés sur votre profil lors de la création.")}
              </div>
            </div>
          ) : connexion_google_active ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {t_ui("Finaliser avec votre compte Google")}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {t_ui("Pré-remplit votre nom, prénom et courriel sans avoir à créer de mot de passe.")}
                </p>
                {erreur_google && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">{erreur_google}</p>
                )}
              </div>
              <BoutonConnexionGoogle
                sur_credential={gerer_connexion_google_assistant}
                en_cours={chargement_google}
                hors_ligne={!est_en_ligne}
                className="shrink-0 w-full sm:w-[250px]"
              />
            </div>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t_ui("Nom du responsable / fondateur *")}</label>
              <input
                type="text"
                required
                minLength={2}
                value={nom_direction}
                onChange={(evenement) => definir_nom_direction(evenement.target.value)}
                placeholder={t_ui("ex. Dr. Sophie Moreau")}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {nom_direction.trim().length < 2 && (
                <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                  {t_ui("Le nom du responsable est obligatoire (min. 2 caractères).")}
                </p>
              )}
            </div>
            <div>
              <label className="block font-semibold mb-1">{t_ui("Courriel administrateur *")}</label>
              <input
                type="email"
                required
                value={courriel_admin}
                onChange={(evenement) => definir_courriel_admin(evenement.target.value)}
                placeholder={t_ui("ex. direction@votre-ecole.org")}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {!courriel_admin_valide && (
                <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                  {t_ui("Saisissez une adresse courriel valide (ex. nom@domaine.com).")}
                </p>
              )}
              {courriel_en_conflit && (
                <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                  {t_ui("Ce courriel appartient déjà à un autre utilisateur.")}
                </p>
              )}
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {t_ui("Téléphone du responsable (conservé sur votre profil)")}
              </label>
              <input
                type="tel"
                value={telephone_responsable}
                onChange={(evenement) => definir_telephone_responsable(evenement.target.value)}
                placeholder={validation_telephone.numero_normalise}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              {!telephone_responsable_valide && validation_tel_responsable?.erreur ? (
                <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                  {validation_tel_responsable.erreur}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 mt-1">
                  {t_ui("Laissez vide pour utiliser le téléphone officiel saisi à l’étape 2 (")}
                  {validation_telephone.numero_normalise}).
                </p>
              )}
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {t_ui("Mot de passe du compte")} {mot_de_passe_requis ? '*' : t_ui("(optionnel — compte existant)")}
              </label>
              {rattache_compte_existant ? (
                <div className="px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30 text-[11px] text-emerald-800 dark:text-emerald-300">
                  {t_ui("Compte existant détecté : cet utilisateur sera directement rattaché comme administrateur de l’établissement.")}
                </div>
              ) : (
                <>
                  <ChampMotDePasse
                    value={mot_de_passe_admin}
                    onChange={(evenement) => definir_mot_de_passe_admin(evenement.target.value)}
                    placeholder={t_ui("Minimum 8 caractères")}
                    className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <JaugeForceMotDePasse
                    compact
                    mot_de_passe={mot_de_passe_admin}
                    sur_generation={(genere) => definir_mot_de_passe_admin(genere)}
                  />
                  {mot_de_passe_admin.trim().length < 8 && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 mt-1">
                      {t_ui("Minimum 8 caractères requis pour le compte administrateur.")}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold">{t_ui("Formule SaaS & Statut")}</label>
                <button
                  type="button"
                  onClick={() => definir_etape(5)}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {t_ui("Modifier (Étape 5)")}
                </button>
              </div>
              <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {t_ui(offre_saas)} ({obtenir_definition_forfait(offre_saas, undefined, configuration_plateforme.tarifs_forfaits_usd, devise, 132).libelle_prix}{t_ui("/mois)")}
                  </div>
                  {offre_saas !== 'Gratuit' && mode_activation_saas === 'PAYE' && (
                    <LogoMoyenPaiement moyen={obtenir_moyen_paiement_saas(moyen_paiement_saas)} taille="sm" />
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {offre_saas === 'Gratuit'
                    ? t_ui("Gratuit sans paiement · Quota 30 apprenants")
                    : mode_activation_saas === 'PAYE'
                      ? (() => {
                          const m = obtenir_moyen_paiement_saas(moyen_paiement_saas);
                          const f = obtenir_definition_forfait(
                            offre_saas,
                            langue,
                            configuration_plateforme.tarifs_forfaits_usd,
                            'USD',
                            132
                          );
                          const montant_net = promo_valide
                            ? promo_valide.montant_usd_net
                            : f.prix_mensuel_usd;
                          if (est_moyen_en_ligne_saas) {
                            const nom_passerelle =
                              m.id === 'CARTE_BANCAIRE' ? 'Stripe Checkout' : 'PayPal Checkout';
                            return `${nom_passerelle} · ${montant_net.toLocaleString(locale, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })} USD · ${t_ui('Redirection sécurisée après création')}`;
                          }
                          const c = calculer_conversion_moyen_paiement(montant_net, m, langue);
                          return `${m.nom} · ${c.montant_formate} · ${reference_paiement_saas || t_ui('Confirmé')}`;
                        })()
                      : t_ui("Essai gratuit 14 jours (paiement non encore encaissé)")}
                </div>
              </div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex items-center gap-3">
            <Building2 className="w-5 h-5 text-slate-400 shrink-0" />
            <div>
              <div className="font-semibold">
                {nom || t_ui("Nouvel établissement")} ({nom_pays_effectif}{t_ui(") · Forfait")} {t_ui(offre_saas)} (
                {offre_saas === 'Gratuit'
                  ? t_ui("0 $/mois")
                  : mode_activation_saas === 'PAYE'
                    ? est_moyen_en_ligne_saas
                      ? t_ui("Paiement en ligne")
                      : t_ui("Payé")
                    : t_ui("Essai 14j")}
                )
              </div>
              <div className="text-slate-500">
                {terminologie_apercu.libelle_type_complet} ·{' '}
                {demarrer_vierge ? t_ui("Espace 100% vierge (0 donnée)") : nom_unite_defaut} ·{' '}
                {Math.round(
                  frais_scolarite_pivot_htg / CATALOGUE_DEVISES[devise].pivot_htg_par_unite
                ).toLocaleString(locale)}{' '}
                {CATALOGUE_DEVISES[devise].symbole} · {fuseau_effectif}
              </div>
            </div>
          </div>
        </div>
      )}
    </Modale>
  );
};
