// Service de stockage persistant des fichiers téléversés (Backend Django multi-tenant + cache/repli IndexedDB)
// Permet aux enseignants et apprenants de déposer de vrais fichiers (PDF, DOCX, images, ZIP...)
// sans saturer le quota limité de localStorage.

import {
  est_mode_backend_actif,
  telecharger_blob_fichier_api,
  televerser_fichier_api,
} from './client_api_django';

export interface FichierLocalStocke {
  id: string;
  nom_fichier: string;
  type_mime: string;
  taille_octets: number;
  blob: Blob;
  enregistre_le: string;
}

const NOM_BASE_INDEXEDDB = 'klasik_erp_fichiers';
const VERSION_BASE = 1;
const NOM_MAGASIN = 'fichiers';
const TAILLE_MAX_OCTETS = 25 * 1024 * 1024; // 25 Mo par fichier
const PREFIXE_SERVEUR = 'srv:';

const memoire_repli = new Map<string, FichierLocalStocke>();

function ouvrir_base_fichiers(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const requete = indexedDB.open(NOM_BASE_INDEXEDDB, VERSION_BASE);
      requete.onupgradeneeded = () => {
        const db = requete.result;
        if (!db.objectStoreNames.contains(NOM_MAGASIN)) {
          db.createObjectStore(NOM_MAGASIN, { keyPath: 'id' });
        }
      };
      requete.onsuccess = () => resolve(requete.result);
      requete.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function sauvegarder_cache_local(enregistrement: FichierLocalStocke): Promise<void> {
  memoire_repli.set(enregistrement.id, enregistrement);
  const db = await ouvrir_base_fichiers();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(NOM_MAGASIN, 'readwrite');
      tx.objectStore(NOM_MAGASIN).put(enregistrement);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function formater_taille_fichier(octets?: number): string {
  if (!octets || octets <= 0) return '';
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

export async function enregistrer_fichier_local(
  fichier: File,
  id_etablissement?: string
): Promise<{
  ok: boolean;
  erreur?: string;
  id_fichier_local?: string;
  nom_fichier?: string;
  type_mime?: string;
  taille_octets?: number;
}> {
  if (fichier.size > TAILLE_MAX_OCTETS) {
    return {
      ok: false,
      erreur: `Le fichier « ${fichier.name} » dépasse la limite autorisée de 25 Mo.`,
    };
  }

  let id = `fic-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let nom_final = fichier.name;
  let mime_final = fichier.type || 'application/octet-stream';
  let taille_finale = fichier.size;

  if (est_mode_backend_actif() && id_etablissement) {
    try {
      const res = await televerser_fichier_api(id_etablissement, fichier);
      id = `${PREFIXE_SERVEUR}${res.id}`;
      nom_final = res.nom_fichier || fichier.name;
      mime_final = res.type_mime || mime_final;
      taille_finale = res.taille_octets || fichier.size;
    } catch (err) {
      return {
        ok: false,
        erreur:
          err instanceof Error
            ? err.message
            : 'Téléversement serveur refusé ou impossible.',
      };
    }
  }

  const enregistrement: FichierLocalStocke = {
    id,
    nom_fichier: nom_final,
    type_mime: mime_final,
    taille_octets: taille_finale,
    blob: fichier,
    enregistre_le: new Date().toISOString(),
  };

  await sauvegarder_cache_local(enregistrement);

  return {
    ok: true,
    id_fichier_local: id,
    nom_fichier: nom_final,
    type_mime: mime_final,
    taille_octets: taille_finale,
  };
}

export async function lire_fichier_local(
  id_fichier: string,
  apercu = false
): Promise<FichierLocalStocke | null> {
  const en_memoire = memoire_repli.get(id_fichier);
  if (en_memoire) return en_memoire;

  const db = await ouvrir_base_fichiers();
  if (db) {
    const trouve = await new Promise<FichierLocalStocke | null>((resolve) => {
      try {
        const tx = db.transaction(NOM_MAGASIN, 'readonly');
        const req = tx.objectStore(NOM_MAGASIN).get(id_fichier);
        req.onsuccess = () => {
          const resultat = req.result as FichierLocalStocke | undefined;
          if (resultat) memoire_repli.set(id_fichier, resultat);
          resolve(resultat ?? null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (trouve) return trouve;
  }

  if (id_fichier.startsWith(PREFIXE_SERVEUR) && est_mode_backend_actif()) {
    const uuid_distant = id_fichier.slice(PREFIXE_SERVEUR.length);
    const distant = await telecharger_blob_fichier_api(uuid_distant, apercu);
    if (distant) {
      const enregistrement: FichierLocalStocke = {
        id: id_fichier,
        nom_fichier: distant.nom_fichier,
        type_mime: distant.type_mime,
        taille_octets: distant.blob.size,
        blob: distant.blob,
        enregistre_le: new Date().toISOString(),
      };
      await sauvegarder_cache_local(enregistrement);
      return enregistrement;
    }
  }

  return null;
}

export async function telecharger_fichier_local(
  id_fichier: string,
  nom_repli?: string
): Promise<boolean> {
  const fichier = await lire_fichier_local(id_fichier, false);
  if (!fichier) return false;

  const url_objet = URL.createObjectURL(fichier.blob);
  const lien = document.createElement('a');
  lien.href = url_objet;
  lien.download = fichier.nom_fichier || nom_repli || 'document';
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  setTimeout(() => URL.revokeObjectURL(url_objet), 10000);
  return true;
}

export async function obtenir_url_apercu_fichier_local(
  id_fichier: string
): Promise<{ url: string; type_mime: string; nom_fichier: string } | null> {
  const fichier = await lire_fichier_local(id_fichier, true);
  if (!fichier) return null;
  const url = URL.createObjectURL(fichier.blob);
  return {
    url,
    type_mime: fichier.type_mime,
    nom_fichier: fichier.nom_fichier,
  };
}

