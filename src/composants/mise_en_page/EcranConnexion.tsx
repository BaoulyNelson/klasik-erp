import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  KeyRound,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import {
  LangueSupportee,
  t_ui,
  utiliserTraduction,
} from '../../configuration/internationalisation';
import { obtenir_role_localise } from '../../configuration/roles_permissions';
import { EST_MODE_DEMO } from '../../configuration/mode_demo';
import { utiliserErp } from '../../contexte/ContexteErp';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { Bouton } from '../interface/Bouton';
import { ChampMotDePasse } from '../interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../interface/JaugeForceMotDePasse';
import { Modale } from '../interface/Modale';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { est_mode_backend_actif, obtenir_client_id_google_api } from '../../services/client_api_django';
import { afficher_bouton_google } from '../../services/service_google_identity';

const TEXTES_CONNEXION: Record<
  LangueSupportee,
  {
    creer_etab: string;
    badge_rbac: string;
    titre_connexion: string;
    sous_titre_connexion: string;
    label_identifiant: string;
    label_mdp: string;
    mdp_oublie: string;
    se_connecter: string;
    ou: string;
    google_chargement: string;
    google_continuer: string;
    mdp_demo: string;
    id_super: string;
    nouveau_sur: string;
    desc_nouveau: string;
    titre_roles: string;
    sous_titre_roles: string;
    ouvrir_super: string;
  }
> = {
  fr: {
    creer_etab: 'Créer mon établissement',
    badge_rbac: 'Accès sécurisé RBAC',
    titre_connexion: 'Connexion à votre espace',
    sous_titre_connexion:
      'Connectez-vous par courriel, identifiant (« superuser ») ou téléphone international.',
    label_identifiant: 'Courriel, téléphone ou identifiant',
    label_mdp: 'Mot de passe',
    mdp_oublie: 'Mot de passe oublié ?',
    se_connecter: 'Se connecter',
    ou: 'ou',
    google_chargement: 'Connexion avec Google...',
    google_continuer: 'Continuer avec Google',
    mdp_demo: 'Mot de passe démo unifié :',
    id_super: 'Identifiant rapide super-utilisateur :',
    nouveau_sur: 'Nouveau sur',
    desc_nouveau:
      'Déployez immédiatement votre propre école, centre de formation ou université en mode SaaS multi-établissement avec votre compte administrateur.',
    titre_roles: 'Accès rapide par rôle & Super-Administrateur',
    sous_titre_roles:
      'Cliquez sur un établissement rattaché ou sur la console Super-Admin pour ouvrir la session correspondante.',
    ouvrir_super: 'Ouvrir Console Super-Admin',
  },
  en: {
    creer_etab: 'Create my institution',
    badge_rbac: 'RBAC Secure Access',
    titre_connexion: 'Sign in to your workspace',
    sous_titre_connexion:
      'Sign in using your email, username (“superuser”), or international phone number.',
    label_identifiant: 'Email, phone, or username',
    label_mdp: 'Password',
    mdp_oublie: 'Forgot password?',
    se_connecter: 'Sign in',
    ou: 'or',
    google_chargement: 'Signing in with Google...',
    google_continuer: 'Continue with Google',
    mdp_demo: 'Unified demo password:',
    id_super: 'Quick superuser handle:',
    nouveau_sur: 'New to',
    desc_nouveau:
      'Deploy your own school, training center, or university instantly in multi-tenant SaaS mode with your administrator account.',
    titre_roles: 'Quick Role Access & Super-Administrator',
    sous_titre_roles:
      'Click any attached institution or the Super-Admin Console to open that session.',
    ouvrir_super: 'Open Super-Admin Console',
  },
  es: {
    creer_etab: 'Crear mi institución',
    badge_rbac: 'Acceso seguro RBAC',
    titre_connexion: 'Iniciar sesión',
    sous_titre_connexion:
      'Acceda con su correo, usuario (« superuser ») o teléfono internacional.',
    label_identifiant: 'Correo, teléfono o usuario',
    label_mdp: 'Contraseña',
    mdp_oublie: '¿Olvidaste tu contraseña?',
    se_connecter: 'Entrar',
    ou: 'o',
    google_chargement: 'Conectando con Google...',
    google_continuer: 'Continuar con Google',
    mdp_demo: 'Contraseña demo unificada:',
    id_super: 'Acceso rápido superusuario:',
    nouveau_sur: '¿Nuevo en',
    desc_nouveau:
      'Implemente su propia escuela, centro profesional o universidad al instante en modo SaaS multisede.',
    titre_roles: 'Acceso rápido por rol y Super-Administrador',
    sous_titre_roles:
      'Haga clic en una institución asociada o en la consola Super-Admin para iniciar sesión.',
    ouvrir_super: 'Abrir Consola Super-Admin',
  },
  ht: {
    creer_etab: 'Kreye etablisman mwen',
    badge_rbac: 'Aksè sekirize RBAC',
    titre_connexion: 'Koneksyon nan espas ou',
    sous_titre_connexion:
      'Konekte ak imèl, idantifyan (« superuser ») oswa nimewo telefòn entènasyonal.',
    label_identifiant: 'Imèl, telefòn oswa idantifyan',
    label_mdp: 'Modpas',
    mdp_oublie: 'Ou bliye modpas ou?',
    se_connecter: 'Konekte',
    ou: 'oswa',
    google_chargement: 'Koneksyon ak Google...',
    google_continuer: 'Kontinye ak Google',
    mdp_demo: 'Modpas demo inifye:',
    id_super: 'Idantifyan rapid sipè-itilizatè:',
    nouveau_sur: 'Nouvo sou',
    desc_nouveau:
      'Deplwaye lekòl ou, sant fòmasyon oswa inivèsite ou touswit nan mòd SaaS milti-etablisman.',
    titre_roles: 'Aksè rapid pa wòl ak Sipè-Administratè',
    sous_titre_roles:
      'Klike sou yon etablisman oswa sou konsòl Sipè-Admin pou louvri sesyon an.',
    ouvrir_super: 'Louvri Konsòl Sipè-Admin',
  },
};

export const EcranConnexion: React.FC = () => {
  utiliserTraduction();
  const {
    ecran_connexion_ouvert,
    definir_ecran_connexion_ouvert,
    definir_modale_nouvel_etablissement_ouverte,
    langue_active,
    connecter_utilisateur,
    connecter_avec_google,
    authentifier_par_identifiants,
    defi_2fa_en_attente,
    soumettre_code_2fa,
    annuler_defi_2fa,
    demander_reinitialisation_mot_de_passe,
    confirmer_reinitialisation_mot_de_passe,
    etablissements,
    utilisateurs,
    configuration_plateforme,
  } = utiliserErp();

  const txt = TEXTES_CONNEXION[langue_active] ?? TEXTES_CONNEXION.fr;
  const est_en_ligne = useOnlineStatus();
  const connexion_google_active = est_mode_backend_actif();
  const bouton_google_ref = useRef<HTMLDivElement | null>(null);
  const traiter_credential_google_ref = useRef<(credential: string) => void>(() => undefined);

  const [courriel_saisi, definir_courriel_saisi] = useState(
    EST_MODE_DEMO ? 'superadmin@klasik-erp.org' : ''
  );
  const [mot_de_passe_saisi, definir_mot_de_passe_saisi] = useState(
    EST_MODE_DEMO ? 'Demo2026!' : ''
  );
  const [message_erreur, definir_message_erreur] = useState<string | null>(null);
  const [chargement_connexion, definir_chargement_connexion] = useState(false);
  const [chargement_google, definir_chargement_google] = useState(false);
  const [code_2fa_saisi, definir_code_2fa_saisi] = useState('');
  const [chargement_2fa, definir_chargement_2fa] = useState(false);

  // Parcours Mot de passe oublié (OTP)
  const [mode_reinitialisation, definir_mode_reinitialisation] = useState<
    'aucun' | 'demande' | 'confirmation'
  >('aucun');
  const [identifiant_reinit, definir_identifiant_reinit] = useState('');
  const [code_otp_reinit, definir_code_otp_reinit] = useState('');
  const [nouveau_mot_de_passe_reinit, definir_nouveau_mot_de_passe_reinit] = useState('');
  const [confirmation_mot_de_passe_reinit, definir_confirmation_mot_de_passe_reinit] =
    useState('');
  const [cible_masquee_reinit, definir_cible_masquee_reinit] = useState<string | null>(null);
  const [otp_demo_reinit, definir_otp_demo_reinit] = useState<string | null>(null);
  const [erreur_reinit, definir_erreur_reinit] = useState<string | null>(null);
  const [chargement_reinit, definir_chargement_reinit] = useState(false);

  const super_utilisateur =
    utilisateurs.find((utilisateur) => utilisateur.est_super_admin_plateforme) ?? utilisateurs[0];
  const autres_utilisateurs = utilisateurs.filter(
    (utilisateur) => utilisateur.id !== super_utilisateur?.id
  );

  const gerer_connexion_manuelle = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    if (chargement_connexion) return;
    definir_message_erreur(null);
    definir_chargement_connexion(true);
    try {
      const resultat = await authentifier_par_identifiants(courriel_saisi, mot_de_passe_saisi);
      if (!resultat.ok) {
        definir_message_erreur(resultat.erreur ?? 'Identifiants incorrects.');
        return;
      }
      definir_message_erreur(null);
    } finally {
      definir_chargement_connexion(false);
    }
  };

  const gerer_verification_2fa = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    if (chargement_2fa || !code_2fa_saisi.trim()) return;
    definir_message_erreur(null);
    definir_chargement_2fa(true);
    try {
      const resultat = await soumettre_code_2fa(code_2fa_saisi.trim());
      if (!resultat.ok) {
        definir_message_erreur(resultat.erreur ?? t_ui("Code 2FA invalide."));
        return;
      }
      definir_code_2fa_saisi('');
      definir_message_erreur(null);
    } finally {
      definir_chargement_2fa(false);
    }
  };

  const gerer_connexion_google = useCallback(async (credential: string) => {
    definir_message_erreur(null);
    definir_chargement_google(true);
    try {
      const resultat = await connecter_avec_google(credential);
      if (!resultat.ok) {
        definir_message_erreur(resultat.erreur ?? 'Connexion Google impossible.');
      }
    } finally {
      definir_chargement_google(false);
    }
  }, [connecter_avec_google]);

  useEffect(() => {
    traiter_credential_google_ref.current = (credential) => {
      void gerer_connexion_google(credential);
    };
  }, [gerer_connexion_google]);

  useEffect(() => {
    const conteneur = bouton_google_ref.current;
    if (!connexion_google_active || !ecran_connexion_ouvert || !conteneur) return;

    let annuler = false;
    let nettoyer_bouton: (() => void) | undefined;

    const initialiser_bouton_google = async () => {
      try {
        const client_id = await obtenir_client_id_google_api();
        if (annuler) return;
        nettoyer_bouton = await afficher_bouton_google(
          conteneur,
          client_id,
          (credential) => traiter_credential_google_ref.current(credential),
          langue_active
        );
        if (annuler) nettoyer_bouton();
      } catch (erreur: unknown) {
        if (!annuler) {
          definir_message_erreur(
            erreur instanceof Error
              ? erreur.message
              : t_ui("Impossible de charger le service de connexion Google.")
          );
        }
      }
    };

    void initialiser_bouton_google();
    return () => {
      annuler = true;
      nettoyer_bouton?.();
    };
  }, [connexion_google_active, ecran_connexion_ouvert, langue_active]);

  const gerer_demande_reinitialisation = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    if (chargement_reinit) return;
    definir_erreur_reinit(null);
    definir_chargement_reinit(true);
    try {
      const resultat = await demander_reinitialisation_mot_de_passe(identifiant_reinit);
      if (!resultat.ok) {
        definir_erreur_reinit(resultat.erreur ?? 'Impossible d’envoyer le code.');
        return;
      }
      definir_erreur_reinit(null);
      definir_cible_masquee_reinit(resultat.cible_masquee ?? null);
      definir_otp_demo_reinit(resultat.otp_demo ?? null);
      definir_mode_reinitialisation('confirmation');
    } finally {
      definir_chargement_reinit(false);
    }
  };

  const gerer_confirmation_reinitialisation = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    if (chargement_reinit) return;
    if (nouveau_mot_de_passe_reinit !== confirmation_mot_de_passe_reinit) {
      definir_erreur_reinit('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    definir_erreur_reinit(null);
    definir_chargement_reinit(true);
    try {
      const resultat = await confirmer_reinitialisation_mot_de_passe(
        identifiant_reinit,
        code_otp_reinit,
        nouveau_mot_de_passe_reinit
      );
      if (!resultat.ok) {
        definir_erreur_reinit(resultat.erreur ?? 'Réinitialisation impossible.');
        return;
      }
      definir_courriel_saisi(identifiant_reinit);
      definir_mot_de_passe_saisi(nouveau_mot_de_passe_reinit);
      definir_mode_reinitialisation('aucun');
      definir_code_otp_reinit('');
      definir_nouveau_mot_de_passe_reinit('');
      definir_confirmation_mot_de_passe_reinit('');
      definir_otp_demo_reinit(null);
      definir_cible_masquee_reinit(null);
      definir_erreur_reinit(null);
      definir_message_erreur(null);
    } finally {
      definir_chargement_reinit(false);
    }
  };

  return (
    <Modale
      ouverte={ecran_connexion_ouvert}
      sur_fermeture={() => definir_ecran_connexion_ouvert(false)}
      titre={txt.titre_connexion}
      sous_titre={txt.sous_titre_connexion}
      classe_largeur_max={EST_MODE_DEMO ? 'max-w-6xl' : 'max-w-lg'}
    >
        <div
          className={
            EST_MODE_DEMO
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
              : 'max-w-lg mx-auto space-y-4'
          }
        >
          {/* Formulaire de connexion classique + création SaaS */}
          <div className={EST_MODE_DEMO ? 'lg:col-span-4 space-y-4' : 'space-y-4'}>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              {defi_2fa_en_attente ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      annuler_defi_2fa();
                      definir_code_2fa_saisi('');
                      definir_message_erreur(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-3 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t_ui("Retour à la connexion")}</span>
                  </button>

                  <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t_ui("Vérification à deux facteurs (2FA)")}</span>
                  </div>
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Saisissez votre code de sécurité")}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {t_ui("Compte")} <span className="font-mono font-semibold">{defi_2fa_en_attente.utilisateur_masque}</span> —{' '}
                    {t_ui("entrez le code à 6 chiffres de votre application d’authentification ou un code de secours.")}
                  </p>

                  <form onSubmit={gerer_verification_2fa} className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t_ui("Code TOTP ou code de secours *")}
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={code_2fa_saisi}
                        onChange={(e) => definir_code_2fa_saisi(e.target.value)}
                        placeholder="123456"
                        className="w-full px-3 py-2.5 text-sm font-mono tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                    </div>

                    {message_erreur && (
                      <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                        {message_erreur}
                      </p>
                    )}

                    <Bouton
                      type="submit"
                      variante="principal"
                      className="w-full"
                      disabled={chargement_2fa || !code_2fa_saisi.trim()}
                    >
                      <span>{chargement_2fa ? t_ui("Vérification...") : t_ui("Valider et se connecter")}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Bouton>
                  </form>
                </>
              ) : mode_reinitialisation === 'aucun' ? (
                <>
                  <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs font-semibold mb-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{txt.badge_rbac}</span>
                  </div>

                  <form onSubmit={gerer_connexion_manuelle} className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {txt.label_identifiant}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={courriel_saisi}
                          onChange={(evenement) => definir_courriel_saisi(evenement.target.value)}
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                          placeholder={EST_MODE_DEMO ? 'superadmin@klasik-erp.org' : 'nom@etablissement.org'}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {txt.label_mdp}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            definir_identifiant_reinit(courriel_saisi);
                            definir_erreur_reinit(null);
                            definir_mode_reinitialisation('demande');
                          }}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 cursor-pointer"
                        >
                          {txt.mdp_oublie}
                        </button>
                      </div>
                      <ChampMotDePasse
                        icone_gauche={<Lock className="w-4 h-4" />}
                        value={mot_de_passe_saisi}
                        onChange={(evenement) =>
                          definir_mot_de_passe_saisi(evenement.target.value)
                        }
                        className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                    </div>

                    {message_erreur && (
                      <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                        {message_erreur}
                      </p>
                    )}

                    {!est_en_ligne && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg p-2.5">
                        {t_ui("Action impossible hors ligne. Rétablissez la connexion internet puis réessayez.")}
                      </p>
                    )}

                    <Bouton
                      type="submit"
                      variante="principal"
                      className="w-full"
                      disabled={chargement_connexion || !est_en_ligne}
                    >
                      <span>{chargement_connexion ? t_ui("Connexion...") : txt.se_connecter}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Bouton>
                  </form>

                  {connexion_google_active && (
                    <>
                      <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        <span>{txt.ou}</span>
                        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      </div>

                      <div
                        ref={bouton_google_ref}
                        aria-label={txt.google_continuer}
                        aria-busy={chargement_google}
                        className={`flex min-h-[40px] justify-center transition-opacity ${
                          chargement_google || !est_en_ligne ? 'pointer-events-none opacity-60' : ''
                        }`}
                      />
                      {chargement_google && (
                        <p role="status" className="mt-2 text-center text-xs text-slate-500">
                          {txt.google_chargement}
                        </p>
                      )}
                    </>
                  )}

                  {EST_MODE_DEMO && (
                    <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                      <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{txt.mdp_demo}</span>
                        <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                          {t_ui("Demo2026!")}
                        </code>
                      </div>
                      <p>
                        {txt.id_super} <code className="font-mono">{t_ui("superuser")}</code>
                      </p>
                    </div>
                  )}
                </>
              ) : mode_reinitialisation === 'demande' ? (
                <>
                  <button
                    type="button"
                    onClick={() => definir_mode_reinitialisation('aucun')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-3 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t_ui("Retour à la connexion")}</span>
                  </button>
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Réinitialiser votre mot de passe")}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {t_ui("Saisissez votre courriel, téléphone ou identifiant pour recevoir un code à 6 chiffres.")}
                  </p>

                  <form onSubmit={gerer_demande_reinitialisation} className="mt-4 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t_ui("Courriel, téléphone ou identifiant *")}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={identifiant_reinit}
                          onChange={(evenement) =>
                            definir_identifiant_reinit(evenement.target.value)
                          }
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                          placeholder="nom@etablissement.org"
                        />
                      </div>
                    </div>

                    {erreur_reinit && (
                      <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                        {erreur_reinit}
                      </p>
                    )}

                    <Bouton
                      type="submit"
                      variante="principal"
                      className="w-full"
                      disabled={chargement_reinit || !est_en_ligne}
                    >
                      <span>{chargement_reinit ? t_ui("Envoi en cours...") : t_ui("Envoyer le code de vérification")}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Bouton>
                  </form>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => definir_mode_reinitialisation('demande')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-3 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t_ui("Modifier l’identifiant")}</span>
                  </button>
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                    {t_ui("Définir un nouveau mot de passe")}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {t_ui("Code envoyé vers")}{' '}
                    <span className="font-mono font-semibold">{cible_masquee_reinit}</span> {t_ui("(valide 15 min).")}
                  </p>

                  {EST_MODE_DEMO && otp_demo_reinit && (
                    <div className="mt-3 p-2.5 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 text-xs flex items-center justify-between gap-2">
                      <span className="text-indigo-800 dark:text-indigo-300">
                        {t_ui("Code OTP (aperçu local sans SMTP) :")}
                      </span>
                      <button
                        type="button"
                        onClick={() => definir_code_otp_reinit(otp_demo_reinit)}
                        className="font-mono font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 cursor-pointer"
                        title={t_ui("Cliquer pour remplir automatiquement")}
                      >
                        {otp_demo_reinit}
                      </button>
                    </div>
                  )}

                  <form onSubmit={gerer_confirmation_reinitialisation} className="mt-4 space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">
                        {t_ui("Code de vérification (6 chiffres) *")}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={code_otp_reinit}
                        onChange={(evenement) => definir_code_otp_reinit(evenement.target.value)}
                        placeholder="123456"
                        className="w-full px-3 py-2 text-sm font-mono tracking-widest rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">{t_ui("Nouveau mot de passe *")}</label>
                      <ChampMotDePasse
                        required
                        icone_gauche={<Lock className="w-4 h-4" />}
                        value={nouveau_mot_de_passe_reinit}
                        onChange={(evenement) =>
                          definir_nouveau_mot_de_passe_reinit(evenement.target.value)
                        }
                        className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <JaugeForceMotDePasse
                        mot_de_passe={nouveau_mot_de_passe_reinit}
                        sur_generation={(genere) => {
                          definir_nouveau_mot_de_passe_reinit(genere);
                          definir_confirmation_mot_de_passe_reinit(genere);
                        }}
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">
                        {t_ui("Confirmer le mot de passe *")}
                      </label>
                      <ChampMotDePasse
                        required
                        icone_gauche={<Lock className="w-4 h-4" />}
                        value={confirmation_mot_de_passe_reinit}
                        onChange={(evenement) =>
                          definir_confirmation_mot_de_passe_reinit(evenement.target.value)
                        }
                        className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>

                    {erreur_reinit && (
                      <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                        {erreur_reinit}
                      </p>
                    )}

                    <Bouton
                      type="submit"
                      variante="principal"
                      className="w-full"
                      disabled={chargement_reinit || !est_en_ligne}
                    >
                      <span>{chargement_reinit ? t_ui("Validation...") : t_ui("Valider le nouveau mot de passe")}</span>
                    </Bouton>
                  </form>
                </>
              )}
            </div>

            {configuration_plateforme.autoriser_creation_autonome ? (
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/30 p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-300">
                  <Building2 className="w-4 h-4" />
                  <span>
                    {txt.nouveau_sur} {configuration_plateforme.nom_plateforme} ?
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {txt.desc_nouveau}
                </p>
                <Bouton
                  variante="principal"
                  taille="sm"
                  className="w-full"
                  onClick={() => {
                    definir_ecran_connexion_ouvert(false);
                    definir_modale_nouvel_etablissement_ouverte(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{txt.creer_etab}</span>
                </Bouton>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                  <Building2 className="w-4 h-4 text-slate-500" />
                  <span>{configuration_plateforme.entite_legale}</span>
                </div>
                <p>{t_ui("Ouverture de compte sur invitation de l’opérateur.")}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  {configuration_plateforme.courriel_support} ·{' '}
                  {configuration_plateforme.telephone_support}
                </p>
              </div>
            )}
          </div>

          {/* Grille des comptes de test par rôle (mode démonstration uniquement) */}
          {EST_MODE_DEMO && (
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-display font-bold text-slate-900 dark:text-slate-100">
                  {txt.titre_roles}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {txt.sous_titre_roles}
                </p>
              </div>
            </div>

            {super_utilisateur && (
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {super_utilisateur.nom_complet} {t_ui("— Super-Administrateur Plateforme (Superuser)")}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                    {super_utilisateur.courriel} {t_ui("· Accès global à tous les établissements (")}
                    {etablissements.length})
                  </div>
                </div>
                <Bouton
                  variante="principal"
                  taille="sm"
                  onClick={() => connecter_utilisateur(super_utilisateur.id)}
                >
                  <span>{txt.ouvrir_super}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Bouton>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {autres_utilisateurs.map((utilisateur) => (
                <div
                  key={utilisateur.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {utilisateur.nom_complet}
                      </span>
                      {utilisateur.affiliations.length > 1 && (
                        <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                          {t_ui("Multi-établissements (")}{utilisateur.affiliations.length})
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {utilisateur.courriel} · {utilisateur.telephone}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {utilisateur.affiliations.map((affiliation) => {
                      const etab = etablissements.find(
                        (element) => element.id === affiliation.id_etablissement
                      );
                      if (!etab) return null;
                      return (
                        <button
                          key={`${utilisateur.id}-${affiliation.id_etablissement}`}
                          type="button"
                          onClick={() => connecter_utilisateur(utilisateur.id, etab.id)}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <BadgeTypeEtablissement type={etab.type} compact />
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {etab.nom_court}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            {obtenir_role_localise(affiliation.id_role).libelle_court} →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          )}
        </div>
    </Modale>
  );
};
