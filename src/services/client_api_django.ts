import {
  AbonnementService,
  AnnonceGlobalePlateforme,
  Apprenant,
  ArticleActualite,
  ArticleInventaire,
  AttributionBadge,
  AutoriteTutelleConfig,
  BulletinPaie,
  CodePromoSaas,
  CompteUtilisateur,
  ConfigurationEtablissement,
  ConfigurationPlateforme,
  ConsentementRgpd,
  CreneauEmploiDuTemps,
  DemandeConge,
  DemandeRgpd,
  DonPlateforme,
  DepenseEnregistree,
  DevoirLms,
  DocumentOfficielEmis,
  ElementPedagogique,
  EmpruntBibliotheque,
  EntreeCahierTextes,
  EntreeJournalAudit,
  EvenementCalendrierAcademique,
  FactureSaas,
  FicheAncienEtudiant,
  FilDiscussionDirecte,
  IdentifiantPermission,
  IncidentDiscipline,
  InscriptionApprenant,
  InvitationUtilisateur,
  JournalAuditPlateforme,
  LivreBibliotheque,
  LotImportation,
  StatutPasserellesDons,
  SoumissionDonPlateforme,
  MessageCommunication,
  MetriquesPlateforme,
  ModeleConfigurationType,
  NoteEvaluation,
  NotificationSysteme,
  OrganisationReseau,
  PaiementEnregistre,
  PaiementSaas,
  PartenaireStage,
  PersonnelEnseignant,
  PresenceEnregistree,
  PretMateriel,
  RemiseDevoirLms,
  RessourcePedagogiqueLms,
  ResultatVerificationDocumentPublic,
  RolePlateforme,
  SantePlateforme,
  SauvegardeTenantLog,
  SessionActiveUtilisateur,
  SessionSupportExceptionnel,
  SoutenanceMemoire,
  StatsFunnelCreation,
  TentativeConnexion,
  TicketSupportPlateforme,
  TypeEtablissementConfig,
  UniteAcademique,
  UtilisateurPlateforme,
  VisiteInfirmerie,
} from '../modeles/erp';

const URL_BASE_API_CONFIGUREE = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const URL_BASE_API_RAW =
  URL_BASE_API_CONFIGUREE ||
  (import.meta.env.PROD && import.meta.env.VITE_MODE_DEMO !== 'true' ? '/api' : '');
const URL_BASE_API = URL_BASE_API_RAW.replace(/\/+$/, '');

export function est_mode_backend_actif(): boolean {
  return URL_BASE_API.length > 0;
}

export function obtenir_url_base_api(): string {
  return URL_BASE_API;
}

export function obtenir_url_demarrage_google_api(): string {
  return construire_url_api('/api/auth/google/login/');
}

export function obtenir_url_admin_django(langue?: string): string {
  const suffixe_lang = langue ? `?lang=${encodeURIComponent(langue)}` : '';
  const base = URL_BASE_API.replace(/\/api(?:\/v\d+)?$/i, '');
  if (base) return `${base}/admin/${suffixe_lang}`;

  const cible_proxy = (import.meta.env.VITE_API_PROXY as string | undefined)?.trim().replace(/\/+$/, '');
  if (cible_proxy) return `${cible_proxy}/admin/${suffixe_lang}`;

  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const origine_backend = new URL(window.location.origin);
    origine_backend.port = '8000';
    return `${origine_backend.origin}/admin/${suffixe_lang}`;
  }

  return `/admin/${suffixe_lang}`;
}

// Jeton JWT conservé uniquement en mémoire JavaScript (jamais dans localStorage)
let jeton_acces_memoire: string | null = null;
let promesse_rafraichissement: Promise<boolean> | null = null;

export function definir_jeton_acces_memoire(jeton: string | null): void {
  jeton_acces_memoire = jeton && jeton.trim() ? jeton.trim() : null;
}

export function obtenir_jeton_acces_memoire(): string | null {
  return jeton_acces_memoire;
}

export function generer_cle_idempotence(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

function lire_cookie(nom: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const prefixe = `${nom}=`;
  const morceaux = document.cookie.split(';');
  for (const m of morceaux) {
    const propre = m.trim();
    if (propre.startsWith(prefixe)) {
      return decodeURIComponent(propre.slice(prefixe.length));
    }
  }
  return null;
}

function construire_url_api(chemin: string): string {
  if (/^https?:\/\//i.test(chemin)) return chemin;
  const chemin_propre = chemin.startsWith('/') ? chemin : `/${chemin}`;
  if (URL_BASE_API.endsWith('/api') && chemin_propre.startsWith('/api/')) {
    return `${URL_BASE_API}${chemin_propre.slice(4)}`;
  }
  if (!URL_BASE_API.endsWith('/api') && !chemin_propre.startsWith('/api/')) {
    return `${URL_BASE_API}/api${chemin_propre}`;
  }
  return `${URL_BASE_API}${chemin_propre}`;
}

export class ErreurApiDjango extends Error {
  statut: number;
  donnees: unknown;

  constructor(message: string, statut: number, donnees?: unknown) {
    super(message);
    this.name = 'ErreurApiDjango';
    this.statut = statut;
    this.donnees = donnees;
  }
}

export function extraire_message_erreur_drf(donnees: unknown, statut: number): string {
  if (!donnees) return `Erreur serveur (${statut}).`;
  if (typeof donnees === 'string') {
    const texte = donnees.trim();
    if (/^(?:<!doctype html|<html)\b/i.test(texte)) {
      return `Erreur serveur (${statut}).`;
    }
    return texte;
  }
  if (typeof donnees === 'object') {
    const obj = donnees as Record<string, unknown>;
    if (typeof obj.detail === 'string' && obj.detail.trim()) return obj.detail;
    for (const valeur of Object.values(obj)) {
      if (typeof valeur === 'string' && valeur.trim()) return valeur;
      if (Array.isArray(valeur) && typeof valeur[0] === 'string' && valeur[0].trim()) {
        return valeur[0];
      }
    }
  }
  return `Erreur serveur (${statut}).`;
}

const DELAI_REQUETE_MS = 20000;

async function fetch_avec_delai(
  url: string,
  init: RequestInit,
  delai_ms = DELAI_REQUETE_MS
): Promise<Response> {
  const controleur = new AbortController();
  const minuteur =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controleur.abort(), delai_ms)
      : setTimeout(() => controleur.abort(), delai_ms);
  try {
    return await fetch(url, {
      ...init,
      signal: controleur.signal,
    });
  } catch (erreur) {
    if (erreur instanceof DOMException && erreur.name === 'AbortError') {
      throw new ErreurApiDjango(
        'Délai d’attente dépassé lors de la connexion au serveur.',
        0
      );
    }
    const hors_ligne = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new ErreurApiDjango(
      hors_ligne
        ? 'Action impossible hors ligne. Rétablissez la connexion internet puis réessayez.'
        : 'Impossible de joindre le serveur. Vérifiez votre connexion internet.',
      0
    );
  } finally {
    clearTimeout(minuteur);
  }
}

export async function garantir_csrf_api(): Promise<void> {
  if (!est_mode_backend_actif()) return;
  try {
    await fetch_avec_delai(
      construire_url_api('/api/csrf/'),
      {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      },
      10000
    );
  } catch {
    // Non bloquant si l'utilisateur démarre hors-ligne
  }
}

async function rafraichir_jeton_api(): Promise<boolean> {
  if (!est_mode_backend_actif()) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (promesse_rafraichissement) return promesse_rafraichissement;

  promesse_rafraichissement = (async () => {
    try {
      const csrf = lire_cookie('csrftoken');
      const reponse = await fetch_avec_delai(construire_url_api('/api/auth/refresh/'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'X-CSRFToken': csrf } : {}),
        },
        body: JSON.stringify({}),
      });
      if (!reponse.ok) {
        definir_jeton_acces_memoire(null);
        return false;
      }
      const donnees = (await reponse.json().catch(() => null)) as { access?: string } | null;
      if (donnees?.access) {
        definir_jeton_acces_memoire(donnees.access);
      }
      return true;
    } catch {
      definir_jeton_acces_memoire(null);
      return false;
    } finally {
      promesse_rafraichissement = null;
    }
  })();

  return promesse_rafraichissement;
}

export interface OptionsRequeteApi {
  methode?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  corps?: unknown;
  id_etablissement?: string;
  sans_reessai_auth?: boolean;
  keepalive?: boolean;
  delai_ms?: number;
  idempotency_key?: string;
}

export async function requete_api<T>(
  chemin: string,
  options: OptionsRequeteApi = {}
): Promise<T> {
  if (!est_mode_backend_actif()) {
    throw new ErreurApiDjango('Backend API non configuré.', 0);
  }

  const methode = options.methode ?? 'GET';
  if (
    methode !== 'GET' &&
    !options.keepalive &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  ) {
    throw new ErreurApiDjango(
      'Action impossible hors ligne. Rétablissez la connexion internet puis réessayez.',
      0
    );
  }

  const entetes: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (options.corps !== undefined) {
    entetes['Content-Type'] = 'application/json';
  }
  if (jeton_acces_memoire) {
    entetes.Authorization = `Bearer ${jeton_acces_memoire}`;
  }
  if (options.id_etablissement) {
    entetes['X-Etablissement-Id'] = options.id_etablissement;
  }
  if (options.idempotency_key) {
    entetes['Idempotency-Key'] = options.idempotency_key;
  }
  if (methode !== 'GET') {
    const csrf = lire_cookie('csrftoken');
    if (csrf) entetes['X-CSRFToken'] = csrf;
  }

  const executer = () =>
    fetch_avec_delai(
      construire_url_api(chemin),
      {
        method: methode,
        credentials: 'include',
        keepalive: options.keepalive,
        headers: entetes,
        body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
      },
      options.delai_ms ?? DELAI_REQUETE_MS
    );

  let reponse = await executer();

  if (reponse.status === 401 && !options.sans_reessai_auth && !chemin.includes('/auth/token')) {
    const rafraichi = await rafraichir_jeton_api();
    if (rafraichi) {
      if (jeton_acces_memoire) entetes.Authorization = `Bearer ${jeton_acces_memoire}`;
      reponse = await executer();
    }
  }

  if (reponse.status === 204) {
    return undefined as T;
  }

  const texte = await reponse.text();
  let donnees: unknown = null;
  if (texte) {
    try {
      donnees = JSON.parse(texte);
    } catch {
      donnees = texte;
    }
  }

  if (!reponse.ok) {
    if (reponse.status === 401 && !chemin.includes('/auth/token') && !chemin.includes('/auth/me')) {
      throw new ErreurApiDjango(
        'Votre session a expiré. Veuillez vous reconnecter.',
        401,
        donnees
      );
    }
    throw new ErreurApiDjango(extraire_message_erreur_drf(donnees, reponse.status), reponse.status, donnees);
  }

  return donnees as T;
}

export async function lister_tout_api<T>(
  chemin: string,
  id_etablissement?: string
): Promise<T[]> {
  const resultats: T[] = [];
  let url_courante: string | null = chemin;
  let garde = 0;

  while (url_courante && garde < 25) {
    garde += 1;
    const page: T[] | { results?: T[]; next?: string | null } = await requete_api<
      T[] | { results?: T[]; next?: string | null }
    >(url_courante, { id_etablissement });

    if (Array.isArray(page)) {
      resultats.push(...page);
      break;
    }
    if (page && Array.isArray(page.results)) {
      resultats.push(...page.results);
      url_courante = page.next ?? null;
    } else {
      break;
    }
  }
  return resultats;
}

export interface ReponseSessionApi {
  utilisateur: CompteUtilisateur;
  etablissements: ConfigurationEtablissement[];
  besoin_etablissement: boolean;
  access?: string;
}

export interface ReponseDefi2faApi {
  necessite_2fa: true;
  jeton_2fa_temporaire: string;
  utilisateur_masque: string;
}

export type ReponseConnexionApi = ReponseSessionApi | ReponseDefi2faApi;

export function est_defi_2fa_reponse(res: ReponseConnexionApi): res is ReponseDefi2faApi {
  return Boolean((res as ReponseDefi2faApi).necessite_2fa);
}

export function extraire_nom_utilisateur_depuis_courriel(source?: string): string {
  const brut = (source ?? '').trim();
  const partie_locale = brut.includes('@') ? brut.split('@')[0] : brut;
  const nettoye = partie_locale
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');
  if (nettoye.length >= 3) return nettoye.slice(0, 56);
  return nettoye ? `${nettoye}utilisateur` : 'utilisateur';
}

export function normaliser_utilisateur_api(brut: CompteUtilisateur): CompteUtilisateur {
  const nom_utilisateur_brut = (brut.nom_utilisateur ?? '').trim().toLowerCase();
  const nom_utilisateur =
    nom_utilisateur_brut && !nom_utilisateur_brut.includes('@')
      ? nom_utilisateur_brut
      : extraire_nom_utilisateur_depuis_courriel(nom_utilisateur_brut || brut.courriel);
  return {
    ...brut,
    nom_utilisateur,
    mot_de_passe_demo: '',
    affiliations: Array.isArray(brut.affiliations) ? brut.affiliations : [],
    ids_apprenants_lies: Array.isArray(brut.ids_apprenants_lies) ? brut.ids_apprenants_lies : [],
  };
}

export async function connexion_api(
  courriel: string,
  mot_de_passe: string
): Promise<ReponseConnexionApi> {
  const res = await requete_api<ReponseConnexionApi>('/api/auth/token/', {
    methode: 'POST',
    corps: { courriel, mot_de_passe },
    sans_reessai_auth: true,
  });
  if (est_defi_2fa_reponse(res)) return res;
  if (res.access) definir_jeton_acces_memoire(res.access);
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function connexion_google_api(
  id_token: string,
  flow: 'login' | 'register' | 'invite' = 'login',
  invitation_code = ''
): Promise<ReponseConnexionApi> {
  const res = await requete_api<ReponseConnexionApi>('/api/auth/google/', {
    methode: 'POST',
    corps: {
      id_token,
      flow,
      invitation_code: flow === 'invite' ? invitation_code : undefined,
    },
    sans_reessai_auth: true,
  });
  if (est_defi_2fa_reponse(res)) return res;
  if (res.access) definir_jeton_acces_memoire(res.access);
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function verifier_connexion_2fa_api(
  jeton_2fa_temporaire: string,
  code: string
): Promise<ReponseSessionApi> {
  const res = await requete_api<ReponseSessionApi>('/api/auth/2fa/verifier-connexion/', {
    methode: 'POST',
    corps: { jeton_2fa_temporaire, code },
    sans_reessai_auth: true,
  });
  if (res.access) definir_jeton_acces_memoire(res.access);
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function configurer_2fa_api(renouveler = false): Promise<{
  secret: string;
  otpauth_uri: string;
  double_facteur_actif: boolean;
}> {
  return requete_api('/api/auth/2fa/configurer/', {
    methode: 'POST',
    corps: { renouveler },
  });
}

export async function activer_2fa_api(code: string): Promise<{
  ok: boolean;
  codes_secours: string[];
  utilisateur: CompteUtilisateur;
}> {
  const res = await requete_api<{
    ok: boolean;
    codes_secours: string[];
    utilisateur: CompteUtilisateur;
  }>('/api/auth/2fa/activer/', {
    methode: 'POST',
    corps: { code },
  });
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function desactiver_2fa_api(payload: {
  mot_de_passe?: string;
  code?: string;
}): Promise<{ ok: boolean; utilisateur: CompteUtilisateur }> {
  const res = await requete_api<{ ok: boolean; utilisateur: CompteUtilisateur }>(
    '/api/auth/2fa/desactiver/',
    {
      methode: 'POST',
      corps: payload,
    }
  );
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function regenerer_codes_secours_2fa_api(payload: {
  mot_de_passe?: string;
  code?: string;
}): Promise<{ ok: boolean; codes_secours: string[] }> {
  return requete_api('/api/auth/2fa/codes-secours/', {
    methode: 'POST',
    corps: payload,
  });
}

export async function lister_mes_sessions_api(): Promise<SessionActiveUtilisateur[]> {
  return requete_api('/api/auth/sessions/');
}

export async function revoquer_ma_session_api(id_session: string): Promise<{ ok: boolean }> {
  return requete_api(`/api/auth/sessions/${encodeURIComponent(id_session)}/revoquer/`, {
    methode: 'POST',
    corps: {},
  });
}

export async function obtenir_client_id_google_api(): Promise<string> {
  const res = await obtenir_configuration_google_api();
  return res.client_id;
}

export async function obtenir_configuration_google_api(): Promise<{
  client_id: string;
  oauth_configured: boolean;
  gis_available: boolean;
}> {
  const res = await requete_api<{
    client_id?: unknown;
    oauth_configured?: unknown;
    gis_available?: unknown;
  }>('/api/auth/google/config/', {
    sans_reessai_auth: true,
  });
  if (typeof res.client_id !== 'string' || !res.client_id.trim()) {
    throw new ErreurApiDjango('Configuration du client Google invalide.', 500, res);
  }
  return {
    client_id: res.client_id.trim(),
    oauth_configured: res.oauth_configured === true,
    gis_available: res.gis_available !== false,
  };
}

export async function charger_profil_api(): Promise<ReponseSessionApi> {
  const res = await requete_api<ReponseSessionApi>('/api/auth/me/');
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function synchroniser_session_admin_api(langue: string): Promise<void> {
  await requete_api<void>('/api/auth/admin-session/', {
    methode: 'POST',
    corps: { langue },
    sans_reessai_auth: true,
  });
}

export async function deconnexion_api(): Promise<void> {
  try {
    await requete_api('/api/auth/logout/', {
      methode: 'POST',
      corps: {},
      sans_reessai_auth: true,
      keepalive: true,
    });
  } catch {
    // Nettoyage local assuré même si le serveur est injoignable
  } finally {
    definir_jeton_acces_memoire(null);
  }
}

export async function changer_mot_de_passe_api(
  nouveau_mot_de_passe: string,
  ancien_mot_de_passe?: string
): Promise<CompteUtilisateur> {
  const res = await requete_api<{ utilisateur: CompteUtilisateur }>('/api/auth/password/change/', {
    methode: 'POST',
    corps: {
      nouveau_mot_de_passe,
      ...(ancien_mot_de_passe ? { ancien_mot_de_passe } : {}),
    },
  });
  return normaliser_utilisateur_api(res.utilisateur);
}

export async function demander_reinitialisation_api(identifiant: string): Promise<{
  ok: boolean;
  cible_masquee?: string;
  otp_demo?: string;
}> {
  return requete_api<{ ok: boolean; cible_masquee?: string; otp_demo?: string }>(
    '/api/auth/password/reset/',
    {
      methode: 'POST',
      corps: { identifiant },
      sans_reessai_auth: true,
    }
  );
}

export async function confirmer_reinitialisation_api(
  identifiant: string,
  code_otp: string,
  nouveau_mot_de_passe: string
): Promise<{ ok: boolean }> {
  return requete_api<{ ok: boolean }>('/api/auth/password/reset/confirm/', {
    methode: 'POST',
    corps: { identifiant, code_otp, nouveau_mot_de_passe },
    sans_reessai_auth: true,
  });
}

export interface ReponseFichierTeleverseApi {
  id: string;
  id_etablissement: string;
  nom_fichier: string;
  type_mime: string;
  taille_octets: number;
  cree_le: string;
  url_telechargement: string;
}

export async function televerser_fichier_api(
  id_etablissement: string,
  fichier: File
): Promise<ReponseFichierTeleverseApi> {
  if (!est_mode_backend_actif()) {
    throw new ErreurApiDjango('Backend API non configuré.', 0);
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ErreurApiDjango(
      'Action impossible hors ligne. Rétablissez la connexion internet puis réessayez.',
      0
    );
  }
  const formulaire = new FormData();
  formulaire.append('fichier', fichier);

  const executer = () => {
    const entetes: Record<string, string> = {
      Accept: 'application/json',
      'X-Etablissement-Id': id_etablissement,
    };
    if (jeton_acces_memoire) entetes.Authorization = `Bearer ${jeton_acces_memoire}`;
    const csrf = lire_cookie('csrftoken');
    if (csrf) entetes['X-CSRFToken'] = csrf;

    return fetch_avec_delai(
      construire_url_api(`/api/etablissements/${encodeURIComponent(id_etablissement)}/fichiers/`),
      {
        method: 'POST',
        credentials: 'include',
        headers: entetes,
        body: formulaire,
      },
      60000
    );
  };

  let reponse = await executer();
  if (reponse.status === 401 && (await rafraichir_jeton_api())) {
    reponse = await executer();
  }

  const texte = await reponse.text();
  let donnees: unknown = null;
  if (texte) {
    try {
      donnees = JSON.parse(texte);
    } catch {
      donnees = texte;
    }
  }
  if (!reponse.ok) {
    throw new ErreurApiDjango(extraire_message_erreur_drf(donnees, reponse.status), reponse.status, donnees);
  }
  return donnees as ReponseFichierTeleverseApi;
}

export async function telecharger_blob_fichier_api(
  id_fichier: string,
  apercu = false
): Promise<{ blob: Blob; type_mime: string; nom_fichier: string } | null> {
  if (!est_mode_backend_actif()) return null;
  const suffixe = apercu ? '?apercu=1' : '';
  const url = construire_url_api(`/api/fichiers/${encodeURIComponent(id_fichier)}/${suffixe}`);

  const executer = () => {
    const entetes: Record<string, string> = {};
    if (jeton_acces_memoire) entetes.Authorization = `Bearer ${jeton_acces_memoire}`;
    return fetch_avec_delai(
      url,
      {
        method: 'GET',
        credentials: 'include',
        headers: entetes,
      },
      45000
    );
  };

  let reponse = await executer();
  if (reponse.status === 401 && (await rafraichir_jeton_api())) {
    reponse = await executer();
  }
  if (!reponse.ok) return null;

  const blob = await reponse.blob();
  const type_mime = reponse.headers.get('Content-Type') || blob.type || 'application/octet-stream';
  const disp = reponse.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
  const nom_fichier = match?.[1] ? decodeURIComponent(match[1].replace(/"/g, '')) : 'document';
  return { blob, type_mime, nom_fichier };
}


export interface ReponseVerificationInvitationApi {
  invitation: InvitationUtilisateur;
  etablissement: Pick<ConfigurationEtablissement, 'id' | 'nom' | 'nom_court' | 'type'>;
  utilisateur_existant: boolean;
}

export async function verifier_invitation_api(
  jeton: string
): Promise<ReponseVerificationInvitationApi> {
  return requete_api<ReponseVerificationInvitationApi>(
    `/api/auth/invitations/${encodeURIComponent(jeton.trim())}/`,
    { sans_reessai_auth: true }
  );
}

export async function activer_invitation_api(
  jeton: string,
  payload: { mot_de_passe?: string; mot_de_passe_actuel?: string }
): Promise<ReponseSessionApi> {
  const res = await requete_api<ReponseSessionApi>(
    `/api/auth/invitations/${encodeURIComponent(jeton.trim())}/activer/`,
    {
      methode: 'POST',
      corps: payload,
      sans_reessai_auth: true,
    }
  );
  if (res.access) definir_jeton_acces_memoire(res.access);
  return {
    ...res,
    utilisateur: normaliser_utilisateur_api(res.utilisateur),
  };
}

export async function verifier_document_public_api(
  empreinte: string
): Promise<ResultatVerificationDocumentPublic> {
  return requete_api<ResultatVerificationDocumentPublic>(
    `/api/documents/verifier/?empreinte=${encodeURIComponent(empreinte.trim())}`,
    {
      sans_reessai_auth: true,
    }
  );
}

export interface DonneesHydratationEtablissement {
  unites?: UniteAcademique[];
  elements?: ElementPedagogique[];
  enseignants?: PersonnelEnseignant[];
  apprenants?: Apprenant[];
  inscriptions?: InscriptionApprenant[];
  paiements?: PaiementEnregistre[];
  notes?: NoteEvaluation[];
  presences?: PresenceEnregistree[];
  emplois_du_temps?: CreneauEmploiDuTemps[];
  evenements_calendrier?: EvenementCalendrierAcademique[];
  documents?: DocumentOfficielEmis[];
  partenaires?: PartenaireStage[];
  soutenances?: SoutenanceMemoire[];
  badges_attribues?: AttributionBadge[];
  depenses?: DepenseEnregistree[];
  paie?: BulletinPaie[];
  communications?: MessageCommunication[];
  articles_actualites?: ArticleActualite[];
  fils_discussion?: FilDiscussionDirecte[];
  notifications?: NotificationSysteme[];
  cahiers_textes?: EntreeCahierTextes[];
  ressources_lms?: RessourcePedagogiqueLms[];
  devoirs_lms?: DevoirLms[];
  remises_devoirs_lms?: RemiseDevoirLms[];
  livres_bibliotheque?: LivreBibliotheque[];
  emprunts_bibliotheque?: EmpruntBibliotheque[];
  visites_infirmerie?: VisiteInfirmerie[];
  incidents_discipline?: IncidentDiscipline[];
  abonnements?: AbonnementService[];
  inventaire?: ArticleInventaire[];
  prets_materiels?: PretMateriel[];
  anciens?: FicheAncienEtudiant[];
  demandes_conge?: DemandeConge[];
  journaux_audit?: EntreeJournalAudit[];
  consentements_rgpd?: ConsentementRgpd[];
  demandes_rgpd?: DemandeRgpd[];
  journaux_importations?: LotImportation[];
  utilisateurs?: CompteUtilisateur[];
  invitations_utilisateurs?: InvitationUtilisateur[];
}

export async function hydrater_donnees_etablissement_api(
  id_etablissement: string,
  a_permission: (permission: IdentifiantPermission) => boolean
): Promise<DonneesHydratationEtablissement> {
  const base = `/api/etablissements/${encodeURIComponent(id_etablissement)}`;
  const taches: Array<{
    cle: keyof DonneesHydratationEtablissement;
    promesse: Promise<unknown[]>;
  }> = [];

  const charger = (
    cle: keyof DonneesHydratationEtablissement,
    permission: IdentifiantPermission,
    segment: string
  ) => {
    if (!a_permission(permission)) return;
    taches.push({
      cle,
      promesse: lister_tout_api(`${base}/${segment}/`, id_etablissement),
    });
  };

  charger('unites', 'pedagogie:voir', 'unites');
  charger('elements', 'pedagogie:voir', 'elements');
  charger('enseignants', 'rh:voir', 'enseignants');
  charger('apprenants', 'apprenants:voir', 'apprenants');
  charger('inscriptions', 'admissions:voir', 'inscriptions');
  charger('paiements', 'finances:voir', 'paiements');
  charger('notes', 'pedagogie:voir', 'notes');
  charger('presences', 'pedagogie:voir', 'presences');
  charger('emplois_du_temps', 'emplois_du_temps:voir', 'emplois-du-temps');
  charger('evenements_calendrier', 'pedagogie:voir', 'calendrier');
  charger('documents', 'documents:voir', 'documents');
  charger('partenaires', 'stages:voir', 'partenaires');
  charger('soutenances', 'stages:voir', 'soutenances');
  charger('badges_attribues', 'badges:voir', 'badges');
  charger('depenses', 'finances:voir', 'depenses');
  charger('paie', 'rh:voir', 'paies');
  charger('communications', 'communication:voir', 'communications');
  charger('articles_actualites', 'actualites:voir', 'actualites');
  charger('fils_discussion', 'messagerie:utiliser', 'messagerie');
  charger('notifications', 'tableau_de_bord:voir', 'notifications');
  charger('cahiers_textes', 'pedagogie:voir', 'cahiers-textes');
  charger('ressources_lms', 'campus_numerique:voir', 'lms-ressources');
  charger('devoirs_lms', 'campus_numerique:voir', 'lms-devoirs');
  charger('remises_devoirs_lms', 'campus_numerique:voir', 'lms-remises');
  charger('livres_bibliotheque', 'bibliotheque_materiels:voir', 'livres');
  charger('emprunts_bibliotheque', 'bibliotheque_materiels:voir', 'emprunts');
  charger('visites_infirmerie', 'services:voir', 'infirmerie');
  charger('incidents_discipline', 'services:voir', 'discipline');
  charger('abonnements', 'services:voir', 'abonnements-services');
  charger('inventaire', 'bibliotheque_materiels:voir', 'inventaire');
  charger('prets_materiels', 'bibliotheque_materiels:voir', 'prets-materiels');
  charger('anciens', 'services:voir', 'anciens');
  charger('demandes_conge', 'rh:voir', 'conges');
  charger('journaux_audit', 'audit:voir', 'audit');
  charger('consentements_rgpd', 'rgpd:gerer', 'rgpd-consentements');
  charger('demandes_rgpd', 'rgpd:gerer', 'rgpd-demandes');
  charger('journaux_importations', 'importations:gerer', 'importations');
  charger('utilisateurs', 'comptes:gerer', 'utilisateurs');
  charger('invitations_utilisateurs', 'comptes:gerer', 'invitations');

  const resultats = await Promise.allSettled(taches.map((t) => t.promesse));
  const sortie: DonneesHydratationEtablissement = {};

  resultats.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      const cle = taches[idx].cle;
      if (cle === 'utilisateurs') {
        sortie.utilisateurs = (res.value as CompteUtilisateur[]).map(normaliser_utilisateur_api);
      } else if (cle === 'invitations_utilisateurs') {
        sortie.invitations_utilisateurs = (res.value as InvitationUtilisateur[]).map((inv) => ({
          ...inv,
          jeton: inv.jeton ?? '',
          invite_par_id: inv.invite_par_id ?? '',
          sujet_courriel: inv.sujet_courriel ?? '',
          apercu_texte_courriel: inv.apercu_texte_courriel ?? '',
        }));
      } else {
        (sortie as Record<string, unknown>)[cle] = res.value;
      }
    }
  });

  if (Array.isArray(sortie.devoirs_lms)) {
    const remises = sortie.remises_devoirs_lms ?? [];
    const apprenants = sortie.apprenants ?? [];
    sortie.devoirs_lms = sortie.devoirs_lms.map((d) => {
      const rendus_devoir = remises.filter(
        (r) => r.id_devoir === d.id && r.statut !== 'ASSIGNE'
      ).length;
      const attendus_unite = apprenants.filter((a) => a.id_unite === d.id_unite).length;
      return {
        ...d,
        publie_le: d.publie_le ?? d.date_limite,
        cree_par: d.cree_par ?? '',
        nombre_rendus: typeof d.nombre_rendus === 'number' ? d.nombre_rendus : rendus_devoir,
        total_attendu:
          typeof d.total_attendu === 'number' && d.total_attendu > 0
            ? d.total_attendu
            : attendus_unite > 0
              ? attendus_unite
              : 15,
        pieces_jointes: Array.isArray(d.pieces_jointes) ? d.pieces_jointes : [],
        criteres_grille: Array.isArray(d.criteres_grille) ? d.criteres_grille : [],
        commentaires_classe: Array.isArray(d.commentaires_classe) ? d.commentaires_classe : [],
      };
    });
  }

  return sortie;
}

// ---------- Gouvernance SaaS Plateforme, Facturation, Support & Catalogue ----------

export async function charger_catalogue_configuration_api(): Promise<{
  types_etablissements: TypeEtablissementConfig[];
  autorites_tutelle: AutoriteTutelleConfig[];
  modeles_configuration: ModeleConfigurationType[];
  annonces_actives: AnnonceGlobalePlateforme[];
}> {
  return requete_api('/api/plateforme/catalogue-configuration/', { sans_reessai_auth: true });
}

export async function valider_code_promo_api(
  code: string,
  offre_saas: string
): Promise<{
  valide: boolean;
  code: string;
  montant_usd_brut: number;
  reduction_usd: number;
  montant_usd_net: number;
}> {
  return requete_api('/api/plateforme/valider-code-promo/', {
    methode: 'POST',
    corps: { code, offre_saas },
  });
}

export async function suivre_evenement_funnel_api(payload: {
  id_session_navigateur: string;
  etape: number;
  action: 'ENTREE' | 'VALIDATION' | 'ABANDON' | 'TERMINEE';
  type_etablissement?: string;
  code_pays?: string;
  offre_saas?: string;
}): Promise<void> {
  if (!est_mode_backend_actif()) return;
  try {
    await requete_api('/api/plateforme/funnel-evenement/', {
      methode: 'POST',
      corps: payload,
      sans_reessai_auth: true,
      keepalive: true,
      delai_ms: 5000,
    });
  } catch {
    // Télémétrie non bloquante
  }
}

export async function charger_etablissements_plateforme_api(
  inclure_supprimes = false
): Promise<ConfigurationEtablissement[]> {
  const q = inclure_supprimes ? '?inclure_supprimes=1' : '';
  return lister_tout_api<ConfigurationEtablissement>(`/api/plateforme/etablissements/${q}`);
}

export async function basculer_statut_etablissement_plateforme_api(
  id: string,
  motif: string
): Promise<ConfigurationEtablissement> {
  return requete_api(`/api/plateforme/etablissements/${encodeURIComponent(id)}/basculer_statut/`, {
    methode: 'POST',
    corps: { motif },
  });
}

export async function modifier_etablissement_plateforme_api(
  id: string,
  payload: Record<string, unknown>
): Promise<ConfigurationEtablissement> {
  return requete_api(`/api/plateforme/etablissements/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function supprimer_etablissement_plateforme_api(
  id: string,
  motif: string,
  confirmation_nom: string
): Promise<ConfigurationEtablissement> {
  return requete_api(`/api/plateforme/etablissements/${encodeURIComponent(id)}/`, {
    methode: 'DELETE',
    corps: { motif, confirmation_nom },
  });
}

export async function restaurer_etablissement_plateforme_api(
  id: string,
  motif: string
): Promise<ConfigurationEtablissement> {
  return requete_api(`/api/plateforme/etablissements/${encodeURIComponent(id)}/restaurer/`, {
    methode: 'POST',
    corps: { motif },
  });
}

export async function relancer_essai_etablissement_api(
  id: string
): Promise<{ ok: boolean; destinataire: string }> {
  return requete_api(`/api/plateforme/etablissements/${encodeURIComponent(id)}/relancer-essai/`, {
    methode: 'POST',
    corps: {},
  });
}

export async function actions_lot_etablissements_api(
  ids: string[],
  action: 'SUSPENDRE' | 'ACTIVER',
  motif: string
): Promise<{ ok: boolean; modifies: number }> {
  return requete_api('/api/plateforme/etablissements/actions-lot/', {
    methode: 'POST',
    corps: { ids, action, motif },
  });
}

async function telecharger_export_csv_authentifie(chemin: string, nom_defaut: string): Promise<void> {
  if (!est_mode_backend_actif()) return;
  const url = construire_url_api(chemin);
  const entetes: Record<string, string> = {};
  if (jeton_acces_memoire) entetes.Authorization = `Bearer ${jeton_acces_memoire}`;
  const res = await fetch_avec_delai(url, { method: 'GET', credentials: 'include', headers: entetes });
  if (!res.ok) throw new ErreurApiDjango('Export CSV impossible.', res.status);
  const blob = await res.blob();
  const a = document.createElement('a');
  const href = URL.createObjectURL(blob);
  a.href = href;
  a.download = nom_defaut;
  a.click();
  URL.revokeObjectURL(href);
}

export async function telecharger_export_reseau_csv_api(): Promise<void> {
  await telecharger_export_csv_authentifie(
    '/api/plateforme/etablissements/export-reseau-csv/',
    'reseau-etablissements-agregats.csv'
  );
}

export async function telecharger_export_audit_plateforme_csv_api(): Promise<void> {
  await telecharger_export_csv_authentifie(
    '/api/plateforme/audit/export-csv/',
    'journal-audit-plateforme.csv'
  );
}

export async function charger_metriques_plateforme_api(): Promise<MetriquesPlateforme> {
  return requete_api('/api/plateforme/metriques/');
}

export async function charger_sante_plateforme_api(): Promise<SantePlateforme> {
  return requete_api('/api/plateforme/sante/');
}

export async function charger_statut_passerelles_dons_api(): Promise<StatutPasserellesDons> {
  return requete_api('/api/plateforme/dons/statut/');
}

export async function enregistrer_don_plateforme_api(
  don: SoumissionDonPlateforme
): Promise<DonPlateforme> {
  return requete_api('/api/dons/', { methode: 'POST', corps: don });
}

export async function lister_mes_dons_plateforme_api(): Promise<DonPlateforme[]> {
  return lister_tout_api('/api/dons/mes-dons/');
}

export async function lister_dons_plateforme_api(): Promise<DonPlateforme[]> {
  return lister_tout_api('/api/plateforme/dons/historique/');
}

export async function charger_funnel_statistiques_api(): Promise<StatsFunnelCreation> {
  return requete_api('/api/plateforme/funnel/');
}

export async function lister_paiements_saas_api(): Promise<PaiementSaas[]> {
  return lister_tout_api('/api/plateforme/paiements-saas/');
}

export async function valider_paiement_saas_api(id: string, motif = ''): Promise<PaiementSaas> {
  return requete_api(`/api/plateforme/paiements-saas/${encodeURIComponent(id)}/valider/`, {
    methode: 'POST',
    corps: { motif },
  });
}

export async function refuser_paiement_saas_api(id: string, motif: string): Promise<PaiementSaas> {
  return requete_api(`/api/plateforme/paiements-saas/${encodeURIComponent(id)}/refuser/`, {
    methode: 'POST',
    corps: { motif },
  });
}

export async function rembourser_paiement_saas_api(id: string, motif: string): Promise<PaiementSaas> {
  return requete_api(`/api/plateforme/paiements-saas/${encodeURIComponent(id)}/rembourser/`, {
    methode: 'POST',
    corps: { motif },
  });
}

export interface ReponseSessionPaiementEnLigne {
  provider: 'stripe' | 'paypal';
  session_id?: string;
  order_id?: string;
  checkout_url: string;
  reference: string;
  montant_usd_net: number;
}

export function est_url_checkout_securisee(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function creer_session_paiement_en_ligne_api(
  id_etablissement: string,
  payload: {
    offre_saas: string;
    moyen_paiement_saas: 'CARTE_BANCAIRE' | 'PAYPAL';
    code_promo?: string;
    success_url?: string;
    cancel_url?: string;
  },
  idempotency_key = generer_cle_idempotence()
): Promise<ReponseSessionPaiementEnLigne> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/creer-session-paiement-en-ligne/`,
    {
      methode: 'POST',
      id_etablissement,
      idempotency_key,
      corps: payload,
    }
  );
}

export async function capturer_paiement_paypal_api(
  id_etablissement: string,
  order_id: string
): Promise<ConfigurationEtablissement> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/capturer-paypal/`,
    {
      methode: 'POST',
      id_etablissement,
      corps: { order_id },
    }
  );
}

export async function lister_factures_saas_api(): Promise<FactureSaas[]> {
  return lister_tout_api('/api/plateforme/factures-saas/');
}

export async function lister_codes_promo_api(): Promise<CodePromoSaas[]> {
  return lister_tout_api('/api/plateforme/codes-promo/');
}

export async function creer_code_promo_api(
  payload: Partial<CodePromoSaas> & { code: string }
): Promise<CodePromoSaas> {
  return requete_api('/api/plateforme/codes-promo/', { methode: 'POST', corps: payload });
}

export async function modifier_code_promo_api(
  id: string,
  payload: Partial<CodePromoSaas>
): Promise<CodePromoSaas> {
  return requete_api(`/api/plateforme/codes-promo/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function supprimer_code_promo_api(id: string): Promise<void> {
  return requete_api(`/api/plateforme/codes-promo/${encodeURIComponent(id)}/`, {
    methode: 'DELETE',
  });
}

export async function lister_organisations_reseau_api(): Promise<OrganisationReseau[]> {
  return lister_tout_api('/api/plateforme/organisations/');
}

export async function creer_organisation_reseau_api(
  payload: Partial<OrganisationReseau>
): Promise<OrganisationReseau> {
  return requete_api('/api/plateforme/organisations/', { methode: 'POST', corps: payload });
}

export async function modifier_organisation_reseau_api(
  id: string,
  payload: Partial<OrganisationReseau>
): Promise<OrganisationReseau> {
  return requete_api(`/api/plateforme/organisations/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function lister_types_etab_config_api(): Promise<TypeEtablissementConfig[]> {
  return lister_tout_api('/api/plateforme/types-etablissements/');
}

export async function creer_type_etab_config_api(
  payload: Partial<TypeEtablissementConfig>
): Promise<TypeEtablissementConfig> {
  return requete_api('/api/plateforme/types-etablissements/', { methode: 'POST', corps: payload });
}

export async function modifier_type_etab_config_api(
  id: string,
  payload: Partial<TypeEtablissementConfig>
): Promise<TypeEtablissementConfig> {
  return requete_api(`/api/plateforme/types-etablissements/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function lister_tutelles_config_api(): Promise<AutoriteTutelleConfig[]> {
  return lister_tout_api('/api/plateforme/autorites-tutelle/');
}

export async function creer_tutelle_config_api(
  payload: Partial<AutoriteTutelleConfig>
): Promise<AutoriteTutelleConfig> {
  return requete_api('/api/plateforme/autorites-tutelle/', { methode: 'POST', corps: payload });
}

export async function modifier_tutelle_config_api(
  id: string,
  payload: Partial<AutoriteTutelleConfig>
): Promise<AutoriteTutelleConfig> {
  return requete_api(`/api/plateforme/autorites-tutelle/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function lister_modeles_config_api(): Promise<ModeleConfigurationType[]> {
  return lister_tout_api('/api/plateforme/modeles-configuration/');
}

export async function creer_modele_config_api(
  payload: Partial<ModeleConfigurationType>
): Promise<ModeleConfigurationType> {
  return requete_api('/api/plateforme/modeles-configuration/', { methode: 'POST', corps: payload });
}

export async function modifier_modele_config_api(
  id: string,
  payload: Partial<ModeleConfigurationType>
): Promise<ModeleConfigurationType> {
  return requete_api(`/api/plateforme/modeles-configuration/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function lister_sessions_support_plateforme_api(): Promise<SessionSupportExceptionnel[]> {
  return lister_tout_api('/api/plateforme/sessions-support/');
}

export async function demander_session_support_api(
  id_etablissement: string,
  motif: string,
  duree_minutes = 60
): Promise<SessionSupportExceptionnel> {
  return requete_api('/api/plateforme/sessions-support/', {
    methode: 'POST',
    corps: { id_etablissement, motif, duree_minutes },
  });
}

export async function revoquer_session_support_plateforme_api(
  id_session: string
): Promise<SessionSupportExceptionnel> {
  return requete_api(
    `/api/plateforme/sessions-support/${encodeURIComponent(id_session)}/revoquer/`,
    { methode: 'POST', corps: {} }
  );
}

export async function lister_sessions_support_tenant_api(
  id_etablissement: string
): Promise<SessionSupportExceptionnel[]> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/sessions-support/`,
    { id_etablissement }
  );
}

export async function approuver_session_support_tenant_api(
  id_etablissement: string,
  session_id: string,
  duree_minutes?: number
): Promise<SessionSupportExceptionnel> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/support-exceptionnel/approuver/`,
    {
      methode: 'POST',
      id_etablissement,
      corps: { session_id, ...(duree_minutes ? { duree_minutes } : {}) },
    }
  );
}

export async function revoquer_session_support_tenant_api(
  id_etablissement: string,
  session_id: string
): Promise<SessionSupportExceptionnel> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/support-exceptionnel/revoquer/`,
    {
      methode: 'POST',
      id_etablissement,
      corps: { session_id },
    }
  );
}

export async function lister_tickets_support_plateforme_api(): Promise<TicketSupportPlateforme[]> {
  return lister_tout_api('/api/plateforme/tickets/');
}

export async function mettre_a_jour_ticket_plateforme_api(
  id: string,
  payload: Partial<TicketSupportPlateforme>
): Promise<TicketSupportPlateforme> {
  return requete_api(`/api/plateforme/tickets/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function lister_tickets_support_tenant_api(
  id_etablissement: string
): Promise<TicketSupportPlateforme[]> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/tickets-support/`,
    { id_etablissement }
  );
}

export async function creer_ticket_support_tenant_api(
  id_etablissement: string,
  payload: { sujet: string; categorie: string; priorite: string; message_initial: string }
): Promise<TicketSupportPlateforme> {
  return requete_api(
    `/api/etablissements/${encodeURIComponent(id_etablissement)}/tickets-support/`,
    {
      methode: 'POST',
      id_etablissement,
      corps: payload,
    }
  );
}

export async function lister_annonces_plateforme_api(): Promise<AnnonceGlobalePlateforme[]> {
  return lister_tout_api('/api/plateforme/annonces/');
}

export async function creer_annonce_plateforme_api(
  payload: Partial<AnnonceGlobalePlateforme>
): Promise<AnnonceGlobalePlateforme> {
  return requete_api('/api/plateforme/annonces/', { methode: 'POST', corps: payload });
}

export async function modifier_annonce_plateforme_api(
  id: string,
  payload: Partial<AnnonceGlobalePlateforme>
): Promise<AnnonceGlobalePlateforme> {
  return requete_api(`/api/plateforme/annonces/${encodeURIComponent(id)}/`, {
    methode: 'PATCH',
    corps: payload,
  });
}

export async function supprimer_annonce_plateforme_api(id: string): Promise<void> {
  return requete_api(`/api/plateforme/annonces/${encodeURIComponent(id)}/`, {
    methode: 'DELETE',
  });
}

export async function lister_audit_plateforme_api(): Promise<JournalAuditPlateforme[]> {
  return lister_tout_api('/api/plateforme/audit/');
}

export async function lister_sauvegardes_plateforme_api(): Promise<SauvegardeTenantLog[]> {
  return lister_tout_api('/api/plateforme/sauvegardes/');
}

export async function declencher_sauvegarde_plateforme_api(payload: {
  id_etablissement?: string;
  type_operation: SauvegardeTenantLog['type_operation'];
  note?: string;
}): Promise<SauvegardeTenantLog> {
  return requete_api('/api/plateforme/sauvegardes/', { methode: 'POST', corps: payload });
}

export async function lister_sessions_plateforme_api(): Promise<SessionActiveUtilisateur[]> {
  return requete_api('/api/plateforme/sessions/');
}

export async function revoquer_session_plateforme_api(
  id_session: string
): Promise<SessionActiveUtilisateur> {
  return requete_api(`/api/plateforme/sessions/${encodeURIComponent(id_session)}/revoquer/`, {
    methode: 'POST',
    corps: {},
  });
}

export async function lister_tentatives_connexion_plateforme_api(
  succes?: 'true' | 'false'
): Promise<TentativeConnexion[]> {
  const q = succes ? `?succes=${succes}` : '';
  return requete_api(`/api/plateforme/tentatives-connexion/${q}`);
}

export async function changer_role_plateforme_utilisateur_api(
  id_utilisateur: string,
  role_plateforme: RolePlateforme
): Promise<UtilisateurPlateforme> {
  return requete_api(
    `/api/plateforme/utilisateurs/${encodeURIComponent(id_utilisateur)}/role-plateforme/`,
    {
      methode: 'PATCH',
      corps: { role_plateforme },
    }
  );
}
