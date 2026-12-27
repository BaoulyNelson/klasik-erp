import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MonitorSmartphone,
  Moon,
  Phone,
  Save,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { AvatarUtilisateur } from '../../composants/interface/AvatarUtilisateur';
import { BadgeTypeEtablissement } from '../../composants/interface/BadgeTypeEtablissement';
import { Bouton } from '../../composants/interface/Bouton';
import { Carte } from '../../composants/interface/Carte';
import { ChampMotDePasse } from '../../composants/interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../../composants/interface/JaugeForceMotDePasse';
import { LogoEtablissement } from '../../composants/interface/LogoEtablissement';
import { ModaleConfirmationAction } from '../../composants/interface/ModaleConfirmationAction';
import { obtenir_theme_etablissement } from '../../composants/interface/theme_etablissement';
import { obtenir_libelle_role_etablissement } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  CompteUtilisateur,
  PreferencesNotificationsUtilisateur,
  SessionActiveUtilisateur,
  SessionSupportExceptionnel,
  TicketSupportPlateforme,
} from '../../modeles/erp';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { BoutonInstallationPwa } from '../../composants/pwa/ControlesPwa';
import {
  activer_2fa_api,
  approuver_session_support_tenant_api,
  configurer_2fa_api,
  creer_ticket_support_tenant_api,
  desactiver_2fa_api,
  est_mode_backend_actif,
  extraire_nom_utilisateur_depuis_courriel,
  lister_mes_sessions_api,
  lister_sessions_support_tenant_api,
  lister_tickets_support_tenant_api,
  regenerer_codes_secours_2fa_api,
  revoquer_ma_session_api,
  revoquer_session_support_tenant_api,
} from '../../services/client_api_django';

const DEGRADES_BANNIERE = {
  amber:
    'from-amber-500/20 via-orange-500/10 to-slate-100 dark:from-amber-900/35 dark:via-slate-900 dark:to-slate-900',
  blue: 'from-blue-600/20 via-indigo-500/10 to-slate-100 dark:from-blue-900/35 dark:via-slate-900 dark:to-slate-900',
  violet:
    'from-violet-600/20 via-purple-500/10 to-slate-100 dark:from-violet-900/35 dark:via-slate-900 dark:to-slate-900',
};

function redimensionner_avatar(fichier: File): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => rejeter(new Error('Lecture impossible'));
    lecteur.onload = () => {
      const image = new Image();
      image.onerror = () => rejeter(new Error('Format image invalide'));
      image.onload = () => {
        const dimension = 256;
        const canevas = document.createElement('canvas');
        canevas.width = dimension;
        canevas.height = dimension;
        const contexte = canevas.getContext('2d');
        if (!contexte) {
          resoudre(String(lecteur.result));
          return;
        }
        const cote_min = Math.min(image.width, image.height);
        const decalage_x = (image.width - cote_min) / 2;
        const decalage_y = (image.height - cote_min) / 2;
        contexte.drawImage(
          image,
          decalage_x,
          decalage_y,
          cote_min,
          cote_min,
          0,
          0,
          dimension,
          dimension
        );
        resoudre(canevas.toDataURL('image/jpeg', 0.86));
      };
      image.src = String(lecteur.result);
    };
    lecteur.readAsDataURL(fichier);
  });
}

export const VueProfil: React.FC = () => {
  utiliserTraduction();
  const {
    etablissements,
    etablissement_actif,
    utilisateur_actif,
    id_role_actif,
    journaux_audit,
    theme: theme_interface,
    basculer_theme,
    changer_etablissement,
    mettre_a_jour_profil_utilisateur,
    modifier_mon_mot_de_passe,
    synchroniser_utilisateur_courant,
    a_permission,
    definir_mode_affichage,
    deconnecter,
    configuration_plateforme,
    ajouter_toast,
  } = utiliserErp();

  const administrateur_sans_etablissement =
    utilisateur_actif.est_super_admin_plateforme && etablissements.length === 0;
  const theme_etab = obtenir_theme_etablissement(etablissement_actif.type);
  const ref_fichier = useRef<HTMLInputElement>(null);

  const [onglet_actif, definir_onglet_actif] = useState<'infos' | 'securite' | 'etablissements'>(
    'infos'
  );
  const [confirmation_deconnexion_ouverte, definir_confirmation_deconnexion_ouverte] =
    useState(false);

  // Champs éditables du profil
  const affiliation_active = utilisateur_actif.affiliations.find(
    (affiliation) => affiliation.id_etablissement === etablissement_actif.id
  );
  const [nom_complet, definir_nom_complet] = useState(utilisateur_actif.nom_complet);
  const [poste, definir_poste] = useState(
    utilisateur_actif.poste ||
      affiliation_active?.fonction_locale ||
      obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type)
  );
  const [departement, definir_departement] = useState(
    utilisateur_actif.departement || 'Direction & Administration'
  );
  const [courriel, definir_courriel] = useState(utilisateur_actif.courriel);
  const [nom_utilisateur, definir_nom_utilisateur] = useState(() => {
    const brut = (utilisateur_actif.nom_utilisateur ?? '').trim().toLowerCase();
    return brut && !brut.includes('@')
      ? brut
      : extraire_nom_utilisateur_depuis_courriel(brut || utilisateur_actif.courriel);
  });
  const [erreur_nom_utilisateur, definir_erreur_nom_utilisateur] = useState<string | null>(null);
  const [telephone, definir_telephone] = useState(utilisateur_actif.telephone);
  const [ville, definir_ville] = useState(utilisateur_actif.ville || etablissement_actif.ville);
  const [pays, definir_pays] = useState(utilisateur_actif.pays || etablissement_actif.nom_pays);
  const [url_linkedin, definir_url_linkedin] = useState(utilisateur_actif.url_linkedin || '');
  const [langue_preferee, definir_langue_preferee] = useState<
    NonNullable<CompteUtilisateur['langue_preferee']>
  >(utilisateur_actif.langue_preferee || 'Français');
  const [biographie, definir_biographie] = useState(
    utilisateur_actif.biographie ||
      `Membre de l’équipe ${etablissement_actif.nom_court} (${obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type)}).`
  );

  const [preferences_notifications, definir_preferences_notifications] =
    useState<PreferencesNotificationsUtilisateur>(
      utilisateur_actif.preferences_notifications ?? {
        courriel: true,
        sms_whatsapp: true,
        resume_hebdomadaire: true,
        alertes_securite: true,
      }
    );

  // Changement de mot de passe
  const [mot_de_passe_actuel, definir_mot_de_passe_actuel] = useState('');
  const [nouveau_mot_de_passe, definir_nouveau_mot_de_passe] = useState('');
  const [confirmation_mot_de_passe, definir_confirmation_mot_de_passe] = useState('');
  const [erreur_mot_de_passe, definir_erreur_mot_de_passe] = useState<string | null>(null);

  // 2FA TOTP réel, codes de secours, sessions actives & support tenant
  const [config_2fa, definir_config_2fa] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [code_activation_2fa, definir_code_activation_2fa] = useState('');
  const [codes_secours_affiches, definir_codes_secours_affiches] = useState<string[] | null>(null);
  const [mdp_action_2fa, definir_mdp_action_2fa] = useState('');
  const [action_2fa_en_cours, definir_action_2fa_en_cours] = useState(false);
  const [mes_sessions, definir_mes_sessions] = useState<SessionActiveUtilisateur[]>([]);
  const [sessions_support_tenant, definir_sessions_support_tenant] = useState<
    SessionSupportExceptionnel[]
  >([]);
  const [tickets_tenant, definir_tickets_tenant] = useState<TicketSupportPlateforme[]>([]);
  const [chargement_tickets_tenant, definir_chargement_tickets_tenant] = useState(false);
  const [erreur_tickets_tenant, definir_erreur_tickets_tenant] = useState<string | null>(null);
  const requete_tickets_ref = useRef(0);
  const [sujet_ticket, definir_sujet_ticket] = useState('');
  const [categorie_ticket, definir_categorie_ticket] = useState('TECHNIQUE');
  const [priorite_ticket, definir_priorite_ticket] = useState('NORMALE');
  const [message_ticket, definir_message_ticket] = useState('');
  const [envoi_ticket_en_cours, definir_envoi_ticket_en_cours] = useState(false);

  const peut_gerer_support_tenant =
    a_permission('parametres:gerer') &&
    !utilisateur_actif.est_super_admin_plateforme &&
    etablissement_actif.id !== '__aucun__';
  const peut_envoyer_ticket_tenant =
    !utilisateur_actif.est_super_admin_plateforme &&
    etablissement_actif.id !== '__aucun__' &&
    utilisateur_actif.affiliations.some(
      (affiliation) => affiliation.id_etablissement === etablissement_actif.id
    );

  useEffect(() => {
    const affiliation = utilisateur_actif.affiliations.find(
      (element) => element.id_etablissement === etablissement_actif.id
    );
    definir_nom_complet(utilisateur_actif.nom_complet);
    definir_poste(
      utilisateur_actif.poste ||
        affiliation?.fonction_locale ||
        obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type)
    );
    definir_departement(utilisateur_actif.departement || 'Direction & Administration');
    definir_courriel(utilisateur_actif.courriel);
    const username_initial = (utilisateur_actif.nom_utilisateur ?? '').trim().toLowerCase();
    definir_nom_utilisateur(
      username_initial && !username_initial.includes('@')
        ? username_initial
        : extraire_nom_utilisateur_depuis_courriel(username_initial || utilisateur_actif.courriel)
    );
    definir_erreur_nom_utilisateur(null);
    definir_telephone(utilisateur_actif.telephone);
    definir_ville(utilisateur_actif.ville || etablissement_actif.ville);
    definir_pays(utilisateur_actif.pays || etablissement_actif.nom_pays);
    definir_url_linkedin(utilisateur_actif.url_linkedin || '');
    definir_langue_preferee(utilisateur_actif.langue_preferee || 'Français');
    definir_biographie(
      utilisateur_actif.biographie ||
        `Membre de l’équipe ${etablissement_actif.nom_court} (${obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type)}).`
    );
    definir_preferences_notifications(
      utilisateur_actif.preferences_notifications ?? {
        courriel: true,
        sms_whatsapp: true,
        resume_hebdomadaire: true,
        alertes_securite: true,
      }
    );
  }, [utilisateur_actif, etablissement_actif, id_role_actif]);

  useEffect(() => {
    if (!est_mode_backend_actif()) return;
    if (onglet_actif === 'securite') {
      void lister_mes_sessions_api()
        .then(definir_mes_sessions)
        .catch(() => undefined);
    }
    if (onglet_actif === 'etablissements' && peut_gerer_support_tenant) {
      void lister_sessions_support_tenant_api(etablissement_actif.id)
        .then(definir_sessions_support_tenant)
        .catch(() => undefined);
    }
  }, [onglet_actif, peut_gerer_support_tenant, etablissement_actif.id]);

  useEffect(() => {
    const id_requete = ++requete_tickets_ref.current;
    definir_tickets_tenant([]);
    definir_erreur_tickets_tenant(null);

    if (onglet_actif !== 'etablissements' || !peut_envoyer_ticket_tenant) {
      definir_chargement_tickets_tenant(false);
      return;
    }
    if (!est_mode_backend_actif()) {
      definir_chargement_tickets_tenant(false);
      return;
    }

    definir_chargement_tickets_tenant(true);
    void lister_tickets_support_tenant_api(etablissement_actif.id)
      .then((tickets) => {
        if (id_requete === requete_tickets_ref.current) {
          definir_tickets_tenant(tickets);
        }
      })
      .catch((erreur: unknown) => {
        if (id_requete === requete_tickets_ref.current) {
          definir_erreur_tickets_tenant(
            erreur instanceof Error
              ? erreur.message
              : t_ui("Impossible de charger vos demandes d’assistance.")
          );
        }
      })
      .finally(() => {
        if (id_requete === requete_tickets_ref.current) {
          definir_chargement_tickets_tenant(false);
        }
      });

    return () => {
      requete_tickets_ref.current += 1;
    };
  }, [
    onglet_actif,
    peut_envoyer_ticket_tenant,
    etablissement_actif.id,
    utilisateur_actif.id,
  ]);

  const demarrer_configuration_totp = async () => {
    if (!est_mode_backend_actif()) {
      mettre_a_jour_profil_utilisateur({ double_facteur_actif: true });
      return;
    }
    definir_action_2fa_en_cours(true);
    try {
      const res = await configurer_2fa_api();
      definir_config_2fa({ secret: res.secret, otpauth_uri: res.otpauth_uri });
      definir_code_activation_2fa('');
      definir_codes_secours_affiches(null);
    } catch (err) {
      ajouter_toast({
        titre: err instanceof Error ? err.message : t_ui("Impossible d'initialiser la 2FA"),
        variante: 'error',
      });
    } finally {
      definir_action_2fa_en_cours(false);
    }
  };

  const valider_activation_totp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code_activation_2fa.trim()) return;
    definir_action_2fa_en_cours(true);
    try {
      const res = await activer_2fa_api(code_activation_2fa.trim());
      synchroniser_utilisateur_courant(res.utilisateur);
      definir_config_2fa(null);
      definir_code_activation_2fa('');
      definir_codes_secours_affiches(res.codes_secours);
      ajouter_toast({
        titre: t_ui("Double authentification TOTP activée"),
        description: t_ui("Conservez précieusement vos codes de secours."),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: err instanceof Error ? err.message : t_ui("Code TOTP invalide"),
        variante: 'error',
      });
    } finally {
      definir_action_2fa_en_cours(false);
    }
  };

  const desactiver_totp = async () => {
    if (!est_mode_backend_actif()) {
      mettre_a_jour_profil_utilisateur({ double_facteur_actif: false });
      return;
    }
    if (!mdp_action_2fa.trim()) {
      ajouter_toast({
        titre: t_ui("Mot de passe requis"),
        description: t_ui("Saisissez votre mot de passe actuel pour désactiver la 2FA."),
        variante: 'warning',
      });
      return;
    }
    definir_action_2fa_en_cours(true);
    try {
      const res = await desactiver_2fa_api({ mot_de_passe: mdp_action_2fa });
      synchroniser_utilisateur_courant(res.utilisateur);
      definir_mdp_action_2fa('');
      definir_codes_secours_affiches(null);
      ajouter_toast({
        titre: t_ui("2FA désactivée"),
        variante: 'info',
      });
    } catch (err) {
      ajouter_toast({
        titre: err instanceof Error ? err.message : t_ui("Désactivation impossible"),
        variante: 'error',
      });
    } finally {
      definir_action_2fa_en_cours(false);
    }
  };

  const regenerer_codes_secours = async () => {
    if (!mdp_action_2fa.trim()) {
      ajouter_toast({
        titre: t_ui("Mot de passe requis"),
        description: t_ui("Saisissez votre mot de passe actuel pour régénérer les codes."),
        variante: 'warning',
      });
      return;
    }
    definir_action_2fa_en_cours(true);
    try {
      const res = await regenerer_codes_secours_2fa_api({ mot_de_passe: mdp_action_2fa });
      definir_codes_secours_affiches(res.codes_secours);
      definir_mdp_action_2fa('');
      ajouter_toast({
        titre: t_ui("Nouveaux codes de secours générés"),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: err instanceof Error ? err.message : t_ui("Régénération impossible"),
        variante: 'error',
      });
    } finally {
      definir_action_2fa_en_cours(false);
    }
  };

  const soumettre_ticket_tenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sujet_ticket.trim() || !message_ticket.trim()) return;
    definir_envoi_ticket_en_cours(true);
    try {
      const cree = await creer_ticket_support_tenant_api(etablissement_actif.id, {
        sujet: sujet_ticket.trim(),
        categorie: categorie_ticket,
        priorite: priorite_ticket,
        message_initial: message_ticket.trim(),
      });
      requete_tickets_ref.current += 1;
      definir_chargement_tickets_tenant(false);
      definir_erreur_tickets_tenant(null);
      definir_tickets_tenant((prev) => [cree, ...prev]);
      definir_sujet_ticket('');
      definir_message_ticket('');
      ajouter_toast({
        titre: t_ui("Demande d’assistance transmise"),
        variante: 'success',
      });
    } catch (err) {
      ajouter_toast({
        titre: err instanceof Error ? err.message : t_ui("Envoi du ticket impossible"),
        variante: 'error',
      });
    } finally {
      definir_envoi_ticket_en_cours(false);
    }
  };

  const journaux_personnels = useMemo(
    () =>
      journaux_audit
        .filter((journal) => journal.nom_acteur === utilisateur_actif.nom_complet)
        .slice(0, 8),
    [journaux_audit, utilisateur_actif.nom_complet]
  );

  const etablissements_affilies = useMemo(() => {
    if (utilisateur_actif.est_super_admin_plateforme) {
      return etablissements.map((etab) => ({
        etablissement: etab,
        libelle_role: 'Super-administrateur Plateforme',
      }));
    }
    return utilisateur_actif.affiliations
      .map((affiliation) => {
        const etab = etablissements.find((element) => element.id === affiliation.id_etablissement);
        if (!etab) return null;
        return {
          etablissement: etab,
          libelle_role: obtenir_libelle_role_etablissement(affiliation.id_role, etab.type),
        };
      })
      .filter((element): element is NonNullable<typeof element> => element !== null);
  }, [utilisateur_actif, etablissements]);

  const gerer_televersement_photo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    if (!fichier.type.startsWith('image/')) {
      ajouter_toast({
        titre: t_ui("Fichier non supporté"),
        description: t_ui("Veuillez sélectionner une image (JPG, PNG, WebP)."),
        variante: 'error',
      });
      return;
    }
    try {
      const url_donnees = await redimensionner_avatar(fichier);
      mettre_a_jour_profil_utilisateur({ url_avatar: url_donnees });
    } catch {
      ajouter_toast({
        titre: t_ui("Erreur lors du chargement de la photo"),
        variante: 'error',
      });
    } finally {
      if (ref_fichier.current) ref_fichier.current.value = '';
    }
  };

  const gerer_enregistrement_profil = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom_complet.trim() || !courriel.trim()) return;
    const username_propre = nom_utilisateur.trim().toLowerCase();
    if (username_propre.includes('@')) {
      definir_erreur_nom_utilisateur(
        t_ui("Nom d'utilisateur invalide : le nom d'utilisateur ne peut pas contenir le caractère « @ ».")
      );
      return;
    }
    if (!/^[a-z0-9._-]{3,64}$/.test(username_propre)) {
      definir_erreur_nom_utilisateur(
        t_ui("Utilisez entre 3 et 64 caractères (lettres minuscules, chiffres, « . », « _ », « - »).")
      );
      return;
    }
    definir_erreur_nom_utilisateur(null);
    mettre_a_jour_profil_utilisateur({
      nom_complet: nom_complet.trim(),
      poste: poste.trim(),
      departement: departement.trim(),
      courriel: courriel.trim(),
      nom_utilisateur: username_propre,
      telephone: telephone.trim(),
      ville: ville.trim(),
      pays: pays.trim(),
      url_linkedin: url_linkedin.trim(),
      langue_preferee,
      biographie: biographie.trim(),
    });
  };

  const gerer_soumission_mot_de_passe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nouveau_mot_de_passe !== confirmation_mot_de_passe) {
      definir_erreur_mot_de_passe('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    definir_erreur_mot_de_passe(null);
    const succes = await modifier_mon_mot_de_passe(mot_de_passe_actuel, nouveau_mot_de_passe);
    if (succes) {
      definir_mot_de_passe_actuel('');
      definir_nouveau_mot_de_passe('');
      definir_confirmation_mot_de_passe('');
    }
  };

  const basculer_preference_notification = (cle: keyof PreferencesNotificationsUtilisateur) => {
    const mis_a_jour = {
      ...preferences_notifications,
      [cle]: !preferences_notifications[cle],
    };
    definir_preferences_notifications(mis_a_jour);
    mettre_a_jour_profil_utilisateur({ preferences_notifications: mis_a_jour });
  };

  return (
    <div className="space-y-6">
      {/* Bannière & En-tête Profil Pro */}
      <Carte rembourrage="aucun" className="overflow-hidden">
        <div
          className={`h-28 sm:h-32 bg-gradient-to-r ${DEGRADES_BANNIERE[etablissement_actif.couleur_accent]} border-b border-slate-200 dark:border-slate-800 relative`}
        >
          <div className="absolute right-4 top-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/85 dark:bg-slate-900/85 backdrop-blur border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {utilisateur_actif.double_facteur_actif
                  ? t_ui("Compte protégé 2FA")
                  : t_ui("Compte vérifié")}
              </span>
            </span>
          </div>
        </div>

        <div className="px-5 sm:px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              {/* Avatar avec bouton appareil photo */}
              <div className="relative w-24 h-24 shrink-0">
                <AvatarUtilisateur
                  utilisateur={utilisateur_actif}
                  taille="xl"
                  className="ring-4 ring-white dark:ring-slate-900 shadow-lg"
                />
                <input
                  ref={ref_fichier}
                  type="file"
                  accept="image/*"
                  onChange={gerer_televersement_photo}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => ref_fichier.current?.click()}
                  title={t_ui("Changer la photo de profil")}
                  aria-label={t_ui("Changer la photo de profil")}
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white border-2 border-white dark:border-slate-900 flex items-center justify-center shadow-md cursor-pointer transition-colors"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    {utilisateur_actif.nom_complet}
                  </h2>
                  {administrateur_sans_etablissement ? (
                    <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                      {t_ui("Plateforme")}
                    </span>
                  ) : (
                    <BadgeTypeEtablissement type={etablissement_actif.type} />
                  )}
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {poste} · {departement}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    {utilisateur_actif.courriel}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {utilisateur_actif.telephone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {ville}, {pays}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => ref_fichier.current?.click()}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {utilisateur_actif.url_avatar ? t_ui("Changer la photo") : t_ui("Ajouter une photo")}
                </span>
              </Bouton>
              {utilisateur_actif.url_avatar && (
                <Bouton
                  variante="fantome"
                  taille="sm"
                  onClick={() => mettre_a_jour_profil_utilisateur({ url_avatar: undefined })}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  <span>{t_ui("Retirer")}</span>
                </Bouton>
              )}
              <Bouton
                variante="secondaire"
                taille="sm"
                onClick={() => definir_mode_affichage('accueil')}
                title={t_ui("Voir la page d’accueil publique sans vous déconnecter")}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{t_ui("Page d’accueil")}</span>
              </Bouton>
              <Bouton
                variante="danger"
                taille="sm"
                onClick={() => definir_confirmation_deconnexion_ouverte(true)}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t_ui("Se déconnecter")}</span>
              </Bouton>
            </div>
          </div>

          {/* Barre d'onglets du profil */}
          <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Bouton
              variante={onglet_actif === 'infos' ? 'principal' : 'secondaire'}
              taille="sm"
              classe_accent={onglet_actif === 'infos' ? theme_etab.bouton_principal : undefined}
              onClick={() => definir_onglet_actif('infos')}
            >
              <User className="w-3.5 h-3.5" />
              <span>{t_ui("Informations & Bio")}</span>
            </Bouton>
            <Bouton
              variante={onglet_actif === 'securite' ? 'principal' : 'secondaire'}
              taille="sm"
              classe_accent={onglet_actif === 'securite' ? theme_etab.bouton_principal : undefined}
              onClick={() => definir_onglet_actif('securite')}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t_ui("Sécurité, Mot de passe & 2FA")}</span>
            </Bouton>
            <Bouton
              variante={onglet_actif === 'etablissements' ? 'principal' : 'secondaire'}
              taille="sm"
              classe_accent={
                onglet_actif === 'etablissements' ? theme_etab.bouton_principal : undefined
              }
              onClick={() => definir_onglet_actif('etablissements')}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>
                {t_ui("Établissements (")}{etablissements_affilies.length}{t_ui(") & Support")}
              </span>
            </Bouton>
          </div>
        </div>
      </Carte>

      {/* Onglet 1 : Informations personnelles & Biographie */}
      {onglet_actif === 'infos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Carte className="lg:col-span-8 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Briefcase className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-display font-bold">
                {t_ui("Identité professionnelle & Coordonnées")}
              </h3>
            </div>

            <form
              onSubmit={gerer_enregistrement_profil}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1">{t_ui("Nom complet *")}</label>
                <input
                  type="text"
                  required
                  value={nom_complet}
                  onChange={(e) => definir_nom_complet(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Titre / Fonction")}</label>
                <input
                  type="text"
                  value={poste}
                  onChange={(e) => definir_poste(e.target.value)}
                  placeholder={t_ui("Ex: Directeur académique")}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Département / Service")}</label>
                <input
                  type="text"
                  value={departement}
                  onChange={(e) => definir_departement(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Courriel professionnel *")}</label>
                <input
                  type="email"
                  required
                  value={courriel}
                  onChange={(e) => definir_courriel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Nom d'utilisateur (connexion sans e-mail)")}
                </label>
                <input
                  type="text"
                  required
                  value={nom_utilisateur}
                  onChange={(e) => {
                    const valeur = e.target.value;
                    definir_nom_utilisateur(valeur);
                    if (valeur.includes('@')) {
                      definir_erreur_nom_utilisateur(
                        t_ui("Nom d'utilisateur invalide : le nom d'utilisateur ne peut pas contenir le caractère « @ ».")
                      );
                    } else if (valeur.trim() && !/^[a-z0-9._-]{3,64}$/.test(valeur.trim().toLowerCase())) {
                      definir_erreur_nom_utilisateur(
                        t_ui("Utilisez entre 3 et 64 caractères (lettres minuscules, chiffres, « . », « _ », « - »).")
                      );
                    } else {
                      definir_erreur_nom_utilisateur(null);
                    }
                  }}
                  placeholder={extraire_nom_utilisateur_depuis_courriel(courriel)}
                  autoComplete="username"
                  className={`w-full px-3 py-2 rounded-lg border font-mono bg-white dark:bg-slate-950 ${
                    erreur_nom_utilisateur
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {erreur_nom_utilisateur ? (
                  <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                    {erreur_nom_utilisateur}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    {t_ui("Identifiant unique sans domaine (généré automatiquement avant « @ »).")}
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Téléphone / WhatsApp")}</label>
                <input
                  type="text"
                  value={telephone}
                  onChange={(e) => definir_telephone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Langue de travail")}</label>
                <select
                  value={langue_preferee}
                  onChange={(e) =>
                    definir_langue_preferee(
                      e.target.value as NonNullable<CompteUtilisateur['langue_preferee']>
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="Français">{t_ui("Français")}</option>
                  <option value="Créole haïtien">{t_ui("Kreyòl ayisyen")}</option>
                  <option value="English">{t_ui("English")}</option>
                  <option value="Español">{t_ui("Español")}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Ville")}</label>
                <input
                  type="text"
                  value={ville}
                  onChange={(e) => definir_ville(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">{t_ui("Pays")}</label>
                <input
                  type="text"
                  value={pays}
                  onChange={(e) => definir_pays(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">
                  {t_ui("Lien LinkedIn ou Site personnel")}
                </label>
                <input
                  type="url"
                  value={url_linkedin}
                  onChange={(e) => definir_url_linkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">{t_ui("Biographie professionnelle")}</label>
                <textarea
                  rows={4}
                  value={biographie}
                  onChange={(e) => definir_biographie(e.target.value)}
                  placeholder={t_ui("Présentez votre parcours, vos spécialités et vos responsabilités...")}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end">
                <Bouton
                  type="submit"
                  variante="principal"
                  taille="sm"
                  classe_accent={theme_etab.bouton_principal}
                >
                  <Save className="w-4 h-4" />
                  <span>{t_ui("Enregistrer le profil")}</span>
                </Bouton>
              </div>
            </form>
          </Carte>

          {/* Carte aperçu signature / badge personnel */}
          <Carte className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Globe className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-display font-bold">{t_ui("Aperçu carte professionnelle")}</h3>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <AvatarUtilisateur utilisateur={utilisateur_actif} taille="lg" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm truncate">{nom_complet}</div>
                  <div className="text-slate-500 dark:text-slate-400 truncate">{poste}</div>
                  <div className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 mt-0.5 truncate">
                    {administrateur_sans_etablissement
                      ? t_ui("Aucun établissement")
                      : etablissement_actif.nom}
                  </div>
                </div>
              </div>

              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{biographie}</p>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1 text-[11px] text-slate-500">
                <div>{t_ui("Langue préférée :")} {langue_preferee}</div>
                <div>
                  {t_ui("Localisation :")} {ville}, {pays}
                </div>
                {url_linkedin && (
                  <div className="truncate text-indigo-600 dark:text-indigo-400">
                    {url_linkedin}
                  </div>
                )}
              </div>
            </div>
          </Carte>
        </div>
      )}

      {/* Onglet 2 : Sécurité, Mot de passe & 2FA */}
      {onglet_actif === 'securite' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Carte className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-display font-bold">{t_ui("Modifier mon mot de passe")}</h3>
              </div>
              {utilisateur_actif.mot_de_passe_mis_a_jour_le && (
                <span className="text-[10px] font-mono text-slate-400">
                  {t_ui("MàJ :")} {utilisateur_actif.mot_de_passe_mis_a_jour_le}
                </span>
              )}
            </div>

            <form onSubmit={gerer_soumission_mot_de_passe} className="space-y-3 text-xs">
              {utilisateur_actif.has_usable_password !== false && (
                <div>
                  <label className="block font-semibold mb-1">{t_ui("Mot de passe actuel *")}</label>
                  <ChampMotDePasse
                    required
                    value={mot_de_passe_actuel}
                    onChange={(e) => definir_mot_de_passe_actuel(e.target.value)}
                    className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Nouveau mot de passe (min. 8 car.) *")}
                </label>
                <ChampMotDePasse
                  required
                  value={nouveau_mot_de_passe}
                  onChange={(e) => definir_nouveau_mot_de_passe(e.target.value)}
                  className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <JaugeForceMotDePasse
                  mot_de_passe={nouveau_mot_de_passe}
                  sur_generation={(genere) => {
                    definir_nouveau_mot_de_passe(genere);
                    definir_confirmation_mot_de_passe(genere);
                  }}
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  {t_ui("Confirmer le nouveau mot de passe *")}
                </label>
                <ChampMotDePasse
                  required
                  value={confirmation_mot_de_passe}
                  onChange={(e) => definir_confirmation_mot_de_passe(e.target.value)}
                  className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              {erreur_mot_de_passe && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-2 rounded-lg">
                  {erreur_mot_de_passe}
                </p>
              )}

              <Bouton
                type="submit"
                variante="principal"
                taille="sm"
                classe_accent={theme_etab.bouton_principal}
                className="w-full"
              >
                <Lock className="w-4 h-4" />
                <span>{t_ui("Mettre à jour le mot de passe")}</span>
              </Bouton>
            </form>
          </Carte>

          <div className="lg:col-span-7 space-y-6">
            <Carte className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="w-5 h-5 text-indigo-500" />
                  <div>
                    <h3 className="text-sm font-display font-bold">
                      {t_ui("Double Authentification TOTP (2FA)")}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t_ui("Protégez votre session avec Google Authenticator, Authy ou FreeOTP.")}
                    </p>
                  </div>
                </div>

                {!utilisateur_actif.double_facteur_actif && !config_2fa && (
                  <Bouton
                    variante="principal"
                    taille="sm"
                    classe_accent={theme_etab.bouton_principal}
                    disabled={action_2fa_en_cours}
                    onClick={() => void demarrer_configuration_totp()}
                  >
                    {t_ui("Configurer la 2FA")}
                  </Bouton>
                )}
              </div>

              {config_2fa && !utilisateur_actif.double_facteur_actif && (
                <form
                  onSubmit={valider_activation_totp}
                  className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/25 p-4 space-y-4 text-xs"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 shrink-0">
                      <QRCodeSVG value={config_2fa.otpauth_uri} size={136} />
                    </div>
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {t_ui("1. Scannez ce QR code avec votre application TOTP")}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        {t_ui("Si la caméra est indisponible, saisissez manuellement cette clé secrète :")}
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] break-all">
                          {config_2fa.secret}
                        </code>
                        <Bouton
                          type="button"
                          variante="secondaire"
                          taille="sm"
                          onClick={() => {
                            void navigator.clipboard.writeText(config_2fa.secret);
                            ajouter_toast({ titre: t_ui("Clé secrète copiée"), variante: 'info' });
                          }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Bouton>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2 border-t border-indigo-200/70 dark:border-indigo-900/60">
                    <div className="flex-1">
                      <label className="block font-semibold mb-1">
                        {t_ui("2. Code à 6 chiffres généré par l’application *")}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={code_activation_2fa}
                        onChange={(e) => definir_code_activation_2fa(e.target.value)}
                        placeholder="123456"
                        className="w-full px-3 py-2 font-mono tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <Bouton
                      type="submit"
                      variante="principal"
                      taille="sm"
                      disabled={action_2fa_en_cours || code_activation_2fa.trim().length < 6}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t_ui("Activer 2FA")}</span>
                    </Bouton>
                    <Bouton
                      type="button"
                      variante="fantome"
                      taille="sm"
                      onClick={() => definir_config_2fa(null)}
                    >
                      {t_ui("Annuler")}
                    </Bouton>
                  </div>
                </form>
              )}

              {utilisateur_actif.double_facteur_actif && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {t_ui("Vérification à deux facteurs TOTP active.")}
                      {typeof utilisateur_actif.codes_secours_restants === 'number' && (
                        <> ({utilisateur_actif.codes_secours_restants} {t_ui("code(s) de secours restant(s)")})</>
                      )}
                    </span>
                  </div>

                  {est_mode_backend_actif() && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-1">
                      <div className="flex-1">
                        <label className="block font-semibold mb-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {t_ui("Mot de passe actuel (pour régénérer les codes ou désactiver)")}
                        </label>
                        <ChampMotDePasse
                          value={mdp_action_2fa}
                          onChange={(e) => definir_mdp_action_2fa(e.target.value)}
                          className="w-full py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        disabled={action_2fa_en_cours}
                        onClick={() => void regenerer_codes_secours()}
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{t_ui("Nouveaux codes")}</span>
                      </Bouton>
                      <Bouton
                        type="button"
                        variante="danger"
                        taille="sm"
                        disabled={action_2fa_en_cours}
                        onClick={() => void desactiver_totp()}
                      >
                        <span>{t_ui("Désactiver 2FA")}</span>
                      </Bouton>
                    </div>
                  )}
                </div>
              )}

              {codes_secours_affiches && codes_secours_affiches.length > 0 && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-amber-900 dark:text-amber-200">
                      {t_ui("Codes de secours à usage unique (à sauvegarder immédiatement)")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        onClick={() => {
                          void navigator.clipboard.writeText(codes_secours_affiches.join('\n'));
                          ajouter_toast({ titre: t_ui("Codes copiés"), variante: 'info' });
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t_ui("Copier")}</span>
                      </Bouton>
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        onClick={() => {
                          const blob = new Blob([codes_secours_affiches.join('\n')], {
                            type: 'text/plain;charset=utf-8',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'codes-secours-2fa-klasik.txt';
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t_ui("Télécharger")}</span>
                      </Bouton>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {codes_secours_affiches.map((code) => (
                      <div
                        key={code}
                        className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-800 text-center"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Carte>

            {est_mode_backend_actif() && (
              <Carte rembourrage="aucun">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <MonitorSmartphone className="w-4 h-4 text-slate-400" />
                  <h3 className="text-sm font-display font-bold">
                    {t_ui("Sessions actives ({p0})", { p0: mes_sessions.length })}
                  </h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {mes_sessions.length === 0 ? (
                    <div className="p-5 text-center text-slate-400">
                      {t_ui("Aucune session enregistrée.")}
                    </div>
                  ) : (
                    mes_sessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {sess.agent_utilisateur || t_ui("Navigateur inconnu")}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            IP : {sess.adresse_ip || '—'} · {t_ui("Active depuis")}{' '}
                            {new Date(sess.cree_le).toLocaleString()}
                          </div>
                        </div>
                        {sess.revoquee ? (
                          <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                            {t_ui("Révoquée")}
                          </span>
                        ) : (
                          <Bouton
                            variante="secondaire"
                            taille="sm"
                            onClick={async () => {
                              await revoquer_ma_session_api(sess.id);
                              definir_mes_sessions((prev) =>
                                prev.map((s) =>
                                  s.id === sess.id ? { ...s, revoquee: true } : s
                                )
                              );
                            }}
                          >
                            {t_ui("Révoquer")}
                          </Bouton>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </Carte>
            )}

            <Carte rembourrage="aucun">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-display font-bold">
                  {t_ui("Mes dernières actions d’audit (")}{journaux_personnels.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {journaux_personnels.length === 0 ? (
                  <div className="p-5 text-center text-slate-400">
                    {t_ui("Aucune action récente enregistrée dans cet établissement.")}
                  </div>
                ) : (
                  journaux_personnels.map((journal) => (
                    <div
                      key={journal.id}
                      className="px-5 py-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {journal.action}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {journal.cible} · {journal.categorie}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {journal.horodatage}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Carte>

            <Carte className="space-y-3 border-red-200/80 dark:border-red-900/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Session active & Déconnexion")}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {t_ui("Connecté en tant que")} <strong>{utilisateur_actif.nom_complet}</strong> (
                    {utilisateur_actif.courriel}{t_ui("). Vous pouvez consulter la page d’accueil tout en restant connecté ou fermer votre session.")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Bouton
                    variante="secondaire"
                    taille="sm"
                    onClick={() => definir_mode_affichage('accueil')}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{t_ui("Voir la page d’accueil")}</span>
                  </Bouton>
                  <Bouton
                    variante="danger"
                    taille="sm"
                    onClick={() => definir_confirmation_deconnexion_ouverte(true)}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t_ui("Se déconnecter")}</span>
                  </Bouton>
                </div>
              </div>
            </Carte>
          </div>
        </div>
      )}

      {/* Onglet 3 : Établissements affiliés & Préférences */}
      {onglet_actif === 'etablissements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Carte rembourrage="aucun" className="lg:col-span-7">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-display font-bold">
                {t_ui("Mes établissements & rôles attribués (")}{etablissements_affilies.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {etablissements_affilies.map(({ etablissement, libelle_role }) => {
                const est_courant = etablissement.id === etablissement_actif.id;
                return (
                  <div
                    key={etablissement.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <LogoEtablissement
                        type={etablissement.type}
                        code={etablissement.code}
                        url_logo={etablissement.url_logo}
                        nom={etablissement.nom}
                        taille="petit"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {etablissement.nom}
                          </span>
                          <BadgeTypeEtablissement type={etablissement.type} compact />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {t_ui("Rôle :")} {libelle_role} · {etablissement.ville} (
                          {etablissement.devise_defaut})
                        </div>
                      </div>
                    </div>

                    {est_courant ? (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {t_ui("Session active")}
                      </span>
                    ) : (
                      <Bouton
                        variante="secondaire"
                        taille="sm"
                        onClick={() => changer_etablissement(etablissement.id)}
                      >
                        <span>{t_ui("Basculer")}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Bouton>
                    )}
                  </div>
                );
              })}
            </div>
          </Carte>

          <Carte className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Bell className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-display font-bold">{t_ui("Préférences d’interface & alertes")}</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="font-semibold">{t_ui("Apparence de l’interface")}</div>
                  <div className="text-[11px] text-slate-400">
                    {t_ui("Mode")} {theme_interface === 'sombre' ? 'sombre' : 'clair'} {t_ui("actif")}
                  </div>
                </div>
                <Bouton variante="secondaire" taille="sm" onClick={basculer_theme}>
                  {theme_interface === 'sombre' ? (
                    <>
                      <Sun className="w-3.5 h-3.5" />
                      <span>{t_ui("Mode clair")}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5" />
                      <span>{t_ui("Mode sombre")}</span>
                    </>
                  )}
                </Bouton>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="font-semibold">{t_ui("Application installable (PWA)")}</div>
                  <div className="text-[11px] text-slate-400">
                    {t_ui("Accès rapide sur Android et ordinateur, avec mode hors ligne.")}
                  </div>
                </div>
                <BoutonInstallationPwa variante="secondaire" taille="sm" toujours_libelle />
              </div>

              {(
                [
                  [
                    'courriel',
                    'Notifications par courriel',
                    'Recevoir les alertes académiques et financières',
                  ],
                  [
                    'sms_whatsapp',
                    'Alertes SMS / WhatsApp',
                    'Rappels urgents sur votre téléphone mobile',
                  ],
                  [
                    'resume_hebdomadaire',
                    'Résumé hebdomadaire',
                    'Synthèse KPI envoyée chaque lundi matin',
                  ],
                  [
                    'alertes_securite',
                    'Alertes de sécurité',
                    'Notification lors d’une nouvelle connexion',
                  ],
                ] as const
              ).map(([cle, libelle, description]) => (
                <div
                  key={cle}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <div>
                    <div className="font-semibold">{libelle}</div>
                    <div className="text-[11px] text-slate-400">{description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => basculer_preference_notification(cle)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer shrink-0 ${
                      preferences_notifications[cle]
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900'
                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                    }`}
                  >
                    {preferences_notifications[cle] ? t_ui("Activé") : t_ui("Désactivé")}
                  </button>
                </div>
              ))}
            </div>
          </Carte>

          {peut_envoyer_ticket_tenant && (
            <div className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {peut_gerer_support_tenant && est_mode_backend_actif() && (
                <Carte className="lg:col-span-6 space-y-3">
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                  <div>
                    <h3 className="text-sm font-display font-bold">
                      {t_ui("Demandes d’accès support exceptionnel")}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t_ui("Aucune donnée interne n’est visible par l’opérateur sans votre autorisation explicite temporaire (lecture seule).")}
                    </p>
                  </div>
                </div>

                {sessions_support_tenant.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3">
                    {t_ui("Aucune demande d’accès support en cours pour cet établissement.")}
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {sessions_support_tenant.map((sess) => (
                      <div
                        key={sess.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {sess.admin_support_courriel || t_ui("Support Opérateur")}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800">
                              {sess.statut}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300">{sess.motif}</p>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {sess.duree_minutes} min
                            {sess.expire_le ? ` · expire ${new Date(sess.expire_le).toLocaleString()}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {sess.statut === 'EN_ATTENTE' && (
                            <Bouton
                              variante="principal"
                              taille="sm"
                              onClick={async () => {
                                const maj = await approuver_session_support_tenant_api(
                                  etablissement_actif.id,
                                  sess.id
                                );
                                definir_sessions_support_tenant((prev) =>
                                  prev.map((s) => (s.id === maj.id ? maj : s))
                                );
                                ajouter_toast({
                                  titre: t_ui("Accès support lecture seule approuvé"),
                                  variante: 'success',
                                });
                              }}
                            >
                              {t_ui("Approuver (60 min)")}
                            </Bouton>
                          )}
                          {(sess.statut === 'EN_ATTENTE' || sess.statut === 'ACTIVE') && (
                            <Bouton
                              variante="danger"
                              taille="sm"
                              onClick={async () => {
                                const maj = await revoquer_session_support_tenant_api(
                                  etablissement_actif.id,
                                  sess.id
                                );
                                definir_sessions_support_tenant((prev) =>
                                  prev.map((s) => (s.id === maj.id ? maj : s))
                                );
                                ajouter_toast({
                                  titre: t_ui("Session support révoquée"),
                                  variante: 'info',
                                });
                              }}
                            >
                              {t_ui("Révoquer")}
                            </Bouton>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                </Carte>
              )}

              <Carte
                className={`${
                  peut_gerer_support_tenant && est_mode_backend_actif()
                    ? 'lg:col-span-6'
                    : 'lg:col-span-12'
                } space-y-3`}
              >
                <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <LifeBuoy className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-display font-bold">
                    {t_ui("Support & tickets")}
                  </h3>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t_ui("Établissement actif : {p0}. Vos demandes et les réponses du support apparaissent ci-dessous.", {
                    p0: etablissement_actif.nom_court,
                  })}
                </p>

                {est_mode_backend_actif() && (
                  <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h4 className="text-xs font-semibold">
                      {t_ui("Tickets de cet établissement ({p0})", {
                        p0: chargement_tickets_tenant ? '…' : tickets_tenant.length,
                      })}
                    </h4>
                    {erreur_tickets_tenant ? (
                      <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
                        {erreur_tickets_tenant}
                      </p>
                    ) : chargement_tickets_tenant ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t_ui("Chargement de vos demandes…")}
                      </p>
                    ) : tickets_tenant.length > 0 ? (
                      <div className="max-h-64 overflow-y-auto space-y-2">
                        {tickets_tenant.map((ticket) => (
                          <article
                            key={ticket.id}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold">{ticket.sujet}</span>
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 shrink-0">
                                {ticket.statut}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ticket.cree_par_courriel || t_ui("Utilisateur")} ·{' '}
                              {new Date(ticket.cree_le).toLocaleString()}
                            </p>
                            <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                              {ticket.message_initial}
                            </p>
                            {ticket.reponse_plateforme && (
                              <p className="border-l-2 border-indigo-400 pl-2 text-indigo-700 dark:text-indigo-300 whitespace-pre-wrap">
                                <span className="font-semibold">{t_ui("Réponse du support :")} </span>
                                {ticket.reponse_plateforme}
                              </p>
                            )}
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {peut_gerer_support_tenant
                          ? t_ui("Aucun ticket pour cet établissement.")
                          : t_ui("Vous n’avez envoyé aucune demande d’assistance pour cet établissement.")}
                      </p>
                    )}
                  </div>
                )}

                <h4 className="text-xs font-semibold">{t_ui("Envoyer une demande")}</h4>
                {est_mode_backend_actif() ? (
                  <form onSubmit={soumettre_ticket_tenant} className="space-y-2.5 text-xs">
                    <input
                      type="text"
                      required
                      value={sujet_ticket}
                      onChange={(e) => definir_sujet_ticket(e.target.value)}
                      placeholder={t_ui("Sujet de la demande...")}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={categorie_ticket}
                        onChange={(e) => definir_categorie_ticket(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="TECHNIQUE">{t_ui("Technique")}</option>
                        <option value="FACTURATION">{t_ui("Facturation / SaaS")}</option>
                        <option value="CONFIGURATION">{t_ui("Configuration")}</option>
                        <option value="ACCES">{t_ui("Accès & sécurité")}</option>
                      </select>
                      <select
                        value={priorite_ticket}
                        onChange={(e) => definir_priorite_ticket(e.target.value)}
                        className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="BASSE">{t_ui("Basse")}</option>
                        <option value="NORMALE">{t_ui("Priorité normale")}</option>
                        <option value="HAUTE">{t_ui("Haute")}</option>
                        <option value="CRITIQUE">{t_ui("Critique")}</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={message_ticket}
                      onChange={(e) => definir_message_ticket(e.target.value)}
                      placeholder={t_ui("Décrivez votre besoin ou incident...")}
                      className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <div className="flex justify-end">
                      <Bouton
                        type="submit"
                        variante="principal"
                        taille="sm"
                        disabled={envoi_ticket_en_cours}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t_ui("Envoyer la demande")}</span>
                      </Bouton>
                    </div>
                  </form>
                ) : (
                  <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
                    {t_ui("Le serveur doit être connecté pour transmettre une demande d’assistance.")}
                  </p>
                )}
              </Carte>
            </div>
          )}
        </div>
      )}

      <ModaleConfirmationAction
        ouverte={confirmation_deconnexion_ouverte}
        sur_fermeture={() => definir_confirmation_deconnexion_ouverte(false)}
        sur_confirmation={deconnecter}
        tonalite="avertissement"
        icone="deconnexion"
        titre={t_ui("Confirmer la déconnexion")}
        sous_titre={t_ui("Session {p0}", { p0: configuration_plateforme.nom_plateforme })}
        description={t_ui("Vous êtes sur le point de fermer votre session active et de revenir vers l’accueil public de la plateforme.")}
        elements_impact={[
          { libelle: t_ui("Compte connecté"), valeur: utilisateur_actif.nom_complet },
          {
            libelle: t_ui("Rôle actif"),
            valeur: obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type),
          },
          { libelle: t_ui("Établissement actif"), valeur: etablissement_actif.nom_court },
        ]}
        note_irreversible={t_ui("Vérifiez que vos saisies ou formulaires en cours ont bien été enregistrés avant de quitter.")}
        libelle_confirmation={t_ui("Oui, me déconnecter")}
        libelle_annulation={t_ui("Rester connecté")}
      />
    </div>
  );
};
