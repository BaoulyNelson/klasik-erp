import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  Lock,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  obtenir_locale_langue,
  t_ui,
  utiliserTraduction,
} from '../../configuration/internationalisation';
import { obtenir_libelle_role_etablissement } from '../../configuration/roles_permissions';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  envoyer_message_assistant,
  MessageAssistant,
} from '../../services/service_assistant';
import { formater_montant } from '../../services/service_donnees';
import { LogoEtablissement } from '../interface/LogoEtablissement';
import { obtenir_theme_etablissement } from '../interface/theme_etablissement';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

function construire_cle_stockage_etab(id_etablissement: string, id_utilisateur: string): string {
  return `klasik_assistant_etab_v1_${id_etablissement}_${id_utilisateur}`;
}

function charger_messages_etab(cle: string): MessageAssistant[] {
  try {
    const brut = localStorage.getItem(cle);
    if (!brut) return [];
    const liste = JSON.parse(brut);
    return Array.isArray(liste) ? liste.slice(-30) : [];
  } catch {
    return [];
  }
}

export const AssistantEtablissement: React.FC = () => {
  utiliserTraduction();
  const {
    etablissement_actif,
    utilisateur_actif,
    id_role_actif,
    langue_active,
    devise_active,
    route_active,
    terminologie,
    a_permission,
    apprenants_etablissement,
    unites_etablissement,
    elements_etablissement,
    enseignants_etablissement,
    inscriptions_etablissement,
    paiements_etablissement,
    documents_etablissement,
    devoirs_lms_etablissement,
    discipline_etablissement,
  } = utiliserErp();

  const cle_fil = construire_cle_stockage_etab(etablissement_actif.id, utilisateur_actif.id);
  const est_en_ligne = useOnlineStatus();

  const [ouvert, definir_ouvert] = useState(false);
  const [etat_fil, definir_etat_fil] = useState<{
    cle: string;
    messages: MessageAssistant[];
  }>(() => ({
    cle: cle_fil,
    messages: charger_messages_etab(cle_fil),
  }));
  const [saisie, definir_saisie] = useState('');
  const [chargement, definir_chargement] = useState(false);
  const [erreur, definir_erreur] = useState<string | null>(null);
  const [dernier_prompt_echoue, definir_dernier_prompt_echoue] = useState<string | null>(null);

  const fin_fil_ref = useRef<HTMLDivElement | null>(null);
  const champ_ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    definir_etat_fil({
      cle: cle_fil,
      messages: charger_messages_etab(cle_fil),
    });
    definir_erreur(null);
    definir_dernier_prompt_echoue(null);
  }, [cle_fil]);

  useEffect(() => {
    if (etat_fil.cle !== cle_fil) return;
    try {
      localStorage.setItem(cle_fil, JSON.stringify(etat_fil.messages.slice(-30)));
    } catch {
      // ignorer si quota saturé
    }
  }, [cle_fil, etat_fil]);

  const messages = etat_fil.cle === cle_fil ? etat_fil.messages : [];

  useEffect(() => {
    if (ouvert) {
      fin_fil_ref.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, ouvert, chargement]);

  useEffect(() => {
    if (ouvert) {
      const id = window.setTimeout(() => champ_ref.current?.focus(), 80);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [ouvert]);

  const jetons_theme = obtenir_theme_etablissement(etablissement_actif.type);
  const libelle_role = obtenir_libelle_role_etablissement(id_role_actif, etablissement_actif.type);

  const indicateurs_autorises = useMemo(() => {
    const sortie: Record<string, number | string> = {};

    if (a_permission('apprenants:voir')) {
      sortie.nombre_apprenants = apprenants_etablissement.length;
    }
    if (a_permission('pedagogie:voir')) {
      sortie.nombre_unites = unites_etablissement.length;
      sortie.nombre_elements = elements_etablissement.length;
    }
    if (a_permission('rh:voir')) {
      sortie.nombre_enseignants = enseignants_etablissement.length;
    }
    if (a_permission('admissions:voir')) {
      sortie.nombre_inscriptions = inscriptions_etablissement.length;
    }
    if (a_permission('campus_numerique:voir')) {
      sortie.nombre_devoirs_lms = devoirs_lms_etablissement.length;
    }
    if (a_permission('finances:voir')) {
      const total_htg = paiements_etablissement.reduce((acc, p) => acc + (p.montant_htg || 0), 0);
      sortie.nombre_paiements = paiements_etablissement.length;
      sortie.total_encaisse_formate = formater_montant(
        total_htg,
        devise_active,
        etablissement_actif.taux_change_usd,
        obtenir_locale_langue(langue_active)
      );
      sortie.nombre_impayes_ou_retard = apprenants_etablissement.filter(
        (a) => a.statut_paiement !== 'A_JOUR'
      ).length;
    }
    if (a_permission('documents:voir')) {
      sortie.nombre_documents_emis = documents_etablissement.length;
    }
    if (a_permission('services:voir')) {
      sortie.nombre_incidents_ouverts = discipline_etablissement.length;
    }

    return sortie;
  }, [
    a_permission,
    apprenants_etablissement,
    devise_active,
    discipline_etablissement.length,
    documents_etablissement.length,
    devoirs_lms_etablissement.length,
    elements_etablissement.length,
    enseignants_etablissement.length,
    etablissement_actif.taux_change_usd,
    inscriptions_etablissement.length,
    langue_active,
    paiements_etablissement,
    unites_etablissement.length,
  ]);

  const suggestions = useMemo(() => {
    const apprenants_bas = terminologie.apprenant_pluriel.toLowerCase();
    const unites_bas = terminologie.unite_pluriel.toLowerCase();

    if (id_role_actif === 'APPRENANT' || id_role_actif === 'PARENT') {
      return [
        t_ui("Comment consulter mes notes, absences et devoirs dans {p0} ?", {
          p0: etablissement_actif.nom_court,
        }),
        t_ui("Comment vérifier ou télécharger un document officiel avec QR code ?"),
        t_ui("Où suivre mon emploi du temps et les actualités de {p0} ?", {
          p0: etablissement_actif.nom_court,
        }),
      ];
    }

    const base = [
      t_ui("Synthèse rapide de {p0} pour mon rôle ({p1})", {
        p0: etablissement_actif.nom_court,
        p1: libelle_role,
      }),
      t_ui("Comment gérer les {p0} et les {p1} sur cet espace ?", {
        p0: apprenants_bas,
        p1: unites_bas,
      }),
    ];

    if (a_permission('finances:voir')) {
      base.push(
        t_ui("Comment suivre les encaissements et relancer les soldes dus en {p0} ?", {
          p0: etablissement_actif.devise_defaut,
        })
      );
    } else if (a_permission('pedagogie:noter') || a_permission('pedagogie:voir')) {
      base.push(
        t_ui("Comment saisir les notes et publier un devoir LMS pour {p0} ?", {
          p0: etablissement_actif.libelle_periode_courante || etablissement_actif.nom_court,
        })
      );
    }

    return base;
  }, [
    a_permission,
    etablissement_actif.devise_defaut,
    etablissement_actif.libelle_periode_courante,
    etablissement_actif.nom_court,
    id_role_actif,
    langue_active,
    libelle_role,
    terminologie.apprenant_pluriel,
    terminologie.unite_pluriel,
  ]);

  const soumettre = async (texte_manuel?: string, depuis_reessai = false) => {
    const contenu = (texte_manuel ?? saisie).trim();
    if (!contenu || chargement) return;
    if (!est_en_ligne) {
      definir_erreur(t_ui("Action impossible hors ligne. Rétablissez la connexion internet puis réessayez."));
      return;
    }

    definir_erreur(null);
    definir_dernier_prompt_echoue(null);
    if (!texte_manuel) definir_saisie('');

    const nouveau_msg_utilisateur: MessageAssistant = {
      id: `usr-${Date.now()}`,
      role: 'user',
      texte: contenu,
      cree_le: new Date().toISOString(),
    };

    const historique_envoi = depuis_reessai
      ? messages
      : [...messages, nouveau_msg_utilisateur];

    if (!depuis_reessai) {
      definir_etat_fil({
        cle: cle_fil,
        messages: historique_envoi,
      });
    }

    definir_chargement(true);
    const id_etab_courant = etablissement_actif.id;
    const cle_envoi = cle_fil;

    try {
      const reponse_ia = await envoyer_message_assistant({
        mode: 'etablissement',
        langue: langue_active,
        messages: historique_envoi.map((m) => ({ role: m.role, texte: m.texte })),
        contexte: {
          etablissement: {
            id: etablissement_actif.id,
            code: etablissement_actif.code,
            nom: etablissement_actif.nom,
            nom_court: etablissement_actif.nom_court,
            type: etablissement_actif.type,
            nom_pays: etablissement_actif.nom_pays,
            devise_defaut: etablissement_actif.devise_defaut,
            annee_academique: etablissement_actif.annee_academique,
            libelle_periode_courante: etablissement_actif.libelle_periode_courante,
            offre_saas: etablissement_actif.offre_saas,
            statut: etablissement_actif.statut ?? 'ACTIF',
          },
          utilisateur: {
            id: utilisateur_actif.id,
            id_role: id_role_actif,
            libelle_role,
          },
          terminologie: {
            apprenants_pluriel: terminologie.apprenant_pluriel,
            unites_pluriel: terminologie.unite_pluriel,
            elements_pluriel: terminologie.contenu_pluriel,
          },
          route_active,
          indicateurs_autorises,
        },
      });

      const nouveau_msg_ia: MessageAssistant = {
        id: `ia-${Date.now()}`,
        role: 'model',
        texte: reponse_ia,
        cree_le: new Date().toISOString(),
      };

      const liste_mise_a_jour = [...historique_envoi, nouveau_msg_ia].slice(-30);
      try {
        localStorage.setItem(cle_envoi, JSON.stringify(liste_mise_a_jour));
      } catch {
        // ignorer
      }

      if (etablissement_actif.id === id_etab_courant) {
        definir_etat_fil({
          cle: cle_envoi,
          messages: liste_mise_a_jour,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t_ui("Impossible de joindre l’assistant de l’établissement.");
      if (etablissement_actif.id === id_etab_courant) {
        definir_erreur(msg);
        definir_dernier_prompt_echoue(contenu);
      }
    } finally {
      definir_chargement(false);
    }
  };

  const reinitialiser = () => {
    definir_etat_fil({ cle: cle_fil, messages: [] });
    definir_erreur(null);
    definir_dernier_prompt_echoue(null);
    try {
      localStorage.removeItem(cle_fil);
    } catch {
      // ignorer
    }
  };

  return (
    <div className="no-print fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-40 flex flex-col items-end gap-3">
      {ouvert && (
        <section
          aria-label={t_ui("Assistant {p0}", { p0: etablissement_actif.nom_court })}
          className="w-[min(calc(100vw-2rem),400px)] h-[min(74vh,540px)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* En-tête dédié exclusivement à l'établissement actif */}
          <header className="px-4 py-3 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-2 border-b border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <LogoEtablissement
                type={etablissement_actif.type}
                code={etablissement_actif.code}
                url_logo={etablissement_actif.url_logo}
                nom={etablissement_actif.nom}
                taille="petit"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-display font-bold truncate">
                    {t_ui("Assistant {p0}", { p0: etablissement_actif.nom_court })}
                  </h2>
                </div>
                <p className="text-[11px] text-slate-300 truncate flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>
                    {t_ui("Exclusif à cet établissement · {p0}", { p0: libelle_role })}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={reinitialiser}
                  title={t_ui("Nouvelle conversation")}
                  aria-label={t_ui("Nouvelle conversation")}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => definir_ouvert(false)}
                title={t_ui("Fermer")}
                aria-label={t_ui("Fermer")}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Fil de conversation isolé par établissement */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed shadow-2xs">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <Bot className={`w-4 h-4 shrink-0 ${jetons_theme.texte_accent}`} />
                <span className="truncate">{etablissement_actif.nom}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {t_ui("Assistant dédié exclusivement à {p0} ({p1} · {p2}). Vos échanges restent cloisonnés à cet établissement et adaptés à votre rôle ({p3}).", {
                  p0: etablissement_actif.nom_court,
                  p1: etablissement_actif.annee_academique || etablissement_actif.code,
                  p2: etablissement_actif.devise_defaut,
                  p3: libelle_role,
                })}
              </p>
            </div>

            {messages.length === 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                  {t_ui("Suggestions pour {p0}", { p0: etablissement_actif.nom_court })}
                </p>
                <div className="flex flex-col gap-1.5">
                  {suggestions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => soumettre(question)}
                      className="text-left text-xs px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    m.role === 'user'
                      ? `${jetons_theme.bouton_principal} rounded-br-sm`
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {m.texte}
                </div>
              </div>
            ))}

            {chargement && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
                  <Loader2 className={`w-3.5 h-3.5 animate-spin ${jetons_theme.texte_accent}`} />
                  <span>{t_ui("Analyse en cours...")}</span>
                </div>
              </div>
            )}

            {erreur && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 p-2.5 text-xs text-red-700 dark:text-red-300 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{erreur}</span>
                </div>
                {dernier_prompt_echoue && (
                  <button
                    type="button"
                    onClick={() => soumettre(dernier_prompt_echoue, true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-[11px] font-semibold text-red-700 dark:text-red-200 hover:bg-red-100/60 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t_ui("Réessayer")}</span>
                  </button>
                )}
              </div>
            )}

            <div ref={fin_fil_ref} />
          </div>

          {/* Zone de saisie */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void soumettre();
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              ref={champ_ref}
              type="text"
              value={saisie}
              onChange={(e) => definir_saisie(e.target.value)}
              placeholder={
                est_en_ligne
                  ? t_ui("Question pour {p0}...", { p0: etablissement_actif.nom_court })
                  : t_ui("Action impossible hors ligne")
              }
              disabled={chargement || !est_en_ligne}
              maxLength={1500}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 border border-transparent focus:border-slate-400 dark:focus:border-slate-600 focus:bg-white dark:focus:bg-slate-950 focus:outline-none transition-colors disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={chargement || !saisie.trim() || !est_en_ligne}
              aria-label={t_ui("Envoyer")}
              title={!est_en_ligne ? t_ui("Action impossible hors ligne") : undefined}
              className={`p-2.5 rounded-xl disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer shrink-0 ${jetons_theme.bouton_principal}`}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Bouton flottant dédié à l'établissement */}
      <button
        type="button"
        onClick={() => definir_ouvert((v) => !v)}
        aria-expanded={ouvert}
        aria-label={t_ui("Assistant {p0}", { p0: etablissement_actif.nom_court })}
        className={`group inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl shadow-xl border border-white/15 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${jetons_theme.bouton_principal} ${jetons_theme.anneau_focus}`}
      >
        <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-black/15">
          {ouvert ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
        </span>
        <span className="text-xs font-semibold tracking-tight max-w-[165px] truncate">
          {t_ui("Assistant {p0}", { p0: etablissement_actif.nom_court })}
        </span>
      </button>
    </div>
  );
};
