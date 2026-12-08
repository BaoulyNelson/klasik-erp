import React, { useId, useRef } from 'react';
import { Camera, Maximize2, X } from 'lucide-react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';
import {
  Apprenant,
  ConfigurationEtablissement,
  UniteAcademique,
} from '../../modeles/erp';
import { traiter_image_logo } from '../../utilitaires/image_logo';
import { CodeQrSvg } from './CodeQrSvg';

interface ProprietesCarteIdentiteAcademique {
  etablissement: ConfigurationEtablissement;
  apprenant: Apprenant;
  unite?: UniteAcademique;
  face?: 'recto' | 'verso';
  contenu_qr?: string;
  sur_maj_photo?: (url_photo: string | undefined) => void;
  sur_erreur_photo?: (message: string) => void;
  sur_ouvrir_apercu?: () => void;
  classe_conteneur?: string;
}

function obtenir_libelle_type_carte(type: ConfigurationEtablissement['type']): string {
  switch (type) {
    case 'UNIVERSITE':
      return t_ui('CARTE ÉTUDIANT');
    case 'SCOLAIRE':
      return t_ui('CARTE SCOLAIRE');
    case 'PRO':
      return t_ui('CARTE STAGIAIRE');
  }
}

function obtenir_style_statut(statut: Apprenant['statut']): {
  libelle: string;
  classes: string;
} {
  switch (statut) {
    case 'ACTIF':
      return {
        libelle: t_ui('Actif'),
        classes: 'bg-emerald-600 text-white',
      };
    case 'EN_STAGE':
      return {
        libelle: t_ui('En stage'),
        classes: 'bg-sky-700 text-white',
      };
    case 'DIPLOME':
      return {
        libelle: t_ui('Diplômé'),
        classes: 'bg-indigo-700 text-white',
      };
    case 'REDOUBLANT':
      return {
        libelle: t_ui('Redoublant'),
        classes: 'bg-amber-600 text-white',
      };
    case 'SUSPENDU':
      return {
        libelle: t_ui('Suspendu'),
        classes: 'bg-red-600 text-white',
      };
  }
}

export const CarteIdentiteAcademique: React.FC<ProprietesCarteIdentiteAcademique> = ({
  etablissement,
  apprenant,
  unite,
  face = 'recto',
  contenu_qr,
  sur_maj_photo,
  sur_erreur_photo,
  sur_ouvrir_apercu,
  classe_conteneur = '',
}) => {
  utiliserTraduction();
  const uid = useId().replace(/:/g, '');
  const ref_input_photo = useRef<HTMLInputElement>(null);

  const code_monogramme = (etablissement.code || 'ETB').slice(0, 4).toUpperCase();
  const initiales_apprenant = `${apprenant.prenom?.[0] ?? ''}${apprenant.nom?.[0] ?? ''}`.toUpperCase();
  const qr_effectif =
    contenu_qr ??
    `KLASIK|${etablissement.code}|${apprenant.matricule}|${etablissement.annee_academique}`;
  const statut_info = obtenir_style_statut(apprenant.statut);
  const tuteur_urgence =
    apprenant.tuteurs?.find((t) => t.est_contact_urgence) ?? apprenant.tuteurs?.[0];

  const couleur_primaire =
    etablissement.type === 'PRO'
      ? '#1E293B'
      : etablissement.type === 'SCOLAIRE'
        ? '#16375B'
        : '#143354';

  const gerer_fichier_photo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier || !sur_maj_photo) return;
    try {
      const url_donnees = await traiter_image_logo(fichier, 384);
      sur_maj_photo(url_donnees);
    } catch (erreur) {
      if (sur_erreur_photo) {
        sur_erreur_photo(
          erreur instanceof Error ? erreur.message : t_ui('Impossible de charger cette photo')
        );
      }
    } finally {
      if (ref_input_photo.current) ref_input_photo.current.value = '';
    }
  };

  if (face === 'verso') {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-[#FAFBFD] to-[#EEF2F7] text-slate-900 border border-slate-300/90 shadow-[0_10px_28px_-8px_rgba(15,23,42,0.16),0_2px_6px_-2px_rgba(15,23,42,0.06)] print:shadow-none print:border-slate-400 print:break-inside-avoid select-none flex flex-col justify-between min-h-[260px] ${classe_conteneur}`}
      >
        {/* Fond guilloché de sécurité */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern
              id={`wm-back-${uid}`}
              width="110"
              height="90"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-16)"
            >
              <path
                d="M55 14 L74 21 V42 C74 56 64 66 55 71 C46 66 36 56 36 42 V21 Z"
                fill="none"
                stroke="#143354"
                strokeWidth="1.4"
                opacity="0.05"
              />
              <text
                x="55"
                y="45"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#143354"
                opacity="0.05"
              >
                {code_monogramme}
              </text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#wm-back-${uid})`} />
        </svg>

        {/* Fente porte-badge */}
        <div className="relative z-10 pt-2.5 flex justify-center">
          <div
            className="w-12 h-2.5 rounded-full bg-slate-200/90 border border-slate-300 shadow-[inset_0_1.5px_2.5px_rgba(15,23,42,0.22)]"
            aria-hidden="true"
          />
        </div>

        {/* Bande magnétique / piste de contrôle */}
        <div className="relative z-10 mt-2 bg-slate-900 text-slate-200 px-4 py-1.5 flex items-center justify-between text-[10px] font-mono tracking-wider">
          <span>
            {etablissement.code} · {apprenant.matricule}
          </span>
          <span>{etablissement.annee_academique}</span>
        </div>

        {/* Corps Verso */}
        <div className="relative z-10 px-4 py-3 grid grid-cols-12 gap-3 items-center flex-1">
          <div className="col-span-8 space-y-1.5 text-[10.5px] leading-snug text-slate-700 min-w-0">
            <div>
              <div className="font-display font-bold text-[#143354] text-xs truncate">
                {etablissement.nom}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {etablissement.adresse} · {etablissement.ville}
              </div>
              <div className="text-[10px] font-mono text-slate-600 truncate">
                {etablissement.telephone} · {etablissement.courriel}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/80 text-[10px]">
              <div>
                <span className="text-slate-400">{t_ui('Autorité de tutelle')} : </span>
                <span className="font-semibold text-slate-800">
                  {etablissement.autorite_tutelle}
                </span>
              </div>
              <div>
                <span className="text-slate-400">{t_ui('Né(e) le')} : </span>
                <span className="font-mono font-semibold text-slate-800">
                  {apprenant.date_naissance}
                </span>
              </div>
            </div>

            {tuteur_urgence && (
              <div className="text-[10px] text-slate-600 truncate">
                <span className="text-slate-400">{t_ui('Contact d’urgence')} : </span>
                <span className="font-semibold text-slate-800">
                  {tuteur_urgence.nom_complet} ({tuteur_urgence.telephone})
                </span>
              </div>
            )}

            <p className="text-[9.5px] italic text-slate-500 pt-1 border-t border-slate-200/70">
              {t_ui('En cas de perte, prière de retourner cette carte au secrétariat de l’établissement.')}
            </p>
          </div>

          <div className="col-span-4 flex flex-col items-center justify-center gap-1.5">
            <CodeQrSvg valeur={qr_effectif} taille={72} />
            <span className="text-[9px] font-mono text-slate-500 text-center leading-tight">
              {t_ui('Vérification numérique authentique')}
            </span>
          </div>
        </div>

        {/* Pied de signature officiel */}
        <div className="relative z-10 px-4 py-2 bg-[#E9EFF5]/85 border-t border-slate-200/90 flex items-center justify-between gap-2 text-[9.5px]">
          <span className="text-slate-600">
            {t_ui('Valable pour l’année académique')}{' '}
            <strong className="font-mono text-slate-800">{etablissement.annee_academique}</strong>
          </span>
          <span className="font-semibold text-[#143354] truncate">
            {etablissement.titre_direction} · {etablissement.nom_direction}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-[#FAFBFD] to-[#EEF2F7] text-slate-900 border border-slate-300/90 shadow-[0_10px_28px_-8px_rgba(15,23,42,0.16),0_2px_6px_-2px_rgba(15,23,42,0.06)] print:shadow-none print:border-slate-400 print:break-inside-avoid select-none flex flex-col justify-between min-h-[260px] ${classe_conteneur}`}
    >
      {/* Motifs de sécurité : vagues guillochées + filigranes blason */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={`wm-${uid}`}
            width="112"
            height="92"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-14)"
          >
            <path
              d="M56 12 L75 19 V40 C75 54 65 65 56 70 C47 65 37 54 37 40 V19 Z"
              fill="none"
              stroke={couleur_primaire}
              strokeWidth="1.4"
              opacity="0.055"
            />
            <path
              d="M44 43 Q56 39 68 43 M44 49 Q56 45 68 49"
              fill="none"
              stroke={couleur_primaire}
              strokeWidth="1.1"
              opacity="0.045"
            />
            <text
              x="56"
              y="33"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={couleur_primaire}
              opacity="0.055"
            >
              {code_monogramme.slice(0, 3)}
            </text>
          </pattern>
        </defs>
        <rect x="38%" y="0" width="62%" height="100%" fill={`url(#wm-${uid})`} />
        <path
          d="M 140 250 Q 260 200 430 230 T 560 175"
          fill="none"
          stroke={couleur_primaire}
          strokeWidth="0.9"
          opacity="0.08"
        />
        <path
          d="M 160 262 Q 280 212 440 242 T 560 190"
          fill="none"
          stroke={couleur_primaire}
          strokeWidth="0.9"
          opacity="0.06"
        />
        <path
          d="M 180 274 Q 300 224 450 254 T 560 205"
          fill="none"
          stroke={couleur_primaire}
          strokeWidth="0.9"
          opacity="0.05"
        />
      </svg>

      {/* Fente supérieure pour cordon / lanière + bouton agrandir discret */}
      <div className="relative z-10 pt-2.5 pb-1 px-3.5 flex items-center justify-between">
        <div className="w-7" aria-hidden="true" />
        <div
          className="w-12 h-2.5 rounded-full bg-slate-200/90 border border-slate-300 shadow-[inset_0_1.5px_2.5px_rgba(15,23,42,0.22)]"
          aria-hidden="true"
        />
        {sur_ouvrir_apercu ? (
          <button
            type="button"
            onClick={sur_ouvrir_apercu}
            title={t_ui('Aperçu officiel')}
            aria-label={t_ui('Aperçu officiel')}
            className="no-print w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="w-7" aria-hidden="true" />
        )}
      </div>

      {/* Bandeau institutionnel officiel */}
      <div className="relative z-10 bg-[#E6EDF4]/95 border-y border-slate-200/90 px-4 py-2 flex items-center gap-3">
        {/* Blason / Écusson académique */}
        <div className="relative shrink-0 -my-3">
          {etablissement.url_logo ? (
            <div className="w-[62px] h-[64px] rounded-xl bg-white border-2 border-[#16375B] shadow-sm flex flex-col items-center justify-between p-1 overflow-hidden">
              <img
                src={etablissement.url_logo}
                alt={t_ui('Logo {p0}', { p0: etablissement.nom })}
                className="w-9 h-9 object-contain my-auto"
              />
              <div className="w-full bg-[#16375B] text-white text-[7px] font-bold text-center py-0.5 rounded-xs truncate px-0.5">
                {etablissement.nom_court}
              </div>
            </div>
          ) : (
            <svg
              viewBox="0 0 84 82"
              className="w-[66px] h-[64px] drop-shadow-xs"
              aria-hidden="true"
            >
              {/* Couronne de laurier gauche & droite */}
              <g fill="none" stroke={couleur_primaire} strokeWidth="2.1" strokeLinecap="round">
                <path d="M18 54 C10 42 10 24 18 14" />
                <path d="M66 54 C74 42 74 24 66 14" />
              </g>
              <g fill={couleur_primaire}>
                <ellipse cx="13" cy="46" rx="3.4" ry="1.8" transform="rotate(-35 13 46)" />
                <ellipse cx="11" cy="36" rx="3.4" ry="1.8" transform="rotate(-20 11 36)" />
                <ellipse cx="12" cy="26" rx="3.4" ry="1.8" transform="rotate(-5 12 26)" />
                <ellipse cx="16" cy="17" rx="3.2" ry="1.7" transform="rotate(15 16 17)" />
                <ellipse cx="71" cy="46" rx="3.4" ry="1.8" transform="rotate(35 71 46)" />
                <ellipse cx="73" cy="36" rx="3.4" ry="1.8" transform="rotate(20 73 36)" />
                <ellipse cx="72" cy="26" rx="3.4" ry="1.8" transform="rotate(5 72 26)" />
                <ellipse cx="68" cy="17" rx="3.2" ry="1.7" transform="rotate(-15 68 17)" />
              </g>
              {/* Écusson central */}
              <path
                d="M23 12 H61 V39 C61 52 51 61 42 66 C33 61 23 52 23 39 Z"
                fill="#FFFFFF"
                stroke={couleur_primaire}
                strokeWidth="2.4"
              />
              <path
                d="M26.5 15.5 H57.5 V38.5 C57.5 49 49.5 56.5 42 60.8 C34.5 56.5 26.5 49 26.5 38.5 Z"
                fill={couleur_primaire}
              />
              <text
                x="42"
                y="32"
                textAnchor="middle"
                fontSize="13"
                fontWeight="800"
                letterSpacing="0.5"
                fill="#FFFFFF"
              >
                {code_monogramme.slice(0, 3)}
              </text>
              {/* Livre ouvert académique */}
              <path
                d="M31 39 C35 37 39 38 42 40 C45 38 49 37 53 39 V51 C49 49 45 50 42 52 C39 50 35 49 31 51 Z"
                fill="#FFFFFF"
              />
              <line x1="42" y1="40" x2="42" y2="52" stroke={couleur_primaire} strokeWidth="1.2" />
              {/* Ruban du nom court */}
              <path
                d="M12 61 Q42 70 72 61 L69 72 Q42 80 15 72 Z"
                fill={couleur_primaire}
                stroke="#FFFFFF"
                strokeWidth="1"
              />
              <text
                x="42"
                y="70.5"
                textAnchor="middle"
                fontSize="7.4"
                fontWeight="700"
                fill="#FFFFFF"
              >
                {etablissement.nom_court.slice(0, 14)}
              </text>
            </svg>
          )}
        </div>

        {/* Titres de l'établissement */}
        <div className="min-w-0 flex-1 pl-1">
          <div className="text-base sm:text-[18px] font-display font-extrabold tracking-tight text-[#143354] leading-tight truncate">
            {etablissement.nom_court}
          </div>
          <div className="text-[11px] font-medium text-slate-700 leading-snug truncate">
            {etablissement.nom}
          </div>
        </div>
      </div>

      {/* Corps principal : Photo + QR à gauche | Identité & Hologramme à droite */}
      <div className="relative z-10 px-4 pt-3 pb-3.5 flex gap-3.5 sm:gap-4 items-stretch flex-1">
        {/* Colonne gauche : Cadre Photo + Mini QR */}
        <div className="w-[88px] sm:w-[98px] shrink-0 flex flex-col justify-between gap-2.5">
          <div className="relative aspect-[4/4.75] w-full rounded-xl bg-slate-100 border border-slate-300/90 p-0.5 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)] overflow-hidden group">
            {apprenant.url_photo ? (
              <img
                src={apprenant.url_photo}
                alt={`${apprenant.prenom} ${apprenant.nom}`}
                className="w-full h-full object-cover rounded-[9px]"
              />
            ) : (
              <div className="w-full h-full rounded-[9px] bg-gradient-to-b from-slate-100 to-slate-200/90 flex flex-col items-center justify-end relative overflow-hidden">
                <svg
                  viewBox="0 0 80 95"
                  className="w-full h-full text-slate-400/85"
                  aria-hidden="true"
                >
                  <circle cx="40" cy="34" r="15" fill="currentColor" />
                  <path
                    d="M14 88 C14 66 26 56 40 56 C54 56 66 66 66 88 Z"
                    fill="currentColor"
                  />
                </svg>
                <span className="absolute top-1.5 right-1.5 text-[9px] font-mono font-bold text-slate-500/90">
                  {initiales_apprenant}
                </span>
              </div>
            )}

            {sur_maj_photo && (
              <>
                <input
                  ref={ref_input_photo}
                  type="file"
                  accept="image/*"
                  onChange={gerer_fichier_photo}
                  className="hidden"
                />
                <div className="no-print absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => ref_input_photo.current?.click()}
                    title={apprenant.url_photo ? t_ui('Changer photo') : t_ui('Importer photo')}
                    className="px-1.5 py-1 rounded-md bg-slate-900/85 text-white text-[9.5px] font-medium inline-flex items-center gap-1 shadow-xs hover:bg-slate-900 cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{apprenant.url_photo ? t_ui('Changer photo') : t_ui('Importer photo')}</span>
                  </button>
                  {apprenant.url_photo && (
                    <button
                      type="button"
                      onClick={() => sur_maj_photo(undefined)}
                      title={t_ui('Retirer photo')}
                      aria-label={t_ui('Retirer photo')}
                      className="p-1 rounded-md bg-red-600/90 text-white shadow-xs hover:bg-red-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <CodeQrSvg valeur={qr_effectif} taille={40} />
            <div className="min-w-0 text-[9px] leading-tight text-slate-700">
              <div className="font-mono font-bold truncate">{etablissement.code}</div>
              <div className="text-slate-500 font-medium leading-tight">
                {t_ui('Carte Officielle')}
              </div>
            </div>
          </div>
        </div>

        {/* Colonne droite : Type document, Statut, Titulaire, Filière, Hologramme */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          {/* Ligne supérieure : CARTE ÉTUDIANT · 2026–2027 + Badge Statut */}
          <div className="flex items-start justify-between gap-2">
            <div className="text-[10.5px] sm:text-[11px] font-display font-bold tracking-wide text-[#143354] uppercase leading-tight pt-0.5">
              {obtenir_libelle_type_carte(etablissement.type)} · {etablissement.annee_academique}
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-md text-[9.5px] font-display font-bold tracking-wide uppercase whitespace-nowrap ${statut_info.classes}`}
            >
              {statut_info.libelle}
            </span>
          </div>

          {/* Identité & Programme */}
          <div className="my-auto py-1.5 min-w-0">
            <div className="text-lg sm:text-[19px] font-display font-extrabold text-slate-950 leading-tight truncate">
              {apprenant.prenom} {apprenant.nom}
            </div>
            <div className="text-xs font-mono font-semibold text-slate-700 mt-0.5 tabular-nums">
              {apprenant.matricule}
            </div>
            <div className="text-xs font-medium text-slate-800 mt-1.5 leading-snug line-clamp-2">
              {unite?.nom ?? apprenant.libelle_niveau}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5 truncate">
              {t_ui('Niveau :')} {apprenant.libelle_niveau}
            </div>
          </div>

          {/* Pied droit : Sceau d'autorité + Pastille Holographique */}
          <div className="flex items-end justify-between gap-2 pt-1">
            <div className="min-w-0 text-[9.5px] leading-tight text-slate-500">
              <div className="truncate font-medium text-slate-600">
                {etablissement.autorite_tutelle}
              </div>
              <div className="font-mono text-[9px] text-slate-400 truncate">
                {etablissement.code_sceau}
              </div>
            </div>

            {/* Sceau holographique irisé de sécurité */}
            <svg
              viewBox="0 0 56 56"
              className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-xl shadow-xs border border-white/90"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`holo-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#BAE6FD" />
                  <stop offset="30%" stopColor="#DDD6FE" />
                  <stop offset="60%" stopColor="#FBCFE8" />
                  <stop offset="85%" stopColor="#A7F3D0" />
                  <stop offset="100%" stopColor="#E0F2FE" />
                </linearGradient>
                <linearGradient id={`sheen-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
                </linearGradient>
              </defs>
              <rect width="56" height="56" rx="11" fill={`url(#holo-${uid})`} />
              <path d="M-8 38 L38 -8 L52 -8 L-8 52 Z" fill={`url(#sheen-${uid})`} />
              <path
                d="M14 11 H42 V28 C42 37 35 43 28 46 C21 43 14 37 14 28 Z"
                fill="rgba(255,255,255,0.38)"
                stroke="#475569"
                strokeOpacity="0.55"
                strokeWidth="1.4"
              />
              <text
                x="28"
                y="24.5"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill="#334155"
                opacity="0.82"
              >
                {code_monogramme.slice(0, 3)}
              </text>
              <path
                d="M21 29 C23.5 27.5 26 28 28 29.5 C30 28 32.5 27.5 35 29 V36.5 C32.5 35.5 30 36 28 37.5 C26 36 23.5 35.5 21 36.5 Z"
                fill="#475569"
                opacity="0.5"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
