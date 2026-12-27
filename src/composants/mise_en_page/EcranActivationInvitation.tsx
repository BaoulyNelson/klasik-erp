import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Globe,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  OPTIONS_LANGUES,
  t_ui,
  utiliserTraduction,
} from '../../configuration/internationalisation';
import { obtenir_role_localise } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import { ConfigurationEtablissement, InvitationUtilisateur, StatutInvitation } from '../../modeles/erp';
import {
  est_mode_backend_actif,
  verifier_invitation_api,
} from '../../services/client_api_django';
import {
  calculer_statut_effectif_invitation,
  formater_date_heure_invitation,
  formater_delai_restant_invitation,
} from '../../services/service_invitations';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { Bouton } from '../interface/Bouton';
import { ChampMotDePasse } from '../interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../interface/JaugeForceMotDePasse';
import { LogoPlateforme } from '../interface/LogoPlateforme';
import { BoutonConnexionGoogle } from '../authentification/BoutonConnexionGoogle';
import { obtenir_theme_etablissement } from '../interface/theme_etablissement';

export const EcranActivationInvitation: React.FC = () => {
  utiliserTraduction();
  const {
    jeton_invitation_actif,
    ouvrir_activation_invitation,
    resoudre_invitation_par_jeton,
    activer_invitation_avec_mot_de_passe,
    connecter_avec_google,
    definir_ecran_connexion_ouvert,
    langue_active,
    definir_langue_active,
    configuration_plateforme,
  } = utiliserErp();

  const [mot_de_passe_actuel, definir_mot_de_passe_actuel] = useState('');
  const [mot_de_passe, definir_mot_de_passe] = useState('');
  const [confirmation_mot_de_passe, definir_confirmation_mot_de_passe] = useState('');
  const [erreur, definir_erreur] = useState<string | null>(null);
  const [activation_en_cours, definir_activation_en_cours] = useState(false);
  const [chargement_backend, definir_chargement_backend] = useState(false);
  const [resolution_backend, definir_resolution_backend] = useState<{
    trouve: boolean;
    statut_effectif?: StatutInvitation;
    invitation?: InvitationUtilisateur;
    etablissement?: Pick<ConfigurationEtablissement, 'id' | 'nom' | 'nom_court' | 'type'>;
    utilisateur_existant?: boolean;
  } | null>(null);

  const mode_backend = est_mode_backend_actif();

  useEffect(() => {
    if (!mode_backend || !jeton_invitation_actif) {
      definir_resolution_backend(null);
      definir_chargement_backend(false);
      return;
    }
    let annule = false;
    definir_chargement_backend(true);
    verifier_invitation_api(jeton_invitation_actif)
      .then((donnees) => {
        if (annule) return;
        definir_resolution_backend({
          trouve: true,
          statut_effectif: calculer_statut_effectif_invitation(donnees.invitation),
          invitation: donnees.invitation,
          etablissement: donnees.etablissement,
          utilisateur_existant: donnees.utilisateur_existant,
        });
      })
      .catch(() => {
        if (annule) return;
        definir_resolution_backend({ trouve: false });
      })
      .finally(() => {
        if (!annule) definir_chargement_backend(false);
      });
    return () => {
      annule = true;
    };
  }, [mode_backend, jeton_invitation_actif]);

  const resolution_locale = useMemo(() => {
    if (mode_backend || !jeton_invitation_actif) return null;
    return resoudre_invitation_par_jeton(jeton_invitation_actif);
  }, [mode_backend, jeton_invitation_actif, resoudre_invitation_par_jeton]);

  const resolution = mode_backend ? resolution_backend : resolution_locale;

  if (!jeton_invitation_actif) return null;

  if (mode_backend && (chargement_backend || !resolution)) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-8 text-center space-y-2">
          <div className="text-sm font-display font-bold">{t_ui("Vérification du lien d’invitation...")}</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t_ui("Validation cryptographique du jeton auprès du serveur en cours.")}
          </p>
        </div>
      </div>
    );
  }

  if (!resolution) return null;

  const { trouve, statut_effectif, invitation, etablissement, utilisateur_existant } = resolution;
  const theme_etab = obtenir_theme_etablissement(etablissement?.type ?? 'PRO');
  const role_libelle = invitation
    ? obtenir_role_localise(invitation.id_role, langue_active).libelle
    : '';

  const gerer_activation = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    if (activation_en_cours) return;
    definir_erreur(null);
    if (utilisateur_existant && !mot_de_passe_actuel.trim()) {
      definir_erreur(t_ui("Veuillez saisir votre mot de passe actuel pour confirmer votre identité."));
      return;
    }
    if (mot_de_passe !== confirmation_mot_de_passe) {
      definir_erreur(t_ui("Les deux mots de passe saisis ne correspondent pas."));
      return;
    }
    definir_activation_en_cours(true);
    try {
      const resultat = await activer_invitation_avec_mot_de_passe(
        jeton_invitation_actif,
        mot_de_passe,
        utilisateur_existant ? mot_de_passe_actuel : undefined
      );
      if (!resultat.ok) {
        definir_erreur(resultat.erreur ?? t_ui("Activation impossible."));
        return;
      }
      definir_mot_de_passe_actuel('');
      definir_mot_de_passe('');
      definir_confirmation_mot_de_passe('');
    } finally {
      definir_activation_en_cours(false);
    }
  };

  const gerer_connexion_google_invitation = async (
    id_token: string,
    _flow: 'login' | 'register' | 'invite' = 'invite',
    invitation_code = jeton_invitation_actif ?? ''
  ) => {
    if (!est_mode_backend_actif()) return;
    const resultat = await connecter_avec_google(id_token, {
      flow: 'invite',
      invitation_code,
    });
    if (!resultat.ok) {
      definir_erreur(resultat.erreur ?? t_ui("Activation Google impossible."));
    }
  };

  const quitter_vers_connexion = () => {
    ouvrir_activation_invitation(null);
    definir_ecran_connexion_ouvert(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* En-tête épuré */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoPlateforme configuration={configuration_plateforme} />
            <div>
              <div className="text-sm font-display font-bold leading-tight">
                {configuration_plateforme.nom_plateforme}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t_ui("Activation sécurisée par lien d’invitation")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={langue_active}
                onChange={(e) => definir_langue_active(e.target.value as typeof langue_active)}
                aria-label={t_ui("Langue")}
                className="bg-transparent font-medium focus:outline-none"
              >
                {OPTIONS_LANGUES.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.code_court} · {opt.libelle}
                  </option>
                ))}
              </select>
            </div>

            <Bouton
              type="button"
              variante="secondaire"
              taille="sm"
              onClick={() => ouvrir_activation_invitation(null)}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t_ui("Retour")}</span>
            </Bouton>
          </div>
        </div>
      </header>

      {/* Contenu principal centré */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 sm:p-8 space-y-6">
          {!trouve || !invitation ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h1 className="text-lg font-display font-bold">
                    {t_ui("Lien d’invitation invalide ou introuvable")}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t_ui("Ce lien d’activation ne correspond à aucune invitation active dans cet espace. Vérifiez le lien reçu par courriel ou demandez à votre administrateur de vous renvoyer une invitation.")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Bouton
                  variante="principal"
                  taille="sm"
                  onClick={quitter_vers_connexion}
                >
                  {t_ui("Aller à la connexion")}
                </Bouton>
                <Bouton
                  variante="secondaire"
                  taille="sm"
                  onClick={() => ouvrir_activation_invitation(null)}
                >
                  {t_ui("Fermer")}
                </Bouton>
              </div>
            </div>
          ) : statut_effectif === 'REVOQUEE' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Ban className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h1 className="text-lg font-display font-bold">
                    {t_ui("Invitation révoquée")}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t_ui("L’invitation destinée à {p0} pour {p1} a été révoquée par un administrateur. Veuillez demander un nouveau lien si vous devez toujours accéder à cet établissement.", {
                      p0: invitation.courriel,
                      p1: invitation.nom_etablissement,
                    })}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Bouton variante="principal" taille="sm" onClick={quitter_vers_connexion}>
                  {t_ui("Aller à la connexion")}
                </Bouton>
                <Bouton
                  variante="secondaire"
                  taille="sm"
                  onClick={() => ouvrir_activation_invitation(null)}
                >
                  {t_ui("Fermer")}
                </Bouton>
              </div>
            </div>
          ) : statut_effectif === 'EXPIREE' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h1 className="text-lg font-display font-bold">
                    {t_ui("Ce lien d’invitation a expiré")}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t_ui("Pour des raisons de sécurité, les liens d’invitation expirent après 48 heures. Ce lien destiné à {p0} a expiré le {p1}. Demandez à votre établissement de renvoyer l’invitation.", {
                      p0: invitation.courriel,
                      p1: formater_date_heure_invitation(invitation.expire_le, langue_active),
                    })}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Bouton variante="principal" taille="sm" onClick={quitter_vers_connexion}>
                  {t_ui("Aller à la connexion")}
                </Bouton>
                <Bouton
                  variante="secondaire"
                  taille="sm"
                  onClick={() => ouvrir_activation_invitation(null)}
                >
                  {t_ui("Fermer")}
                </Bouton>
              </div>
            </div>
          ) : statut_effectif === 'ACCEPTEE' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h1 className="text-lg font-display font-bold">
                    {t_ui("Invitation déjà activée")}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t_ui("Ce lien unique a déjà été utilisé par {p0} le {p1}. Vous pouvez vous connecter directement à {p2} avec votre mot de passe.", {
                      p0: invitation.courriel,
                      p1: formater_date_heure_invitation(invitation.acceptee_le, langue_active),
                      p2: invitation.nom_etablissement,
                    })}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Bouton variante="principal" taille="sm" onClick={quitter_vers_connexion}>
                  {t_ui("Se connecter maintenant")}
                </Bouton>
                <Bouton
                  variante="secondaire"
                  taille="sm"
                  onClick={() => ouvrir_activation_invitation(null)}
                >
                  {t_ui("Fermer")}
                </Bouton>
              </div>
            </div>
          ) : (
            <>
              {/* Invitation valide (EN_ATTENTE < 48h) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t_ui("Invitation valide · Lien unique sécurisé")}</span>
                  </div>
                  <span className="text-[11px] font-medium tabular-nums text-amber-700 dark:text-amber-300">
                    {formater_delai_restant_invitation(invitation.expire_le, langue_active)}
                  </span>
                </div>

                <div>
                  <h1 className="text-xl font-display font-bold">
                    {t_ui("Créez votre mot de passe d’accès")}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {t_ui("{p0} vous invite à rejoindre l’espace sécurisé de l’établissement ci-dessous.", {
                      p0: invitation.invite_par_nom,
                    })}
                  </p>
                </div>
              </div>

              {/* Détails établissement + rôle + fonction */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-900 dark:text-slate-100">
                    <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{etablissement?.nom ?? invitation.nom_etablissement}</span>
                  </div>
                  {etablissement && <BadgeTypeEtablissement type={etablissement.type} />}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="text-slate-400">{t_ui("Collaborateur :")} </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {invitation.nom_complet}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">{t_ui("Courriel :")} </span>
                    <span className="font-mono">{invitation.courriel}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">{t_ui("Rôle RBAC :")} </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {role_libelle}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">{t_ui("Fonction :")} </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {invitation.fonction_locale}
                    </span>
                  </div>
                </div>

                {utilisateur_existant && (
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-300 pt-1 border-t border-slate-200 dark:border-slate-800">
                    {t_ui("Un compte existe déjà avec ce courriel : saisissez votre mot de passe actuel pour associer cet établissement en toute sécurité et définir votre nouveau mot de passe.")}
                  </p>
                )}
              </div>

              {/* Formulaire de définition du mot de passe */}
              <BoutonConnexionGoogle
                flow="invite"
                invitation_code={jeton_invitation_actif}
                sur_credential={gerer_connexion_google_invitation}
                className="w-full"
              />
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span>{t_ui("ou utilisez un mot de passe")}</span>
                <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>
              <form onSubmit={gerer_activation} className="space-y-4 text-xs">
                {utilisateur_existant && (
                  <div>
                    <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                      {t_ui("Mot de passe actuel du compte *")}
                    </label>
                    <ChampMotDePasse
                      required
                      icone_gauche={<Lock className="w-4 h-4" />}
                      value={mot_de_passe_actuel}
                      onChange={(e) => definir_mot_de_passe_actuel(e.target.value)}
                      placeholder={t_ui("Confirmez votre mot de passe actuel")}
                      className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    {t_ui("Nouveau mot de passe personnel *")}
                  </label>
                  <ChampMotDePasse
                    required
                    icone_gauche={<Lock className="w-4 h-4" />}
                    value={mot_de_passe}
                    onChange={(e) => definir_mot_de_passe(e.target.value)}
                    placeholder={t_ui("Minimum 8 caractères (lettre + chiffre)")}
                    className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <JaugeForceMotDePasse
                    mot_de_passe={mot_de_passe}
                    sur_generation={(genere) => {
                      definir_mot_de_passe(genere);
                      definir_confirmation_mot_de_passe(genere);
                    }}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                    {t_ui("Confirmer votre mot de passe *")}
                  </label>
                  <ChampMotDePasse
                    required
                    icone_gauche={<Lock className="w-4 h-4" />}
                    value={confirmation_mot_de_passe}
                    onChange={(e) => definir_confirmation_mot_de_passe(e.target.value)}
                    placeholder={t_ui("Saisir à nouveau le mot de passe")}
                    className="w-full py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>

                {erreur && (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                    {erreur}
                  </p>
                )}

                <Bouton
                  type="submit"
                  variante="principal"
                  taille="md"
                  classe_accent={theme_etab.bouton_principal}
                  className="w-full"
                  disabled={activation_en_cours}
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {activation_en_cours
                      ? t_ui("Activation en cours...")
                      : t_ui("Activer mon compte et accéder à l’établissement")}
                  </span>
                </Bouton>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
