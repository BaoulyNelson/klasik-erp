import React, { useMemo, useState } from 'react';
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
import {
  formater_date_heure_invitation,
  formater_delai_restant_invitation,
} from '../../services/service_invitations';
import { BadgeTypeEtablissement } from '../interface/BadgeTypeEtablissement';
import { Bouton } from '../interface/Bouton';
import { ChampMotDePasse } from '../interface/ChampMotDePasse';
import { JaugeForceMotDePasse } from '../interface/JaugeForceMotDePasse';
import { LogoPlateforme } from '../interface/LogoPlateforme';
import { obtenir_theme_etablissement } from '../interface/theme_etablissement';

export const EcranActivationInvitation: React.FC = () => {
  utiliserTraduction();
  const {
    jeton_invitation_actif,
    ouvrir_activation_invitation,
    resoudre_invitation_par_jeton,
    activer_invitation_avec_mot_de_passe,
    definir_ecran_connexion_ouvert,
    langue_active,
    definir_langue_active,
    configuration_plateforme,
  } = utiliserErp();

  const [mot_de_passe, definir_mot_de_passe] = useState('');
  const [confirmation_mot_de_passe, definir_confirmation_mot_de_passe] = useState('');
  const [erreur, definir_erreur] = useState<string | null>(null);

  const resolution = useMemo(() => {
    if (!jeton_invitation_actif) return null;
    return resoudre_invitation_par_jeton(jeton_invitation_actif);
  }, [jeton_invitation_actif, resoudre_invitation_par_jeton]);

  if (!jeton_invitation_actif || !resolution) return null;

  const { trouve, statut_effectif, invitation, etablissement, utilisateur_existant } = resolution;
  const theme_etab = obtenir_theme_etablissement(etablissement?.type ?? 'PRO');
  const role_libelle = invitation
    ? obtenir_role_localise(invitation.id_role, langue_active).libelle
    : '';

  const gerer_activation = (evenement: React.FormEvent) => {
    evenement.preventDefault();
    definir_erreur(null);
    if (mot_de_passe !== confirmation_mot_de_passe) {
      definir_erreur(t_ui("Les deux mots de passe saisis ne correspondent pas."));
      return;
    }
    const resultat = activer_invitation_avec_mot_de_passe(jeton_invitation_actif, mot_de_passe);
    if (!resultat.ok) {
      definir_erreur(resultat.erreur ?? t_ui("Activation impossible."));
      return;
    }
    definir_mot_de_passe('');
    definir_confirmation_mot_de_passe('');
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
                    {t_ui("Un compte existe déjà avec ce courriel : la validation associera cet établissement à votre profil et mettra à jour votre mot de passe.")}
                  </p>
                )}
              </div>

              {/* Formulaire de définition du mot de passe */}
              <form onSubmit={gerer_activation} className="space-y-4 text-xs">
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
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{t_ui("Activer mon compte et accéder à l’établissement")}</span>
                </Bouton>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
