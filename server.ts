import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

type LangueAssistant = 'fr' | 'ht' | 'en' | 'es';
type ModeAssistant = 'global' | 'etablissement';

interface MessageEntree {
  role?: unknown;
  texte?: unknown;
}

const LIBELLES_LANGUES: Record<LangueAssistant, string> = {
  fr: 'français',
  ht: 'créole haïtien (Kreyòl ayisyen)',
  en: 'anglais (English)',
  es: 'espagnol (Español)',
};

function nettoyerTexte(valeur: unknown, maxLen = 1800): string {
  if (typeof valeur !== 'string') return '';
  return valeur.replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function nettoyerNombre(valeur: unknown): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null;
}

function construireInstructionGlobale(
  langue: LangueAssistant,
  contexte: Record<string, unknown>
): string {
  const nomPlateforme = nettoyerTexte(contexte.nom_plateforme, 120) || 'Klasik ERP';
  const nbEtablissements = nettoyerNombre(contexte.nombre_etablissements_reseau);
  const deviseActive = nettoyerTexte(contexte.devise_active, 8) || 'USD';
  const tarifs = Array.isArray(contexte.tarifs_forfaits)
    ? contexte.tarifs_forfaits
        .slice(0, 6)
        .map((t) => {
          if (!t || typeof t !== 'object') return '';
          const obj = t as Record<string, unknown>;
          const nom = nettoyerTexte(obj.nom, 40);
          const prix = nettoyerTexte(obj.libelle_prix, 40);
          const quota = nettoyerTexte(obj.libelle_quota, 60);
          return nom ? `- ${nom} : ${prix || '—'} (${quota || '—'})` : '';
        })
        .filter(Boolean)
        .join('\n')
    : '';

  return [
    `Tu es l’Assistant Global officiel de ${nomPlateforme}, flottant exclusivement sur la page d’accueil publique.`,
    `Langue de réponse obligatoire : réponds en ${LIBELLES_LANGUES[langue]}.`,
    `Périmètre strict : tu renseignes uniquement les visiteurs sur la plateforme ${nomPlateforme} (architecture, fonctionnalités, tarification, inscription d’un nouvel établissement, mode démo, vérification QR et dons).`,
    `Confidentialité absolue : tu n’as AUCUN accès aux dossiers d’apprenants, notes, paiements privés, salaires ou données internes d’un établissement précis. Si l’utilisateur demande des données internes d’une école, indique-lui de se connecter à l’espace de son établissement pour utiliser l’assistant dédié à son institution.`,
    `Connaissances clés sur ${nomPlateforme} :`,
    `- 3 modes adaptatifs automatiques : Scolaire (cycles maternelle/primaire/secondaire, bulletins, vie scolaire), École Professionnelle / Centre de Formation (filières métiers, modules pratiques/théoriques, stages), et Université LMD (facultés, crédits ECTS, GPA 4.0, jurys de soutenance, mobilité internationale).`,
    `- Multi-pays & multi-devises : plus de 15 pays + mode Monde libre, 10+ devises (HTG, USD, EUR, CAD, XOF, XAF, GBP, CHF, MAD, BRL), caisse & reçus QR, vérification publique d’authenticité QR, mode PWA hors-ligne pour appel et notes.`,
    `- Sécurité : isolation multi-tenant stricte, contrôle d’accès RBAC (12 rôles), journal d’audit et conformité RGPD.`,
    `- Moyens de paiement SaaS / Dons : Moncash (1 USD = 133,50 HTG), Agent Natcash (1 USD = 135,00 HTG), Sogebank GDS (1 USD = 133,00 HTG), Sogebank US (1 USD = 1,00 USD), Unibank USD (1 USD = 1,00 USD), Unibank GDS (1 USD = 133,00 HTG) et ZELLE USD (1 USD = 1,00 USD).`,
    `- Création autonome en 6 étapes : bouton « Créer mon établissement » (essai 14 jours ou forfait Gratuit 0 $/mois sans carte).`,
    nbEtablissements !== null
      ? `- Établissements actifs sur le réseau vitrine : ${nbEtablissements}.`
      : '',
    `- Devise actuellement affichée sur la page : ${deviseActive}.`,
    tarifs ? `- Catalogue des forfaits affichés :\n${tarifs}` : '',
    `Style de réponse : clair, structuré, concret et concis (3 à 6 phrases ou puces courtes). N’invente jamais de fonctionnalité absente.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function construireInstructionEtablissement(
  langue: LangueAssistant,
  contexte: Record<string, unknown>
): string | null {
  const etabRaw = contexte.etablissement;
  if (!etabRaw || typeof etabRaw !== 'object') return null;
  const etab = etabRaw as Record<string, unknown>;
  const idEtab = nettoyerTexte(etab.id, 64);
  const nomEtab = nettoyerTexte(etab.nom, 160);
  if (!idEtab || !nomEtab) return null;

  const nomCourt = nettoyerTexte(etab.nom_court, 64) || nomEtab;
  const codeEtab = nettoyerTexte(etab.code, 24);
  const typeEtab = nettoyerTexte(etab.type, 24) || 'SCOLAIRE';
  const nomPays = nettoyerTexte(etab.nom_pays, 80);
  const deviseDefaut = nettoyerTexte(etab.devise_defaut, 8) || 'USD';
  const anneeAcademique = nettoyerTexte(etab.annee_academique, 32);
  const periodeCourante = nettoyerTexte(etab.libelle_periode_courante, 80);
  const statutEtab = nettoyerTexte(etab.statut, 24);
  const offreSaas = nettoyerTexte(etab.offre_saas, 32);

  const utilisateurRaw =
    contexte.utilisateur && typeof contexte.utilisateur === 'object'
      ? (contexte.utilisateur as Record<string, unknown>)
      : {};
  const roleActif = nettoyerTexte(utilisateurRaw.libelle_role || utilisateurRaw.id_role, 64);
  const routeActive = nettoyerTexte(contexte.route_active, 64);

  const termeRaw =
    contexte.terminologie && typeof contexte.terminologie === 'object'
      ? (contexte.terminologie as Record<string, unknown>)
      : {};
  const termeApprenants = nettoyerTexte(termeRaw.apprenants_pluriel, 40) || 'apprenants';
  const termeUnites = nettoyerTexte(termeRaw.unites_pluriel, 40) || 'unités';
  const termeElements = nettoyerTexte(termeRaw.elements_pluriel, 40) || 'matières';

  const statsRaw =
    contexte.indicateurs_autorises && typeof contexte.indicateurs_autorises === 'object'
      ? (contexte.indicateurs_autorises as Record<string, unknown>)
      : {};
  const lignesStats: string[] = [];
  const pairesStats: Array<[string, string]> = [
    ['nombre_apprenants', `Nombre total de ${termeApprenants} dans cet établissement`],
    ['nombre_unites', `Nombre de ${termeUnites}`],
    ['nombre_elements', `Nombre de ${termeElements}`],
    ['nombre_enseignants', 'Personnel / enseignants enregistrés'],
    ['nombre_inscriptions', 'Inscriptions enregistrées'],
    ['nombre_devoirs_lms', 'Devoirs LMS publiés'],
    ['nombre_paiements', 'Transactions enregistrées dans cet établissement'],
    ['total_encaisse_formate', 'Total encaissé (rôle autorisé finances)'],
    ['nombre_impayes_ou_retard', `${termeApprenants} avec solde dû / retard`],
    ['nombre_documents_emis', 'Documents officiels émis'],
    ['nombre_incidents_ouverts', 'Incidents de discipline'],
  ];
  for (const [cle, libelle] of pairesStats) {
    const val = statsRaw[cle];
    if (typeof val === 'number' && Number.isFinite(val)) {
      lignesStats.push(`- ${libelle} : ${val}`);
    } else if (typeof val === 'string' && val.trim()) {
      lignesStats.push(`- ${libelle} : ${nettoyerTexte(val, 64)}`);
    }
  }

  return [
    `Tu es l’Assistant exclusif de l’établissement « ${nomEtab} » (${nomCourt}${codeEtab ? ` · code ${codeEtab}` : ''}, ID tenant ${idEtab}).`,
    `Langue de réponse obligatoire : réponds en ${LIBELLES_LANGUES[langue]}.`,
    `Règle d’isolation stricte : tu travailles EXCLUSIVEMENT pour cet établissement (« ${nomEtab} »). Tu ne dois jamais mentionner, comparer ou supposer des données provenant d’un autre établissement.`,
    `Règle de confidentialité RBAC : respecte strictement le rôle actif de l’utilisateur (${roleActif || 'Membre'}). Si une donnée (par ex. finances, paie, audit ou dossiers d’autres apprenants) ne figure pas dans les indicateurs autorisés ci-dessous, explique poliment que ce renseignement dépend des modules et droits d’accès de son rôle sans jamais inventer de chiffre.`,
    `Profil de l’établissement :`,
    `- Mode institutionnel : ${typeEtab} (${termeApprenants}, ${termeUnites}, ${termeElements})`,
    nomPays ? `- Pays : ${nomPays}` : '',
    `- Devise locale : ${deviseDefaut}`,
    anneeAcademique ? `- Année académique : ${anneeAcademique}` : '',
    periodeCourante ? `- Période courante : ${periodeCourante}` : '',
    offreSaas ? `- Offre SaaS : ${offreSaas}` : '',
    statutEtab ? `- Statut : ${statutEtab}` : '',
    routeActive ? `- Écran actuellement ouvert par l’utilisateur : ${routeActive}` : '',
    lignesStats.length > 0
      ? `Indicateurs autorisés en temps réel pour ${nomCourt} :\n${lignesStats.join('\n')}`
      : `Indicateurs autorisés : aucun agrégat chiffré supplémentaire exposé pour ce rôle sur cet écran.`,
    `Aide l’utilisateur avec la terminologie exacte de ${nomCourt} (${termeApprenants}, ${termeUnites}, ${termeElements}), guide-le sur les procédures dans l’espace de travail (modules, formulaires, exports, rôles) et reste concis, précis et actionnable.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function transfererVersProxyBackend(
  cibleProxy: string,
  req: Request,
  res: Response
): void {
  let urlCible: URL;
  try {
    urlCible = new URL(req.originalUrl, cibleProxy);
  } catch {
    res.status(502).json({ detail: 'Configuration VITE_API_PROXY invalide.' });
    return;
  }

  const clientHttp = urlCible.protocol === 'https:' ? https : http;
  const entetes = { ...req.headers, host: urlCible.host };
  const methodesHttpAutorisees = new Set([
    'GET',
    'HEAD',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS',
  ]);
  const methodeProxy = methodesHttpAutorisees.has(req.method.toUpperCase())
    ? req.method.toUpperCase()
    : 'GET';
  const proxyReq = clientHttp.request(
    urlCible,
    {
      method: methodeProxy,
      headers: entetes,
    },
    (proxyRes) => {
      res.status(proxyRes.statusCode || 502);
      for (const [cle, val] of Object.entries(proxyRes.headers)) {
        if (val !== undefined) res.setHeader(cle, val);
      }
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.status(502).json({ detail: 'Impossible de joindre le backend Django configuré.' });
    }
  });

  if (req.body && Object.keys(req.body).length > 0 && req.headers['content-type']?.includes('application/json')) {
    const corpsJson = JSON.stringify(req.body);
    proxyReq.setHeader('content-length', Buffer.byteLength(corpsJson));
    proxyReq.write(corpsJson);
    proxyReq.end();
  } else {
    req.pipe(proxyReq);
  }
}

async function demarrerServeur(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  const gererDiscussionAssistant = async (req: Request, res: Response) => {
    const corps = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const mode = corps.mode as ModeAssistant;
    if (mode !== 'global' && mode !== 'etablissement') {
      res.status(400).json({ detail: 'Mode d’assistant invalide (attendu : global ou etablissement).' });
      return;
    }

    const langueBrute = nettoyerTexte(corps.langue, 8).toLowerCase();
    const langue: LangueAssistant =
      langueBrute === 'ht' || langueBrute === 'en' || langueBrute === 'es' ? langueBrute : 'fr';

    const messagesBruts = Array.isArray(corps.messages) ? (corps.messages as MessageEntree[]) : [];
    const messagesPropres = messagesBruts
      .slice(-18)
      .map((m) => ({
        role: m?.role === 'model' ? ('model' as const) : ('user' as const),
        texte: nettoyerTexte(m?.texte, 1800),
      }))
      .filter((m) => m.texte.length > 0);

    if (
      messagesPropres.length === 0 ||
      messagesPropres[messagesPropres.length - 1].role !== 'user'
    ) {
      res.status(400).json({ detail: 'Veuillez saisir un message avant d’envoyer.' });
      return;
    }

    const contexte =
      corps.contexte && typeof corps.contexte === 'object'
        ? (corps.contexte as Record<string, unknown>)
        : {};

    let systemInstruction: string | null = null;
    if (mode === 'global') {
      systemInstruction = construireInstructionGlobale(langue, contexte);
    } else {
      systemInstruction = construireInstructionEtablissement(langue, contexte);
      if (!systemInstruction) {
        res.status(400).json({
          detail: 'L’assistant d’établissement requiert un établissement actif identifié.',
        });
        return;
      }
    }

    const cleApiGemini = process.env.GEMINI_API_KEY?.trim();
    if (!cleApiGemini) {
      res.status(503).json({
        detail:
          'Le service d’assistant IA n’est pas encore configuré côté serveur (GEMINI_API_KEY manquante).',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: cleApiGemini,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const contents = messagesPropres.map((m) => ({
        role: m.role,
        parts: [{ text: m.texte }],
      }));

      const resultat = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      const texteReponse = resultat.text?.trim();
      if (!texteReponse) {
        res.status(502).json({
          detail: 'L’assistant n’a renvoyé aucune réponse exploitable. Réessayez.',
        });
        return;
      }

      res.json({
        reponse: texteReponse,
        mode,
      });
    } catch (erreur) {
      const msg =
        erreur instanceof Error ? erreur.message : 'Erreur lors de l’appel au modèle IA.';
      console.error('[Assistant Gemini] Erreur serveur :', msg);
      res.status(502).json({
        detail: 'Impossible de joindre l’assistant IA pour le moment. Réessayez dans un instant.',
      });
    }
  };

  app.post('/api/assistant/discuter', gererDiscussionAssistant);
  app.post('/api/assistant/discuter/', gererDiscussionAssistant);

  const cibleProxy = (process.env.VITE_API_PROXY || '').trim().replace(/\/+$/, '');
  if (cibleProxy) {
    app.use('/api', (req, res) => {
      const routeCreation = /^\/api\/etablissements\/creer-complet\/?$/.test(req.originalUrl.split('?')[0]);
      const routePaiementSaas =
        /^\/api\/etablissements\/[^/]+\/(?:confirmer-paiement-saas|creer-session-paiement-en-ligne)\/?$/.test(
          req.originalUrl.split('?')[0]
        );
      if (req.method === 'POST' && (routeCreation || routePaiementSaas)) {
        const cle = req.get('Idempotency-Key') ?? '';
        if (!/^[\x21-\x7E]{1,128}$/.test(cle)) {
          res.status(400).json({
            detail: 'Un en-tête Idempotency-Key valide est requis pour cette opération.',
          });
          return;
        }
      }
      transfererVersProxyBackend(cibleProxy, req, res);
    });
  }

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const estProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';

  if (!estProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Serveur Klasik ERP actif sur http://0.0.0.0:${port}`);
  });
}

demarrerServeur().catch((err) => {
  console.error('Échec du démarrage du serveur :', err);
  process.exit(1);
});
