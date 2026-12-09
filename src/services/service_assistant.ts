import { LangueSupportee } from '../configuration/internationalisation';
import { CodeDevise, TypeEtablissement } from '../modeles/erp';
import {
  est_mode_backend_actif,
  extraire_message_erreur_drf,
  obtenir_jeton_acces_memoire,
  obtenir_url_base_api,
} from './client_api_django';

export type ModeAssistant = 'global' | 'etablissement';

export interface MessageAssistant {
  id: string;
  role: 'user' | 'model';
  texte: string;
  cree_le: string;
}

export interface ContexteAssistantGlobal {
  nom_plateforme: string;
  nombre_etablissements_reseau: number;
  devise_active: CodeDevise;
  tarifs_forfaits: {
    nom: string;
    libelle_prix: string;
    libelle_quota: string;
  }[];
}

export interface ContexteAssistantEtablissement {
  etablissement: {
    id: string;
    code: string;
    nom: string;
    nom_court: string;
    type: TypeEtablissement;
    nom_pays: string;
    devise_defaut: CodeDevise;
    annee_academique: string;
    libelle_periode_courante: string;
    offre_saas: string;
    statut: string;
  };
  utilisateur: {
    id: string;
    id_role: string;
    libelle_role: string;
  };
  terminologie: {
    apprenants_pluriel: string;
    unites_pluriel: string;
    elements_pluriel: string;
  };
  route_active: string;
  indicateurs_autorises: Record<string, number | string>;
}

function construire_url_assistant(): string {
  if (!est_mode_backend_actif()) {
    return '/api/assistant/discuter';
  }
  const base = obtenir_url_base_api();
  if (base.endsWith('/api')) {
    return `${base}/assistant/discuter/`;
  }
  return `${base}/api/assistant/discuter/`;
}

function lire_cookie_csrf(): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const prefixe = 'csrftoken=';
  for (const morceau of document.cookie.split(';')) {
    const propre = morceau.trim();
    if (propre.startsWith(prefixe)) {
      return decodeURIComponent(propre.slice(prefixe.length));
    }
  }
  return null;
}

export async function envoyer_message_assistant(parametres: {
  mode: ModeAssistant;
  langue: LangueSupportee;
  messages: Pick<MessageAssistant, 'role' | 'texte'>[];
  contexte: ContexteAssistantGlobal | ContexteAssistantEtablissement;
}): Promise<string> {
  const url = construire_url_assistant();
  const entetes: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (parametres.mode === 'etablissement') {
    const ctxEtab = parametres.contexte as ContexteAssistantEtablissement;
    entetes['X-Etablissement-Id'] = ctxEtab.etablissement.id;
    const jeton = obtenir_jeton_acces_memoire();
    if (jeton) {
      entetes.Authorization = `Bearer ${jeton}`;
    }
  }

  const csrf = lire_cookie_csrf();
  if (csrf && est_mode_backend_actif()) {
    entetes['X-CSRFToken'] = csrf;
  }

  const reponse = await fetch(url, {
    method: 'POST',
    credentials: est_mode_backend_actif() ? 'include' : 'same-origin',
    headers: entetes,
    body: JSON.stringify({
      mode: parametres.mode,
      langue: parametres.langue,
      messages: parametres.messages.map((m) => ({
        role: m.role,
        texte: m.texte,
      })),
      contexte: parametres.contexte,
    }),
  });

  const texte_brut = await reponse.text();
  let donnees: unknown = null;
  if (texte_brut) {
    try {
      donnees = JSON.parse(texte_brut);
    } catch {
      donnees = texte_brut;
    }
  }

  if (!reponse.ok) {
    throw new Error(extraire_message_erreur_drf(donnees, reponse.status));
  }

  const reponse_texte =
    donnees && typeof donnees === 'object' && typeof (donnees as { reponse?: unknown }).reponse === 'string'
      ? (donnees as { reponse: string }).reponse.trim()
      : '';

  if (!reponse_texte) {
    throw new Error('Réponse vide reçue depuis le serveur assistant.');
  }

  return reponse_texte;
}
