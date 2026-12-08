import type { LangueSupportee } from '../configuration/internationalisation';
import {
  obtenir_langue_globale,
  traduire_ui,
} from '../configuration/internationalisation';
import { obtenir_libelle_role_etablissement, ROLES } from '../configuration/roles_permissions';
import {
  CompteUtilisateur,
  ConfigurationEtablissement,
  IdentifiantRole,
  InvitationUtilisateur,
  TypeEtablissement,
} from '../modeles/erp';
import { calculer_statut_effectif_invitation } from '../services/service_invitations';
import { valider_courriel } from './validation_metier';

export interface LigneInvitationAnalysee {
  index: number;
  nom_complet: string;
  courriel: string;
  fonction_locale: string;
  id_role: IdentifiantRole;
  telephone: string;
  valide: boolean;
  avertissement?: string;
  erreur?: string;
}

const TAILLE_MAX_EXCEL_OCTETS = 5 * 1024 * 1024;
const NB_MAX_LIGNES_LOT = 250;

function nettoyer_texte_cellule(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return '';
  return String(valeur).replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

function nettoyer_texte_non_formule(valeur: string): string {
  const propre = valeur.trim();
  if (/^[=@]/.test(propre)) return propre.slice(1).trim();
  return propre;
}

export function normaliser_role_depuis_saisie(
  saisie: string | undefined,
  role_defaut: IdentifiantRole,
  type_etablissement: TypeEtablissement
): IdentifiantRole {
  const brut = (saisie || '').trim();
  if (!brut) return role_defaut;

  const maj = brut
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]+/g, '_');

  const roles_autorises = Object.values(ROLES).filter(
    (role) =>
      role.id !== 'SUPER_ADMIN' &&
      (role.types_applicables === 'TOUS' || role.types_applicables.includes(type_etablissement))
  );

  const exact = roles_autorises.find((r) => r.id === maj);
  if (exact) return exact.id;

  const min = brut
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const par_libelle = roles_autorises.find((r) => {
    const lib = obtenir_libelle_role_etablissement(r.id, type_etablissement)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const court = r.libelle_court
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return lib === min || court === min || lib.includes(min);
  });
  if (par_libelle) return par_libelle.id;

  return role_defaut;
}

function deriver_nom_depuis_courriel(courriel: string): string {
  const partie_locale = courriel.split('@')[0] || 'Utilisateur';
  const morceaux = partie_locale
    .split(/[._-]+/)
    .filter(Boolean)
    .map((m) => m.charAt(0).toUpperCase() + m.slice(1));
  return morceaux.join(' ') || 'Nouveau membre';
}

function valider_lignes_analysees(
  brutes: {
    index: number;
    nom_complet: string;
    courriel: string;
    fonction_locale: string;
    id_role: IdentifiantRole;
    telephone: string;
  }[],
  parametres: {
    id_etablissement: string;
    utilisateurs_existants: CompteUtilisateur[];
    invitations_existantes: InvitationUtilisateur[];
    langue?: LangueSupportee;
  }
): LigneInvitationAnalysee[] {
  const langue = parametres.langue ?? obtenir_langue_globale();
  const courriels_vus = new Set<string>();

  const courriels_membres_etab = new Set(
    parametres.utilisateurs_existants
      .filter((u) => u.affiliations.some((aff) => aff.id_etablissement === parametres.id_etablissement))
      .map((u) => u.courriel.trim().toLowerCase())
  );

  const courriels_invitations_en_attente = new Set(
    parametres.invitations_existantes
      .filter(
        (inv) =>
          inv.id_etablissement === parametres.id_etablissement &&
          calculer_statut_effectif_invitation(inv) === 'EN_ATTENTE'
      )
      .map((inv) => inv.courriel.trim().toLowerCase())
  );

  return brutes.map((ligne) => {
    const courriel_norm = ligne.courriel.trim().toLowerCase();
    const nom_final = nettoyer_texte_non_formule(
      ligne.nom_complet || (courriel_norm ? deriver_nom_depuis_courriel(courriel_norm) : '')
    );

    if (!courriel_norm || !valider_courriel(courriel_norm)) {
      return {
        ...ligne,
        nom_complet: nom_final,
        valide: false,
        erreur: traduire_ui('Courriel invalide ou manquant', langue),
      };
    }

    if (!nom_final) {
      return {
        ...ligne,
        nom_complet: nom_final,
        valide: false,
        erreur: traduire_ui('Nom complet requis', langue),
      };
    }

    if (courriels_vus.has(courriel_norm)) {
      return {
        ...ligne,
        nom_complet: nom_final,
        courriel: courriel_norm,
        valide: false,
        erreur: traduire_ui('Doublon dans ce lot', langue),
      };
    }
    courriels_vus.add(courriel_norm);

    if (courriels_membres_etab.has(courriel_norm)) {
      return {
        ...ligne,
        nom_complet: nom_final,
        courriel: courriel_norm,
        valide: false,
        erreur: traduire_ui('Déjà membre de cet établissement', langue),
      };
    }

    const avertissement = courriels_invitations_en_attente.has(courriel_norm)
      ? traduire_ui('Une invitation en attente existe déjà (sera remplacée)', langue)
      : undefined;

    return {
      ...ligne,
      nom_complet: nom_final,
      courriel: courriel_norm,
      valide: true,
      avertissement,
    };
  });
}

/**
 * Analyse une saisie multi-lignes (virgule, point-virgule, tabulation ou "Nom <email>").
 */
export function analyser_texte_multilignes_invitations(
  texte: string,
  options: {
    id_etablissement: string;
    type_etablissement: TypeEtablissement;
    role_defaut: IdentifiantRole;
    fonction_defaut: string;
    utilisateurs_existants: CompteUtilisateur[];
    invitations_existantes: InvitationUtilisateur[];
    langue?: LangueSupportee;
  }
): LigneInvitationAnalysee[] {
  const lignes = texte
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, NB_MAX_LIGNES_LOT);

  const brutes = lignes.map((ligne, idx) => {
    const match_chevron = ligne.match(/^(.+?)\s*<([^<>\s]+@[^<>\s]+)>(.*)$/);
    if (match_chevron) {
      const nom = match_chevron[1].replace(/^["']|["']$/g, '').trim();
      const courriel = match_chevron[2].trim();
      const reste = match_chevron[3]
        .split(/[;,\t|]+/)
        .map((c) => c.trim())
        .filter(Boolean);
      const id_role = normaliser_role_depuis_saisie(
        reste[1],
        options.role_defaut,
        options.type_etablissement
      );
      const fonction_locale =
        nettoyer_texte_non_formule(reste[0] || '') ||
        options.fonction_defaut.trim() ||
        obtenir_libelle_role_etablissement(id_role, options.type_etablissement);
      return {
        index: idx + 1,
        nom_complet: nom,
        courriel,
        fonction_locale,
        id_role,
        telephone: reste[2] ?? '',
      };
    }

    const separateur = ligne.includes('\t')
      ? '\t'
      : ligne.includes(';')
        ? ';'
        : ligne.includes('|')
          ? '|'
          : ',';

    const colonnes = ligne.split(separateur).map((c) => c.trim());

    if (colonnes.length === 1) {
      const seul = colonnes[0];
      const est_email = seul.includes('@');
      return {
        index: idx + 1,
        nom_complet: est_email ? deriver_nom_depuis_courriel(seul) : seul,
        courriel: est_email ? seul : '',
        fonction_locale:
          options.fonction_defaut.trim() ||
          obtenir_libelle_role_etablissement(options.role_defaut, options.type_etablissement),
        id_role: options.role_defaut,
        telephone: '',
      };
    }

    // Détecte automatiquement si le courriel est en col 0 ou col 1
    let nom = colonnes[0] ?? '';
    let courriel = colonnes[1] ?? '';
    if (valider_courriel(colonnes[0] ?? '') && !valider_courriel(colonnes[1] ?? '')) {
      courriel = colonnes[0] ?? '';
      nom = colonnes[1] ?? deriver_nom_depuis_courriel(courriel);
    }

    const col_fonction = colonnes[2] ?? '';
    const col_role = colonnes[3] ?? '';
    const col_tel = colonnes[4] ?? '';
    const id_role = normaliser_role_depuis_saisie(
      col_role,
      options.role_defaut,
      options.type_etablissement
    );
    const fonction_locale =
      nettoyer_texte_non_formule(col_fonction) ||
      options.fonction_defaut.trim() ||
      obtenir_libelle_role_etablissement(id_role, options.type_etablissement);

    return {
      index: idx + 1,
      nom_complet: nom,
      courriel,
      fonction_locale,
      id_role,
      telephone: col_tel,
    };
  });

  return valider_lignes_analysees(brutes, options);
}

function trouver_index_colonne(entetes: string[], candidats: string[]): number {
  return entetes.findIndex((h) => candidats.some((c) => h === c || h.includes(c)));
}

/**
 * Lit un fichier Excel (.xlsx) côté navigateur et valide chaque ligne.
 */
export async function analyser_fichier_excel_invitations(
  fichier: File,
  options: {
    id_etablissement: string;
    type_etablissement: TypeEtablissement;
    role_defaut: IdentifiantRole;
    fonction_defaut: string;
    utilisateurs_existants: CompteUtilisateur[];
    invitations_existantes: InvitationUtilisateur[];
    langue?: LangueSupportee;
  }
): Promise<{ ok: boolean; lignes: LigneInvitationAnalysee[]; erreur?: string }> {
  const langue = options.langue ?? obtenir_langue_globale();
  const nom_min = fichier.name.toLowerCase();
  if (!nom_min.endsWith('.xlsx')) {
    return {
      ok: false,
      lignes: [],
      erreur: traduire_ui('Veuillez sélectionner un fichier Excel au format .xlsx.', langue),
    };
  }
  if (fichier.size > TAILLE_MAX_EXCEL_OCTETS) {
    return {
      ok: false,
      lignes: [],
      erreur: traduire_ui('Le fichier Excel dépasse la taille maximale autorisée (5 Mo).', langue),
    };
  }

  try {
    const { readSheet } = await import('read-excel-file/browser');
    const lignes_feuille = await readSheet(fichier);
    const lignes_non_vides = lignes_feuille.filter((ligne) =>
      ligne.some((cellule) => nettoyer_texte_cellule(cellule) !== '')
    );

    if (lignes_non_vides.length === 0) {
      return {
        ok: false,
        lignes: [],
        erreur: traduire_ui('La première feuille du fichier Excel est vide.', langue),
      };
    }

    const premiere_ligne = lignes_non_vides[0].map((c) =>
      nettoyer_texte_cellule(c)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    );

    const a_entete = premiere_ligne.some((cell) =>
      ['courriel', 'email', 'mail', 'e-mail', 'nom', 'name', 'fullname', 'fonction', 'role'].some(
        (mot) => cell.includes(mot)
      )
    );

    const idx_nom = a_entete
      ? trouver_index_colonne(premiere_ligne, ['nom_complet', 'nom complet', 'fullname', 'nom', 'name'])
      : 0;
    const idx_courriel = a_entete
      ? trouver_index_colonne(premiere_ligne, ['courriel', 'email', 'e-mail', 'mail'])
      : 1;
    const idx_fonction = a_entete
      ? trouver_index_colonne(premiere_ligne, ['fonction', 'poste', 'title', 'job'])
      : 2;
    const idx_role = a_entete ? trouver_index_colonne(premiere_ligne, ['role', 'id_role', 'profil']) : 3;
    const idx_telephone = a_entete
      ? trouver_index_colonne(premiere_ligne, ['telephone', 'tel', 'phone', 'mobile'])
      : 4;

    const donnees = (a_entete ? lignes_non_vides.slice(1) : lignes_non_vides).slice(
      0,
      NB_MAX_LIGNES_LOT
    );

    const brutes = donnees.map((ligne, idx) => {
      const col_nom = idx_nom >= 0 ? nettoyer_texte_cellule(ligne[idx_nom]) : '';
      const col_courriel =
        idx_courriel >= 0
          ? nettoyer_texte_cellule(ligne[idx_courriel])
          : nettoyer_texte_cellule(ligne[1] ?? ligne[0]);
      const col_fonction = idx_fonction >= 0 ? nettoyer_texte_cellule(ligne[idx_fonction]) : '';
      const col_role = idx_role >= 0 ? nettoyer_texte_cellule(ligne[idx_role]) : '';
      const col_tel = idx_telephone >= 0 ? nettoyer_texte_cellule(ligne[idx_telephone]) : '';

      const id_role = normaliser_role_depuis_saisie(
        col_role,
        options.role_defaut,
        options.type_etablissement
      );
      const fonction_locale =
        nettoyer_texte_non_formule(col_fonction) ||
        options.fonction_defaut.trim() ||
        obtenir_libelle_role_etablissement(id_role, options.type_etablissement);

      return {
        index: idx + 1,
        nom_complet: col_nom,
        courriel: col_courriel,
        fonction_locale,
        id_role,
        telephone: col_tel,
      };
    });

    return {
      ok: true,
      lignes: valider_lignes_analysees(brutes, options),
    };
  } catch {
    return {
      ok: false,
      lignes: [],
      erreur: traduire_ui(
        'Impossible de lire ce fichier .xlsx. Vérifiez qu’il n’est pas protégé par mot de passe ou corrompu.',
        langue
      ),
    };
  }
}

/**
 * Génère et télécharge un modèle Excel (.xlsx) prêt à remplir.
 */
export async function telecharger_modele_excel_invitations(
  etablissement: ConfigurationEtablissement,
  role_defaut: IdentifiantRole,
  fonction_defaut: string,
  langue: LangueSupportee = obtenir_langue_globale()
): Promise<void> {
  const libelle_fonction_1 =
    fonction_defaut.trim() ||
    obtenir_libelle_role_etablissement(role_defaut, etablissement.type);
  const libelle_fonction_2 = obtenir_libelle_role_etablissement('ENSEIGNANT', etablissement.type);

  const donnees_feuille = [
    [
      { value: traduire_ui('Nom complet', langue), fontWeight: 'bold' as const },
      { value: traduire_ui('Courriel', langue), fontWeight: 'bold' as const },
      { value: traduire_ui('Fonction', langue), fontWeight: 'bold' as const },
      { value: traduire_ui('Rôle (code RBAC)', langue), fontWeight: 'bold' as const },
      { value: traduire_ui('Téléphone', langue), fontWeight: 'bold' as const },
    ],
    [
      { value: 'Nadia François', type: String },
      { value: 'nadia.francois@exemple.org', type: String },
      { value: libelle_fonction_1, type: String },
      { value: role_defaut, type: String },
      { value: etablissement.telephone || '+509 3700-0001', type: String },
    ],
    [
      { value: 'Jean-Marc Pierre', type: String },
      { value: 'jeanmarc.pierre@exemple.org', type: String },
      { value: libelle_fonction_2, type: String },
      { value: 'ENSEIGNANT', type: String },
      { value: etablissement.telephone || '+509 3700-0002', type: String },
    ],
  ];

  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const nom_fichier = `modele-invitations-${etablissement.code.toLowerCase().replace(/[^a-z0-9_-]+/g, '-')}.xlsx`;
  await writeXlsxFile(donnees_feuille, {
    columns: [{ width: 24 }, { width: 32 }, { width: 28 }, { width: 18 }, { width: 20 }],
  }).toFile(nom_fichier);
}
