import {
  LangueSupportee,
  obtenir_langue_globale,
  obtenir_locale_langue,
  traduire_ui,
} from '../configuration/internationalisation';
import { InvitationUtilisateur, StatutInvitation } from '../modeles/erp';

export const DUREE_VALIDITE_INVITATION_HEURES = 48;
export const DUREE_VALIDITE_INVITATION_MS = DUREE_VALIDITE_INVITATION_HEURES * 60 * 60 * 1000;
export const PARAMETRE_URL_INVITATION = 'invitation';

/**
 * Génère un jeton cryptographique aléatoire URL-safe (24 octets -> 32 caractères base64url).
 */
export function generer_jeton_invitation_securise(): string {
  const octets = new Uint8Array(24);
  crypto.getRandomValues(octets);
  let binaire = '';
  for (let i = 0; i < octets.length; i += 1) {
    binaire += String.fromCharCode(octets[i]);
  }
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Construit le lien unique d'activation vers l'application active.
 */
export function construire_lien_invitation(jeton: string): string {
  const jeton_propre = (jeton || '').trim();
  if (!jeton_propre) return '';
  if (typeof window === 'undefined') {
    return `/?${PARAMETRE_URL_INVITATION}=${encodeURIComponent(jeton_propre)}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set(PARAMETRE_URL_INVITATION, jeton_propre);
  return url.toString();
}

/**
 * Extrait un jeton d'invitation depuis l'URL courante s'il respecte le format attendu.
 */
export function lire_jeton_invitation_url(): string | null {
  if (typeof window === 'undefined') return null;
  const brut = new URLSearchParams(window.location.search).get(PARAMETRE_URL_INVITATION);
  if (!brut) return null;
  const propre = brut.trim();
  if (!/^[A-Za-z0-9_-]{12,128}$/.test(propre)) return null;
  return propre;
}

export function calculer_statut_effectif_invitation(
  invitation: Pick<InvitationUtilisateur, 'statut' | 'expire_le'>,
  horodatage_ref: number = Date.now()
): StatutInvitation {
  if (invitation.statut === 'ACCEPTEE' || invitation.statut === 'REVOQUEE') {
    return invitation.statut;
  }
  const expiration_ms = new Date(invitation.expire_le).getTime();
  if (!Number.isFinite(expiration_ms) || expiration_ms <= horodatage_ref) {
    return 'EXPIREE';
  }
  return invitation.statut;
}

export function calculer_expiration_48h_iso(depart_ms: number = Date.now()): string {
  return new Date(depart_ms + DUREE_VALIDITE_INVITATION_MS).toISOString();
}

export function formater_date_heure_invitation(
  iso: string | undefined,
  langue: LangueSupportee = obtenir_langue_globale()
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(obtenir_locale_langue(langue), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formater_delai_restant_invitation(
  expire_le: string,
  langue: LangueSupportee = obtenir_langue_globale(),
  horodatage_ref: number = Date.now()
): string {
  const diff_ms = new Date(expire_le).getTime() - horodatage_ref;
  if (!Number.isFinite(diff_ms) || diff_ms <= 0) {
    return traduire_ui('Expirée', langue);
  }
  const total_minutes = Math.max(1, Math.floor(diff_ms / 60000));
  const heures = Math.floor(total_minutes / 60);
  const minutes = total_minutes % 60;
  if (heures >= 1) {
    return traduire_ui('{p0}h {p1}m restantes', langue, { p0: heures, p1: minutes });
  }
  return traduire_ui('{p0}m restantes', langue, { p0: minutes });
}

export interface ContenuCourrielInvitation {
  sujet: string;
  corps_texte: string;
  lien_activation: string;
}

export function construire_contenu_courriel_invitation(parametres: {
  nom_complet: string;
  nom_etablissement: string;
  nom_plateforme: string;
  nom_inviteur: string;
  role_libelle: string;
  fonction_locale: string;
  jeton: string;
  expire_le: string;
  langue?: LangueSupportee;
}): ContenuCourrielInvitation {
  const langue = parametres.langue ?? obtenir_langue_globale();
  const lien_activation = construire_lien_invitation(parametres.jeton);
  const date_expiration_lisible = formater_date_heure_invitation(parametres.expire_le, langue);

  const sujet = traduire_ui('Invitation à rejoindre {p0} ({p1})', langue, {
    p0: parametres.nom_etablissement,
    p1: parametres.nom_plateforme,
  });

  const lignes = [
    traduire_ui('Bonjour {p0},', langue, { p0: parametres.nom_complet }),
    '',
    traduire_ui(
      '{p0} vous invite à activer votre accès à l’établissement {p1} sur {p2}.',
      langue,
      {
        p0: parametres.nom_inviteur,
        p1: parametres.nom_etablissement,
        p2: parametres.nom_plateforme,
      }
    ),
    '',
    `${traduire_ui('Rôle attribué :', langue)} ${parametres.role_libelle}`,
    `${traduire_ui('Fonction :', langue)} ${parametres.fonction_locale}`,
    `${traduire_ui('Validité du lien :', langue)} ${traduire_ui('48 heures (jusqu’au {p0})', langue, { p0: date_expiration_lisible })}`,
    '',
    traduire_ui(
      'Ouvrez ce lien unique pour créer votre mot de passe personnel et accéder à l’établissement :',
      langue
    ),
    lien_activation,
    '',
    traduire_ui(
      'Si vous n’êtes pas à l’origine de cette demande ou si le lien a expiré, contactez l’administration de votre établissement.',
      langue
    ),
  ];

  return {
    sujet,
    corps_texte: lignes.join('\n'),
    lien_activation,
  };
}
