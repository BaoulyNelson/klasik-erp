import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  FileBadge2,
  Loader2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import { utiliserErp } from '../../contexte/ContexteErp';
import { ResultatVerificationDocumentPublic } from '../../modeles/erp';
import {
  ErreurApiDjango,
  est_mode_backend_actif,
  verifier_document_public_api,
} from '../../services/client_api_django';
import { formater_date_fr } from '../../services/service_donnees';
import { Bouton } from '../interface/Bouton';
import { LogoPlateforme } from '../interface/LogoPlateforme';

export const VueVerificationPublique: React.FC = () => {
  utiliserTraduction();
  const {
    configuration_plateforme,
    empreinte_verification_publique,
    fermer_verification_publique,
    etablissements,
    tous_les_documents,
  } = utiliserErp();

  const [code_saisi, definir_code_saisi] = useState(empreinte_verification_publique || '');
  const [chargement, definir_chargement] = useState(false);
  const [erreur, definir_erreur] = useState<string | null>(null);
  const [resultat, definir_resultat] = useState<ResultatVerificationDocumentPublic | null>(null);
  const [recherche_soumise, definir_recherche_soumise] = useState(
    Boolean(empreinte_verification_publique?.trim())
  );

  const executer_verification = async (valeur: string) => {
    const cible = valeur.trim();
    if (!cible) return;
    definir_chargement(true);
    definir_erreur(null);
    definir_recherche_soumise(true);
    try {
      if (est_mode_backend_actif()) {
        const res = await verifier_document_public_api(cible);
        definir_resultat(res);
      } else {
        const q = cible.toLowerCase();
        const doc = tous_les_documents.find(
          (d) =>
            d.empreinte_verification.toLowerCase() === q ||
            d.numero_document.toLowerCase() === q
        );
        if (!doc) {
          definir_resultat({
            valide: false,
            numero_document: '',
            type_document: '',
            emis_le: '',
            etablissement: '',
            autorite_tutelle: '',
          });
        } else {
          const etab = etablissements.find((e) => e.id === doc.id_etablissement);
          definir_resultat({
            valide: true,
            numero_document: doc.numero_document,
            type_document: doc.type_document,
            emis_le: doc.emis_le,
            etablissement: etab?.nom ?? '',
            autorite_tutelle: etab?.autorite_tutelle ?? '',
            verifications_totales: 1,
          });
        }
      }
    } catch (err) {
      if (err instanceof ErreurApiDjango && err.statut === 404) {
        definir_erreur(null);
        definir_resultat({
          valide: false,
          numero_document: '',
          type_document: '',
          emis_le: '',
          etablissement: '',
          autorite_tutelle: '',
        });
      } else {
        definir_erreur(
          err instanceof Error
            ? err.message
            : t_ui("Vérification temporairement indisponible. Réessayez dans un instant.")
        );
        definir_resultat(null);
      }
    } finally {
      definir_chargement(false);
    }
  };

  useEffect(() => {
    if (empreinte_verification_publique?.trim()) {
      definir_code_saisi(empreinte_verification_publique);
      void executer_verification(empreinte_verification_publique);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empreinte_verification_publique]);

  const gerer_soumission = (evenement: React.FormEvent) => {
    evenement.preventDefault();
    void executer_verification(code_saisi);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LogoPlateforme configuration={configuration_plateforme} taille="petit" />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate">
                {configuration_plateforme.nom_plateforme}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {t_ui("Portail public de certification QR")}
              </div>
            </div>
          </div>

          <Bouton variante="secondaire" taille="sm" onClick={fermer_verification_publique}>
            <ArrowLeft className="w-4 h-4" />
            <span>{t_ui("Retour à l’accueil")}</span>
          </Bouton>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-slate-900 dark:text-slate-100">
                {t_ui("Vérification officielle de document QR")}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {t_ui("Saisissez l’empreinte QR ou le numéro figurant sur un diplôme, certificat, attestation ou relevé émis par un établissement hébergé. Aucune donnée personnelle sensible n’est exposée publiquement.")}
              </p>
            </div>
          </div>

          <form onSubmit={gerer_soumission} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={code_saisi}
                onChange={(e) => definir_code_saisi(e.target.value)}
                placeholder={t_ui("Empreinte QR ou numéro (ex. SN-ISPD-31F8C2)...")}
                className="w-full pl-9 pr-3 py-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <Bouton
              type="submit"
              variante="principal"
              disabled={chargement || !code_saisi.trim()}
              className="shrink-0"
            >
              {chargement ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>{t_ui("Vérifier")}</span>
            </Bouton>
          </form>

          {erreur && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{erreur}</span>
            </div>
          )}

          {!chargement && !erreur && recherche_soumise && resultat && (
            resultat.valide ? (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-display font-bold text-emerald-900 dark:text-emerald-200">
                      {t_ui("Document authentique certifié")}
                    </div>
                    <div className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {t_ui("L’empreinte cryptographique correspond à un acte officiel enregistré.")}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-900/60 text-xs">
                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 p-3">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <FileBadge2 className="w-3.5 h-3.5" />
                      <span>{t_ui("Numéro & Nature")}</span>
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {resultat.numero_document}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {resultat.type_document}
                    </div>
                  </div>

                  <div className="rounded-lg bg-white/80 dark:bg-slate-900/70 p-3">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{t_ui("Date d’émission")}</span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {resultat.emis_le ? formater_date_fr(resultat.emis_le) : '—'}
                    </div>
                    {typeof resultat.verifications_totales === 'number' && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {t_ui("{p0} vérification(s) enregistrée(s)", {
                          p0: resultat.verifications_totales,
                        })}
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2 rounded-lg bg-white/80 dark:bg-slate-900/70 p-3">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{t_ui("Établissement émetteur & Tutelle")}</span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                      {resultat.etablissement}
                    </div>
                    {resultat.autorite_tutelle && (
                      <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                        {resultat.autorite_tutelle}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/25 p-5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-display font-bold text-sm text-amber-900 dark:text-amber-200">
                    {t_ui("Aucun document officiel trouvé")}
                  </div>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                    {t_ui("Vérifiez que l’empreinte saisie correspond exactement au code imprimé sous le QR code du document.")}
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      </main>
    </div>
  );
};
