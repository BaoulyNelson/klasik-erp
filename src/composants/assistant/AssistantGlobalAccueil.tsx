import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Building2,
  CreditCard,
  Heart,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { obtenir_catalogue_forfaits_localise } from '../../configuration/forfaits_saas';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import {
  envoyer_message_assistant,
  MessageAssistant,
} from '../../services/service_assistant';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

const CLE_STOCKAGE_GLOBAL = 'klasik_assistant_global_v1';

function charger_messages_globaux(): MessageAssistant[] {
  try {
    const brut = sessionStorage.getItem(CLE_STOCKAGE_GLOBAL);
    if (!brut) return [];
    const liste = JSON.parse(brut);
    return Array.isArray(liste) ? liste.slice(-24) : [];
  } catch {
    return [];
  }
}

export const AssistantGlobalAccueil: React.FC = () => {
  utiliserTraduction();
  const {
    configuration_plateforme,
    etablissements,
    devise_active,
    langue_active,
    definir_modale_nouvel_etablissement_ouverte,
    definir_modale_don_ouverte,
  } = utiliserErp();

  const [ouvert, definir_ouvert] = useState(false);
  const est_en_ligne = useOnlineStatus();
  const [messages, definir_messages] = useState<MessageAssistant[]>(charger_messages_globaux);
  const [saisie, definir_saisie] = useState('');
  const [chargement, definir_chargement] = useState(false);
  const [erreur, definir_erreur] = useState<string | null>(null);
  const [dernier_prompt_echoue, definir_dernier_prompt_echoue] = useState<string | null>(null);

  const fin_fil_ref = useRef<HTMLDivElement | null>(null);
  const champ_ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CLE_STOCKAGE_GLOBAL, JSON.stringify(messages.slice(-24)));
    } catch {
      // ignorer si quota saturé
    }
  }, [messages]);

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

  const catalogue_forfaits = useMemo(
    () =>
      obtenir_catalogue_forfaits_localise(
        langue_active,
        configuration_plateforme.tarifs_forfaits_usd,
        devise_active
      ),
    [configuration_plateforme.tarifs_forfaits_usd, devise_active, langue_active]
  );

  const suggestions = useMemo(
    () => [
      t_ui("Comparer les 3 modes (Scolaire, Pro, Université)"),
      t_ui("Quels sont les forfaits SaaS et les 7 moyens de paiement ?"),
      t_ui("Comment créer mon établissement en 6 étapes ?"),
      t_ui("Comment fonctionne le mode hors-ligne et la vérification QR ?"),
    ],
    [langue_active]
  );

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
      definir_messages(historique_envoi);
    }
    definir_chargement(true);

    try {
      const reponse_ia = await envoyer_message_assistant({
        mode: 'global',
        langue: langue_active,
        messages: historique_envoi.map((m) => ({ role: m.role, texte: m.texte })),
        contexte: {
          nom_plateforme: configuration_plateforme.nom_plateforme,
          nombre_etablissements_reseau: etablissements.length,
          devise_active,
          tarifs_forfaits: catalogue_forfaits.map((f) => ({
            nom: f.nom,
            libelle_prix: f.libelle_prix,
            libelle_quota: f.libelle_quota,
          })),
        },
      });

      definir_messages((prev) => [
        ...prev,
        {
          id: `ia-${Date.now()}`,
          role: 'model',
          texte: reponse_ia,
          cree_le: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : t_ui("Impossible de joindre l’assistant pour le moment.");
      definir_erreur(msg);
      definir_dernier_prompt_echoue(contenu);
    } finally {
      definir_chargement(false);
    }
  };

  const reinitialiser = () => {
    definir_messages([]);
    definir_erreur(null);
    definir_dernier_prompt_echoue(null);
    try {
      sessionStorage.removeItem(CLE_STOCKAGE_GLOBAL);
    } catch {
      // ignorer
    }
  };

  const aller_vers_section = (id_section: string) => {
    const el = document.getElementById(id_section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
      definir_ouvert(false);
    }
  };

  return (
    <div className="no-print fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
      {ouvert && (
        <section
          aria-label={t_ui("Assistant Global {p0}", { p0: configuration_plateforme.nom_plateforme })}
          className="w-[min(calc(100vw-2rem),400px)] h-[min(78vh,560px)] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* En-tête Global */}
          <header className="px-4 py-3 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between gap-2 border-b border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-display font-bold truncate">
                    {t_ui("Assistant Global")}
                  </h2>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-[10px] font-semibold text-indigo-200 shrink-0">
                    {configuration_plateforme.nom_plateforme}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 truncate flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>{t_ui("Guide public · Sans accès aux données privées")}</span>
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

          {/* Fil de discussion */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50/70 dark:bg-slate-950/50">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed shadow-2xs">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 mb-1">
                <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  {t_ui("Bienvenue sur l’Assistant Global {p0}", {
                    p0: configuration_plateforme.nom_plateforme,
                  })}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {t_ui("Posez vos questions sur les 3 modes (Scolaire, Formation Pro, Université LMD), les forfaits SaaS, les 7 canaux de paiement ou le déploiement de votre établissement.")}
              </p>
            </div>

            {messages.length === 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-0.5">
                  {t_ui("Questions fréquentes")}
                </p>
                <div className="flex flex-col gap-1.5">
                  {suggestions.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => soumettre(question)}
                      className="text-left text-xs px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors cursor-pointer"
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
                      ? 'bg-indigo-600 text-white rounded-br-sm'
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
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                  <span>{t_ui("Rédaction de la réponse...")}</span>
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

          {/* Raccourcis d'action accueil */}
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                definir_ouvert(false);
                definir_modale_nouvel_etablissement_ouverte(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/70 transition-colors cursor-pointer"
            >
              <Building2 className="w-3 h-3" />
              <span>{t_ui("Créer mon école")}</span>
            </button>
            <button
              type="button"
              onClick={() => aller_vers_section('tarifs')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <CreditCard className="w-3 h-3" />
              <span>{t_ui("Voir les tarifs")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                definir_ouvert(false);
                definir_modale_don_ouverte(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/80 dark:border-rose-800/70 transition-colors cursor-pointer"
            >
              <Heart className="w-3 h-3" />
              <span>{t_ui("Faire un don")}</span>
            </button>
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
                  ? t_ui("Poser une question sur la plateforme...")
                  : t_ui("Action impossible hors ligne")
              }
              disabled={chargement || !est_en_ligne}
              maxLength={1500}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 border border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-950 focus:outline-none transition-colors disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={chargement || !saisie.trim() || !est_en_ligne}
              aria-label={t_ui("Envoyer")}
              title={!est_en_ligne ? t_ui("Action impossible hors ligne") : undefined}
              className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:pointer-events-none text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}

      {/* Bouton flottant d'ouverture */}
      <button
        type="button"
        onClick={() => definir_ouvert((v) => !v)}
        aria-expanded={ouvert}
        aria-label={t_ui("Assistant Global")}
        className="group inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900 hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white shadow-xl shadow-slate-900/20 border border-slate-700/60 dark:border-indigo-400/40 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      >
        <span className="relative flex items-center justify-center w-6 h-6 rounded-lg bg-white/15">
          {ouvert ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
          {!ouvert && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-900 dark:ring-indigo-600" />
          )}
        </span>
        <span className="text-xs font-semibold tracking-tight">
          {t_ui("Assistant Global")}
        </span>
      </button>
    </div>
  );
};
