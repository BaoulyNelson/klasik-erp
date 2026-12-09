import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  ListChecks,
  MailPlus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { Bouton } from '../../composants/interface/Bouton';
import { Carte } from '../../composants/interface/Carte';
import { obtenir_theme_etablissement } from '../../composants/interface/theme_etablissement';
import {
  t_ui,
  utiliserTraduction,
} from '../../configuration/internationalisation';
import {
  obtenir_libelle_role_etablissement,
  obtenir_role_localise,
  ROLES,
} from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  IdentifiantRole,
  InvitationUtilisateur,
  StatutInvitation,
  TypeEtablissement,
} from '../../modeles/erp';
import {
  calculer_statut_effectif_invitation,
  construire_lien_invitation,
  formater_date_heure_invitation,
  formater_delai_restant_invitation,
} from '../../services/service_invitations';
import {
  analyser_fichier_excel_invitations,
  analyser_texte_multilignes_invitations,
  LigneInvitationAnalysee,
  telecharger_modele_excel_invitations,
} from '../../utilitaires/import_excel_invitations';
import { ModaleApercuCourrielInvitation } from './ModaleApercuCourrielInvitation';

type ModeCreationInvitation = 'individuelle' | 'groupe_texte' | 'groupe_excel';

function obtenir_fonctions_suggerees(
  id_role: IdentifiantRole,
  type_etab: TypeEtablissement
): string[] {
  const libelle_role = obtenir_libelle_role_etablissement(id_role, type_etab);
  switch (id_role) {
    case 'DIRECTEUR':
      return type_etab === 'UNIVERSITE'
        ? [libelle_role, t_ui("Recteur"), t_ui("Doyen de faculté"), t_ui("Vice-recteur académique")]
        : [libelle_role, t_ui("Directeur général"), t_ui("Chef d’établissement")];
    case 'ADMIN_ETAB':
      return [libelle_role, t_ui("Administrateur SI"), t_ui("Coordinateur administratif")];
    case 'SCOLARITE':
      return [
        libelle_role,
        t_ui("Secrétaire académique"),
        t_ui("Responsable admissions"),
        t_ui("Gestionnaire dossiers apprenants"),
      ];
    case 'ECONOME':
      return [libelle_role, t_ui("Comptable principal"), t_ui("Caissier / Régisseur"), t_ui("Intendant")];
    case 'DIR_ETUDES':
      return type_etab === 'UNIVERSITE'
        ? [libelle_role, t_ui("Chef de département"), t_ui("Coordinateur pédagogique")]
        : [libelle_role, t_ui("Préfet des études"), t_ui("Censeur / Coordinateur pédagogique")];
    case 'ENSEIGNANT':
      return type_etab === 'PRO'
        ? [libelle_role, t_ui("Formateur technique"), t_ui("Maître d’atelier")]
        : type_etab === 'UNIVERSITE'
          ? [libelle_role, t_ui("Maître de conférences"), t_ui("Chargé de cours")]
          : [libelle_role, t_ui("Professeur titulaire"), t_ui("Enseignant disciplinaire")];
    case 'RESP_STAGES':
      return [libelle_role, t_ui("Chargé des relations entreprises"), t_ui("Coordinateur insertion")];
    case 'SERVICES_ANNEXES':
      return [libelle_role, t_ui("Bibliothécaire"), t_ui("Infirmier(ère) scolaire"), t_ui("Responsable cantine")];
    case 'PARENT':
      return [libelle_role, t_ui("Parent / Tuteur légal")];
    case 'APPRENANT':
      return [libelle_role, type_etab === 'UNIVERSITE' ? t_ui("Étudiant") : t_ui("Élève / Apprenant")];
    default:
      return [libelle_role, t_ui("Auditeur externe")];
  }
}

export const PanneauInvitations: React.FC = () => {
  utiliserTraduction();
  const {
    etablissement_actif,
    etablissements,
    etablissements_accessibles,
    utilisateurs,
    invitations_etablissement,
    invitations_accessibles,
    langue_active,
    creer_invitation_individuelle,
    creer_invitations_groupe,
    renvoyer_invitation,
    revoquer_invitation,
    supprimer_invitation,
    ajouter_toast,
  } = utiliserErp();

  const [mode_creation, definir_mode_creation] = useState<ModeCreationInvitation>('individuelle');

  // Présélection contextuelle de l'établissement actif
  const [id_etab_selectionne, definir_id_etab_selectionne] = useState<string>(etablissement_actif.id);
  useEffect(() => {
    definir_id_etab_selectionne(etablissement_actif.id);
  }, [etablissement_actif.id]);

  const etablissements_selectionnables = useMemo(() => {
    const base = etablissements_accessibles.length > 0 ? etablissements_accessibles : etablissements;
    return base;
  }, [etablissements_accessibles, etablissements]);

  const etablissement_cible = useMemo(
    () =>
      etablissements_selectionnables.find((e) => e.id === id_etab_selectionne) ??
      etablissement_actif,
    [etablissements_selectionnables, id_etab_selectionne, etablissement_actif]
  );

  const theme_etab = obtenir_theme_etablissement(etablissement_cible.type);

  const roles_attribuables = useMemo(
    () =>
      Object.values(ROLES).filter(
        (role) =>
          role.id !== 'SUPER_ADMIN' &&
          (role.types_applicables === 'TOUS' ||
            role.types_applicables.includes(etablissement_cible.type))
      ),
    [etablissement_cible.type]
  );

  // Formulaire partagé rôle / fonction / 2FA
  const [id_role, definir_id_role] = useState<IdentifiantRole>('ENSEIGNANT');
  const [fonction_locale, definir_fonction_locale] = useState<string>(() =>
    obtenir_libelle_role_etablissement('ENSEIGNANT', etablissement_actif.type)
  );
  const [fonction_modifiee_manuellement, definir_fonction_modifiee_manuellement] = useState(false);
  const [double_facteur_actif, definir_double_facteur_actif] = useState(true);

  const fonctions_suggerees = useMemo(
    () => obtenir_fonctions_suggerees(id_role, etablissement_cible.type),
    [id_role, etablissement_cible.type]
  );

  useEffect(() => {
    if (!roles_attribuables.some((r) => r.id === id_role) && roles_attribuables[0]) {
      definir_id_role(roles_attribuables[0].id);
      return;
    }
    if (!fonction_modifiee_manuellement) {
      definir_fonction_locale(
        obtenir_libelle_role_etablissement(id_role, etablissement_cible.type)
      );
    }
  }, [
    id_role,
    etablissement_cible.type,
    roles_attribuables,
    fonction_modifiee_manuellement,
  ]);

  // Formulaire individuel
  const [nom_complet, definir_nom_complet] = useState('');
  const [courriel, definir_courriel] = useState('');
  const [telephone, definir_telephone] = useState('');
  const [erreur_individuelle, definir_erreur_individuelle] = useState<string | null>(null);

  // Formulaire groupe multi-lignes
  const [texte_multilignes, definir_texte_multilignes] = useState('');

  // Formulaire import Excel .xlsx
  const ref_fichier_excel = useRef<HTMLInputElement | null>(null);
  const [nom_fichier_excel, definir_nom_fichier_excel] = useState<string | null>(null);
  const [lignes_excel, definir_lignes_excel] = useState<LigneInvitationAnalysee[]>([]);
  const [erreur_excel, definir_erreur_excel] = useState<string | null>(null);
  const [chargement_excel, definir_chargement_excel] = useState(false);

  // Suivi et aperçu local
  const [recherche_suivi, definir_recherche_suivi] = useState('');
  const [filtre_statut, definir_filtre_statut] = useState<'TOUS' | StatutInvitation>('TOUS');
  const [afficher_tous_etablissements, definir_afficher_tous_etablissements] = useState(false);
  const [invitation_apercu, definir_invitation_apercu] = useState<InvitationUtilisateur | null>(
    null
  );

  const lignes_multilignes_analysees = useMemo(() => {
    if (!texte_multilignes.trim()) return [];
    return analyser_texte_multilignes_invitations(texte_multilignes, {
      id_etablissement: etablissement_cible.id,
      type_etablissement: etablissement_cible.type,
      role_defaut: id_role,
      fonction_defaut: fonction_locale,
      utilisateurs_existants: utilisateurs,
      invitations_existantes: invitations_accessibles,
      langue: langue_active,
    });
  }, [
    texte_multilignes,
    etablissement_cible.id,
    etablissement_cible.type,
    id_role,
    fonction_locale,
    utilisateurs,
    invitations_accessibles,
    langue_active,
  ]);

  const invitations_source = afficher_tous_etablissements
    ? invitations_accessibles
    : invitations_etablissement;

  const compteurs_statut = useMemo(() => {
    const maintenant = Date.now();
    const comptes = { EN_ATTENTE: 0, ACCEPTEE: 0, EXPIREE: 0, REVOQUEE: 0 };
    invitations_source.forEach((inv) => {
      const s = calculer_statut_effectif_invitation(inv, maintenant);
      comptes[s] += 1;
    });
    return comptes;
  }, [invitations_source]);

  const invitations_filtrees = useMemo(() => {
    const q = recherche_suivi.trim().toLowerCase();
    const maintenant = Date.now();
    return invitations_source.filter((inv) => {
      const statut_eff = calculer_statut_effectif_invitation(inv, maintenant);
      if (filtre_statut !== 'TOUS' && statut_eff !== filtre_statut) return false;
      if (!q) return true;
      return (
        inv.nom_complet.toLowerCase().includes(q) ||
        inv.courriel.toLowerCase().includes(q) ||
        inv.fonction_locale.toLowerCase().includes(q) ||
        inv.nom_etablissement.toLowerCase().includes(q)
      );
    });
  }, [invitations_source, recherche_suivi, filtre_statut]);

  const gerer_envoi_individuel = async (e: React.FormEvent) => {
    e.preventDefault();
    definir_erreur_individuelle(null);
    const resultat = await creer_invitation_individuelle({
      id_etablissement: etablissement_cible.id,
      nom_complet,
      courriel,
      telephone: telephone || undefined,
      id_role,
      fonction_locale,
      double_facteur_actif,
    });
    if (!resultat.ok) {
      definir_erreur_individuelle(resultat.erreur ?? t_ui("Envoi impossible."));
      return;
    }
    definir_nom_complet('');
    definir_courriel('');
    definir_telephone('');
    if (resultat.invitation) {
      definir_invitation_apercu(resultat.invitation);
    }
  };

  const gerer_envoi_groupe_texte = async () => {
    const valides = lignes_multilignes_analysees.filter((l) => l.valide);
    if (valides.length === 0) return;
    const resultat = await creer_invitations_groupe({
      id_etablissement: etablissement_cible.id,
      origine: 'GROUPE_TEXTE',
      double_facteur_actif,
      lignes: valides.map((l) => ({
        nom_complet: l.nom_complet,
        courriel: l.courriel,
        telephone: l.telephone,
        id_role: l.id_role,
        fonction_locale: l.fonction_locale,
      })),
    });
    if (resultat.ok) {
      definir_texte_multilignes('');
      if (resultat.invitations[0]) {
        definir_invitation_apercu(resultat.invitations[0]);
      }
    }
  };

  const gerer_selection_fichier_excel = async (fichier: File | undefined) => {
    if (!fichier) return;
    definir_chargement_excel(true);
    definir_erreur_excel(null);
    definir_nom_fichier_excel(fichier.name);
    try {
      const analyse = await analyser_fichier_excel_invitations(fichier, {
        id_etablissement: etablissement_cible.id,
        type_etablissement: etablissement_cible.type,
        role_defaut: id_role,
        fonction_defaut: fonction_locale,
        utilisateurs_existants: utilisateurs,
        invitations_existantes: invitations_accessibles,
        langue: langue_active,
      });
      if (!analyse.ok) {
        definir_lignes_excel([]);
        definir_erreur_excel(analyse.erreur ?? t_ui("Erreur de lecture Excel."));
        return;
      }
      definir_lignes_excel(analyse.lignes);
    } finally {
      definir_chargement_excel(false);
    }
  };

  const gerer_envoi_groupe_excel = async () => {
    const valides = lignes_excel.filter((l) => l.valide);
    if (valides.length === 0) return;
    const resultat = await creer_invitations_groupe({
      id_etablissement: etablissement_cible.id,
      origine: 'GROUPE_EXCEL',
      double_facteur_actif,
      lignes: valides.map((l) => ({
        nom_complet: l.nom_complet,
        courriel: l.courriel,
        telephone: l.telephone,
        id_role: l.id_role,
        fonction_locale: l.fonction_locale,
      })),
    });
    if (resultat.ok) {
      definir_lignes_excel([]);
      definir_nom_fichier_excel(null);
      if (ref_fichier_excel.current) ref_fichier_excel.current.value = '';
      if (resultat.invitations[0]) {
        definir_invitation_apercu(resultat.invitations[0]);
      }
    }
  };

  const gerer_copie_lien = async (inv: InvitationUtilisateur) => {
    if (!inv.jeton || !inv.jeton.trim()) {
      ajouter_toast({
        titre: t_ui("Lien masqué après rechargement"),
        description: t_ui("Cliquez sur « Renvoyer » pour générer un nouveau lien copiable (+48h)."),
        variante: 'warning',
      });
      return;
    }
    const lien = construire_lien_invitation(inv.jeton);
    try {
      await navigator.clipboard.writeText(lien);
      ajouter_toast({
        titre: t_ui("Lien unique copié"),
        description: inv.courriel,
        variante: 'info',
      });
    } catch {
      ajouter_toast({
        titre: t_ui("Copie impossible dans ce navigateur"),
        variante: 'warning',
      });
    }
  };

  const badge_statut = (statut: StatutInvitation) => {
    switch (statut) {
      case 'ACCEPTEE':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="w-3 h-3" />
            {t_ui("Acceptée")}
          </span>
        );
      case 'REVOQUEE':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300">
            <Ban className="w-3 h-3" />
            {t_ui("Révoquée")}
          </span>
        );
      case 'EXPIREE':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <AlertCircle className="w-3 h-3" />
            {t_ui("Expirée")}
          </span>
        );
      case 'EN_ATTENTE':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Clock className="w-3 h-3" />
            {t_ui("En attente (48h)")}
          </span>
        );
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Colonne gauche : Émission d'invitations (individuelle, multi-lignes, .xlsx) */}
      <Carte className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <MailPlus className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-display font-bold">
              {t_ui("Inviter par lien sécurisé (48h)")}
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {t_ui("Expire sous 48h")}
          </span>
        </div>

        {/* Sélecteur de mode : Individuelle / Multi-lignes / Excel .xlsx */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px]">
          <button
            type="button"
            onClick={() => definir_mode_creation('individuelle')}
            className={`px-2 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              mode_creation === 'individuelle'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>{t_ui("Individuelle")}</span>
          </button>
          <button
            type="button"
            onClick={() => definir_mode_creation('groupe_texte')}
            className={`px-2 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              mode_creation === 'groupe_texte'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 shrink-0" />
            <span>{t_ui("Multi-lignes")}</span>
          </button>
          <button
            type="button"
            onClick={() => definir_mode_creation('groupe_excel')}
            className={`px-2 py-1.5 rounded-md font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              mode_creation === 'groupe_excel'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>{t_ui("Excel (.xlsx)")}</span>
          </button>
        </div>

        {/* Contexte commun : Établissement cible (présélectionné) + Rôle + Fonction */}
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="font-semibold flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{t_ui("Établissement cible")}</span>
              </label>
              {etablissement_cible.id === etablissement_actif.id && (
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                  {t_ui("Actif présélectionné")}
                </span>
              )}
            </div>
            <select
              value={etablissement_cible.id}
              onChange={(e) => definir_id_etab_selectionne(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
            >
              {etablissements_selectionnables.map((etab) => (
                <option key={etab.id} value={etab.id}>
                  {etab.nom} ({etab.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">
                {mode_creation === 'individuelle'
                  ? t_ui("Rôle RBAC *")
                  : t_ui("Rôle RBAC par défaut *")}
              </label>
              <select
                value={id_role}
                onChange={(e) => {
                  definir_id_role(e.target.value as IdentifiantRole);
                  definir_fonction_modifiee_manuellement(false);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {roles_attribuables.map((role) => (
                  <option key={role.id} value={role.id}>
                    {obtenir_libelle_role_etablissement(role.id, etablissement_cible.type)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">{t_ui("Choix de la fonction")}</label>
              <select
                value={fonctions_suggerees.includes(fonction_locale) ? fonction_locale : '__CUSTOM__'}
                onChange={(e) => {
                  if (e.target.value !== '__CUSTOM__') {
                    definir_fonction_locale(e.target.value);
                    definir_fonction_modifiee_manuellement(true);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {fonctions_suggerees.map((fn) => (
                  <option key={fn} value={fn}>
                    {fn}
                  </option>
                ))}
                <option value="__CUSTOM__">{t_ui("Fonction personnalisée...")}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">{t_ui("Intitulé exact de la fonction")}</label>
            <input
              type="text"
              value={fonction_locale}
              onChange={(e) => {
                definir_fonction_locale(e.target.value);
                definir_fonction_modifiee_manuellement(true);
              }}
              placeholder={t_ui("Ex: Professeur principal, Secrétaire académique...")}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-0.5">
            <input
              type="checkbox"
              checked={double_facteur_actif}
              onChange={(e) => definir_double_facteur_actif(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span className="font-medium">
              {t_ui("Activer la protection 2FA à l’activation du compte")}
            </span>
          </label>
        </div>

        {/* Mode 1 : Invitation individuelle */}
        {mode_creation === 'individuelle' && (
          <form
            onSubmit={gerer_envoi_individuel}
            className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs"
          >
            <div>
              <label className="block font-semibold mb-1">{t_ui("Nom complet *")}</label>
              <input
                type="text"
                required
                value={nom_complet}
                onChange={(e) => definir_nom_complet(e.target.value)}
                placeholder={t_ui("Ex: Nadia François")}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">{t_ui("Courriel professionnel *")}</label>
                <input
                  type="email"
                  required
                  value={courriel}
                  onChange={(e) => definir_courriel(e.target.value)}
                  placeholder="nadia@etablissement.org"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t_ui("Téléphone (optionnel)")}</label>
                <input
                  type="text"
                  value={telephone}
                  onChange={(e) => definir_telephone(e.target.value)}
                  placeholder={etablissement_cible.telephone || '+509 ...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {erreur_individuelle && (
              <p className="text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                {erreur_individuelle}
              </p>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t_ui("Un courriel contenant un lien unique valide 48h sera préparé pour permettre à l’invité de définir son mot de passe personnel.")}
            </p>

            <Bouton
              type="submit"
              variante="principal"
              taille="sm"
              classe_accent={theme_etab.bouton_principal}
              className="w-full"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t_ui("Envoyer l’invitation (lien 48h)")}</span>
            </Bouton>
          </form>
        )}

        {/* Mode 2 : En groupe par saisie multi-lignes */}
        {mode_creation === 'groupe_texte' && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold">{t_ui("Saisie multi-lignes *")}</label>
              <button
                type="button"
                onClick={() =>
                  definir_texte_multilignes(
                    `Nadia François, nadia.francois@exemple.org, ${t_ui("Secrétaire académique")}, SCOLARITE\n` +
                      `Jean-Marc Pierre, jeanmarc.pierre@exemple.org, ${t_ui("Professeur de Mathématiques")}, ENSEIGNANT\n` +
                      `Claire Duval <claire.duval@exemple.org>`
                  )
                }
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {t_ui("Charger un exemple")}
              </button>
            </div>

            <textarea
              rows={5}
              value={texte_multilignes}
              onChange={(e) => definir_texte_multilignes(e.target.value)}
              placeholder={t_ui("Une personne par ligne : Nom complet, courriel, fonction (optionnel), rôle (optionnel)\nOu simplement un courriel par ligne.")}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px] leading-relaxed"
            />

            {lignes_multilignes_analysees.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="font-semibold tabular-nums">
                    {t_ui("{p0} valide(s) · {p1} erreur(s)", {
                      p0: lignes_multilignes_analysees.filter((l) => l.valide).length,
                      p1: lignes_multilignes_analysees.filter((l) => !l.valide).length,
                    })}
                  </span>
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {lignes_multilignes_analysees.map((ligne) => (
                    <div
                      key={`${ligne.index}-${ligne.courriel}`}
                      className="px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate text-slate-800 dark:text-slate-200">
                          {ligne.nom_complet || '—'} ·{' '}
                          <span className="font-mono font-normal text-slate-500">
                            {ligne.courriel || '—'}
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 truncate">
                          {obtenir_role_localise(ligne.id_role, langue_active).libelle_court} ·{' '}
                          {ligne.fonction_locale}
                        </div>
                        {ligne.erreur && (
                          <div className="text-red-600 dark:text-red-400">{ligne.erreur}</div>
                        )}
                        {ligne.avertissement && (
                          <div className="text-amber-600 dark:text-amber-400">
                            {ligne.avertissement}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 font-semibold ${
                          ligne.valide
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {ligne.valide ? t_ui("Prêt") : t_ui("Ignoré")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              classe_accent={theme_etab.bouton_principal}
              className="w-full"
              disabled={lignes_multilignes_analysees.filter((l) => l.valide).length === 0}
              onClick={gerer_envoi_groupe_texte}
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {t_ui("Envoyer les invitations valides ({p0})", {
                  p0: lignes_multilignes_analysees.filter((l) => l.valide).length,
                })}
              </span>
            </Bouton>
          </div>
        )}

        {/* Mode 3 : Import Excel (.xlsx) */}
        {mode_creation === 'groupe_excel' && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t_ui("Colonnes : Nom complet, Courriel, Fonction, Rôle, Téléphone")}
              </span>
              <Bouton
                type="button"
                variante="secondaire"
                taille="sm"
                onClick={() =>
                  void telecharger_modele_excel_invitations(
                    etablissement_cible,
                    id_role,
                    fonction_locale,
                    langue_active
                  )
                }
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t_ui("Modèle .xlsx")}</span>
              </Bouton>
            </div>

            <label className="block rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-900/40">
              <input
                ref={ref_fichier_excel}
                type="file"
                accept=".xlsx"
                className="sr-only"
                onChange={(e) => void gerer_selection_fichier_excel(e.target.files?.[0])}
              />
              <Upload className="w-5 h-5 mx-auto text-indigo-500 mb-1.5" />
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {chargement_excel
                  ? t_ui("Analyse du fichier Excel en cours...")
                  : nom_fichier_excel
                    ? nom_fichier_excel
                    : t_ui("Cliquez pour importer un fichier Excel (.xlsx)")}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t_ui("Max. 250 invitations par lot · Validité 48h")}
              </div>
            </label>

            {erreur_excel && (
              <p className="text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-2.5">
                {erreur_excel}
              </p>
            )}

            {lignes_excel.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
                  <span className="font-semibold tabular-nums">
                    {t_ui("{p0} valide(s) · {p1} erreur(s)", {
                      p0: lignes_excel.filter((l) => l.valide).length,
                      p1: lignes_excel.filter((l) => !l.valide).length,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      definir_lignes_excel([]);
                      definir_nom_fichier_excel(null);
                      if (ref_fichier_excel.current) ref_fichier_excel.current.value = '';
                    }}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    {t_ui("Effacer")}
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {lignes_excel.map((ligne) => (
                    <div
                      key={`${ligne.index}-${ligne.courriel}`}
                      className="px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate text-slate-800 dark:text-slate-200">
                          {ligne.nom_complet || '—'} ·{' '}
                          <span className="font-mono font-normal text-slate-500">
                            {ligne.courriel || '—'}
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 truncate">
                          {obtenir_role_localise(ligne.id_role, langue_active).libelle_court} ·{' '}
                          {ligne.fonction_locale}
                        </div>
                        {ligne.erreur && (
                          <div className="text-red-600 dark:text-red-400">{ligne.erreur}</div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 font-semibold ${
                          ligne.valide
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {ligne.valide ? t_ui("Prêt") : t_ui("Ignoré")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Bouton
              type="button"
              variante="principal"
              taille="sm"
              classe_accent={theme_etab.bouton_principal}
              className="w-full"
              disabled={lignes_excel.filter((l) => l.valide).length === 0}
              onClick={gerer_envoi_groupe_excel}
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {t_ui("Importer et envoyer ({p0})", {
                  p0: lignes_excel.filter((l) => l.valide).length,
                })}
              </span>
            </Bouton>
          </div>
        )}
      </Carte>

      {/* Colonne droite : Suivi des invitations */}
      <Carte rembourrage="aucun" className="lg:col-span-7">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-bold">
                {t_ui("Suivi des invitations")} ({invitations_filtrees.length})
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {t_ui("{p0} en attente · {p1} acceptée(s) · {p2} expirée(s) · {p3} révoquée(s)", {
                  p0: compteurs_statut.EN_ATTENTE,
                  p1: compteurs_statut.ACCEPTEE,
                  p2: compteurs_statut.EXPIREE,
                  p3: compteurs_statut.REVOQUEE,
                })}
              </p>
            </div>

            {etablissements_selectionnables.length > 1 && (
              <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={afficher_tous_etablissements}
                  onChange={(e) => definir_afficher_tous_etablissements(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{t_ui("Tous mes établissements")}</span>
              </label>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recherche_suivi}
                onChange={(e) => definir_recherche_suivi(e.target.value)}
                placeholder={t_ui("Rechercher par nom, courriel ou fonction...")}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <select
              value={filtre_statut}
              onChange={(e) => definir_filtre_statut(e.target.value as 'TOUS' | StatutInvitation)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-medium"
            >
              <option value="TOUS">{t_ui("Tous les statuts")}</option>
              <option value="EN_ATTENTE">{t_ui("En attente (48h)")}</option>
              <option value="ACCEPTEE">{t_ui("Acceptées")}</option>
              <option value="EXPIREE">{t_ui("Expirées")}</option>
              <option value="REVOQUEE">{t_ui("Révoquées")}</option>
            </select>
          </div>
        </div>

        {invitations_filtrees.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <MailPlus className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <div className="text-sm font-display font-semibold text-slate-700 dark:text-slate-300">
              {t_ui("Aucune invitation enregistrée")}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {t_ui("Envoyez une invitation individuelle, collez une liste multi-lignes ou importez un fichier Excel (.xlsx) pour générer des liens d’activation valides 48h.")}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {invitations_filtrees.map((inv) => {
              const statut_eff = calculer_statut_effectif_invitation(inv);
              const libelle_role = obtenir_role_localise(inv.id_role, langue_active).libelle_court;
              return (
                <div key={inv.id} className="px-5 py-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                          {inv.nom_complet}
                        </span>
                        {badge_statut(statut_eff)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {inv.courriel}
                        {inv.telephone ? ` · ${inv.telephone}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        {inv.nom_etablissement} · {libelle_role} · {inv.fonction_locale}
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 sm:text-right shrink-0 tabular-nums space-y-0.5">
                      <div>
                        {statut_eff === 'EN_ATTENTE'
                          ? formater_delai_restant_invitation(inv.expire_le, langue_active)
                          : statut_eff === 'ACCEPTEE'
                            ? `${t_ui("Activée le")} ${formater_date_heure_invitation(inv.acceptee_le, langue_active)}`
                            : `${t_ui("Échéance")} ${formater_date_heure_invitation(inv.expire_le, langue_active)}`}
                      </div>
                      <div>
                        {t_ui("Envois : {p0}", { p0: inv.nombre_envois })} ·{' '}
                        {inv.origine === 'GROUPE_EXCEL'
                          ? 'Excel .xlsx'
                          : inv.origine === 'GROUPE_TEXTE'
                            ? t_ui("Groupe")
                            : t_ui("Individuelle")}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {statut_eff === 'EN_ATTENTE' && Boolean(inv.jeton && inv.jeton.trim()) && (
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        onClick={() => void gerer_copie_lien(inv)}
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t_ui("Copier le lien")}</span>
                      </Bouton>
                    )}

                    <Bouton
                      type="button"
                      variante="secondaire"
                      taille="sm"
                      onClick={() => definir_invitation_apercu(inv)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t_ui("Aperçu local")}</span>
                    </Bouton>

                    {statut_eff !== 'ACCEPTEE' && (
                      <Bouton
                        type="button"
                        variante="secondaire"
                        taille="sm"
                        onClick={async () => {
                          await renvoyer_invitation(inv.id);
                        }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t_ui("Renvoyer")}</span>
                      </Bouton>
                    )}

                    {(statut_eff === 'EN_ATTENTE' || statut_eff === 'EXPIREE') && (
                      <Bouton
                        type="button"
                        variante="danger"
                        taille="sm"
                        onClick={async () => {
                          await revoquer_invitation(inv.id);
                        }}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{t_ui("Révoquer")}</span>
                      </Bouton>
                    )}

                    {statut_eff !== 'EN_ATTENTE' && (
                      <Bouton
                        type="button"
                        variante="fantome"
                        taille="sm"
                        onClick={() => supprimer_invitation(inv.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t_ui("Supprimer")}</span>
                      </Bouton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Carte>

      <ModaleApercuCourrielInvitation
        invitation={invitation_apercu}
        sur_fermeture={() => definir_invitation_apercu(null)}
        sur_invitation_mise_a_jour={(maj) => definir_invitation_apercu(maj)}
      />
    </div>
  );
};
