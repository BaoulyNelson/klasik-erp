import React, { useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { Bouton } from '../../composants/interface/Bouton';
import { Modale } from '../../composants/interface/Modale';
import { obtenir_theme_etablissement } from '../../composants/interface/theme_etablissement';
import {
  obtenir_langue_globale,
  t_ui,
  utiliserTraduction,
} from '../../configuration/internationalisation';
import { obtenir_role_localise } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import { InvitationUtilisateur } from '../../modeles/erp';
import {
  calculer_statut_effectif_invitation,
  construire_contenu_courriel_invitation,
  construire_lien_invitation,
  formater_date_heure_invitation,
  formater_delai_restant_invitation,
} from '../../services/service_invitations';

interface PropsModaleApercuCourriel {
  invitation: InvitationUtilisateur | null;
  sur_fermeture: () => void;
  sur_invitation_mise_a_jour?: (invitation: InvitationUtilisateur) => void;
}

export const ModaleApercuCourrielInvitation: React.FC<PropsModaleApercuCourriel> = ({
  invitation,
  sur_fermeture,
  sur_invitation_mise_a_jour,
}) => {
  utiliserTraduction();
  const {
    etablissement_actif,
    etablissements,
    configuration_plateforme,
    langue_active,
    renvoyer_invitation,
    revoquer_invitation,
    ouvrir_activation_invitation,
    ajouter_toast,
  } = utiliserErp();

  const [lien_copie, definir_lien_copie] = useState(false);

  if (!invitation) return null;

  const etablissement_cible =
    etablissements.find((e) => e.id === invitation.id_etablissement) ?? etablissement_actif;
  const theme_etab = obtenir_theme_etablissement(etablissement_cible.type);
  const statut_effectif = calculer_statut_effectif_invitation(invitation);
  const a_jeton_local = Boolean(invitation.jeton && invitation.jeton.trim());
  const lien_unique = a_jeton_local ? construire_lien_invitation(invitation.jeton) : '';
  const role_libelle = obtenir_role_localise(invitation.id_role, langue_active).libelle;

  const contenu_localise = construire_contenu_courriel_invitation({
    nom_complet: invitation.nom_complet,
    nom_etablissement: etablissement_cible.nom,
    nom_plateforme: configuration_plateforme.nom_plateforme,
    nom_inviteur: invitation.invite_par_nom,
    role_libelle,
    fonction_locale: invitation.fonction_locale,
    jeton: invitation.jeton,
    expire_le: invitation.expire_le,
    langue: langue_active ?? obtenir_langue_globale(),
  });

  const gerer_copie = async () => {
    if (!lien_unique) return;
    try {
      await navigator.clipboard.writeText(lien_unique);
      definir_lien_copie(true);
      setTimeout(() => definir_lien_copie(false), 2000);
      ajouter_toast({
        titre: t_ui("Lien d’invitation copié"),
        description: invitation.courriel,
        variante: 'info',
      });
    } catch {
      ajouter_toast({
        titre: t_ui("Copie impossible dans ce navigateur"),
        variante: 'warning',
      });
    }
  };

  return (
    <Modale
      ouverte={Boolean(invitation)}
      sur_fermeture={sur_fermeture}
      titre={t_ui("Aperçu local du courriel d’invitation")}
      sous_titre={`${invitation.nom_complet} · ${invitation.courriel}`}
      classe_largeur_max="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Destinataire :")}{' '}
              </span>
              <span className="font-mono">{invitation.courriel}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Établissement :")}{' '}
              </span>
              <span>{etablissement_cible.nom}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Rôle & fonction :")}{' '}
              </span>
              <span>
                {role_libelle} · {invitation.fonction_locale}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {t_ui("Expiration (48h) :")}{' '}
              </span>
              <span className="tabular-nums">
                {formater_date_heure_invitation(invitation.expire_le, langue_active)}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {t_ui("Objet :")}{' '}
            </span>
            <span>{contenu_localise.sujet}</span>
          </div>
        </div>

        {/* Corps du courriel rendu en JSX sûr (sans injection HTML) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 font-display font-semibold text-slate-800 dark:text-slate-200">
              <Mail className="w-4 h-4 text-indigo-500" />
              <span>{t_ui("Message transmis à l’invité")}</span>
            </div>
            <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
              {statut_effectif === 'EN_ATTENTE'
                ? formater_delai_restant_invitation(invitation.expire_le, langue_active)
                : statut_effectif === 'ACCEPTEE'
                  ? t_ui("Activée")
                  : statut_effectif === 'REVOQUEE'
                    ? t_ui("Révoquée")
                    : t_ui("Expirée")}
            </span>
          </div>

          <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {contenu_localise.corps_texte}
          </pre>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t_ui("Lien unique d’activation")}
            </label>
            {a_jeton_local ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={lien_unique}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px] text-slate-700 dark:text-slate-200"
                />
                <Bouton
                  type="button"
                  variante="secondaire"
                  taille="sm"
                  onClick={gerer_copie}
                >
                  {lien_copie ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{lien_copie ? t_ui("Copié") : t_ui("Copier le lien")}</span>
                </Bouton>
              </div>
            ) : (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                {t_ui("Par sécurité serveur, le jeton d’activation n’est plus réaffiché après rechargement. Utilisez « Renvoyer (+48h) » pour régénérer un lien accessible.")}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {statut_effectif !== 'ACCEPTEE' && (
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={async () => {
                  const maj = await renvoyer_invitation(invitation.id);
                  if (maj && sur_invitation_mise_a_jour) {
                    sur_invitation_mise_a_jour(maj);
                  }
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t_ui("Renvoyer (+48h)")}</span>
              </Bouton>
            )}
            {(statut_effectif === 'EN_ATTENTE' || statut_effectif === 'EXPIREE') && (
              <Bouton
                type="button"
                variante="danger"
                taille="sm"
                onClick={async () => {
                  const ok = await revoquer_invitation(invitation.id);
                  if (ok) sur_fermeture();
                }}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{t_ui("Révoquer")}</span>
              </Bouton>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Bouton
              type="button"
              variante="fantome"
              taille="sm"
              onClick={sur_fermeture}
            >
              {t_ui("Fermer")}
            </Bouton>
            {a_jeton_local && (
              <Bouton
                type="button"
                variante="principal"
                taille="sm"
                classe_accent={theme_etab.bouton_principal}
                onClick={() => {
                  const jeton = invitation.jeton;
                  sur_fermeture();
                  ouvrir_activation_invitation(jeton);
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t_ui("Ouvrir l’écran d’activation")}</span>
              </Bouton>
            )}
          </div>
        </div>
      </div>
    </Modale>
  );
};
