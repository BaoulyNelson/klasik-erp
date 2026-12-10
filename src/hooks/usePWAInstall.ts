import { useCallback, useEffect, useState } from 'react';

export interface EvenementInstallationPwa extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const CLE_REFUS_BANNIERE_PWA = 'klasik_pwa_install_snooze_until';
const DUREE_REPORT_MS = 7 * 24 * 60 * 60 * 1000;

interface EtatPwaPartage {
  invite_differee: EvenementInstallationPwa | null;
  est_installe: boolean;
  est_ios: boolean;
  est_installation_manuelle: boolean;
  banniere_reportee: boolean;
}

function detecter_mode_autonome(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detecter_ios(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const est_appareil_apple = /iphone|ipad|ipod/.test(ua);
  const est_ipad_os =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  return est_appareil_apple || est_ipad_os;
}

function detecter_installation_manuelle(): boolean {
  if (typeof window === 'undefined' || !window.isSecureContext || !('serviceWorker' in navigator)) {
    return false;
  }
  return /(?:Chrome|Chromium|Edg(?:A)?|OPR)\//.test(window.navigator.userAgent);
}

function lire_report_banniere(): boolean {
  try {
    const brut = localStorage.getItem(CLE_REFUS_BANNIERE_PWA);
    if (!brut) return false;
    const jusqua = Number(brut);
    return Number.isFinite(jusqua) && Date.now() < jusqua;
  } catch {
    return false;
  }
}

let etat_global: EtatPwaPartage = {
  invite_differee: null,
  est_installe: detecter_mode_autonome(),
  est_ios: detecter_ios(),
  est_installation_manuelle: detecter_installation_manuelle(),
  banniere_reportee: typeof window !== 'undefined' ? lire_report_banniere() : false,
};

const ecouteurs = new Set<() => void>();
let initialise = false;

function notifier_ecouteurs() {
  ecouteurs.forEach((fn) => fn());
}

function initialiser_ecouteurs_pwa() {
  if (initialise || typeof window === 'undefined') return;
  initialise = true;

  etat_global = {
    invite_differee: etat_global.invite_differee,
    est_installe: detecter_mode_autonome(),
    est_ios: detecter_ios(),
    est_installation_manuelle: detecter_installation_manuelle(),
    banniere_reportee: lire_report_banniere(),
  };

  window.addEventListener('beforeinstallprompt', (evenement: Event) => {
    evenement.preventDefault();
    etat_global = {
      ...etat_global,
      invite_differee: evenement as EvenementInstallationPwa,
    };
    notifier_ecouteurs();
  });

  window.addEventListener('appinstalled', () => {
    etat_global = {
      ...etat_global,
      est_installe: true,
      invite_differee: null,
      est_installation_manuelle: false,
    };
    notifier_ecouteurs();
  });

  const media = window.matchMedia?.('(display-mode: standalone)');
  if (media && typeof media.addEventListener === 'function') {
    media.addEventListener('change', (e) => {
      if (e.matches) {
        etat_global = {
          ...etat_global,
          est_installe: true,
          invite_differee: null,
          est_installation_manuelle: false,
        };
        notifier_ecouteurs();
      }
    });
  }
}

initialiser_ecouteurs_pwa();

export function usePWAInstall() {
  const [, forcer_rendu] = useState(0);

  useEffect(() => {
    const maj = () => forcer_rendu((n) => n + 1);
    ecouteurs.add(maj);
    maj();
    return () => {
      ecouteurs.delete(maj);
    };
  }, []);

  const reporter_banniere = useCallback(() => {
    try {
      localStorage.setItem(CLE_REFUS_BANNIERE_PWA, String(Date.now() + DUREE_REPORT_MS));
    } catch {
      // ignorer si stockage indisponible
    }
    etat_global = { ...etat_global, banniere_reportee: true };
    notifier_ecouteurs();
  }, []);

  const installer = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const invite = etat_global.invite_differee;
    if (!invite) return 'unavailable';

    await invite.prompt();
    const { outcome } = await invite.userChoice;
    if (outcome === 'accepted') {
      etat_global = {
        ...etat_global,
        est_installe: true,
        invite_differee: null,
      };
      notifier_ecouteurs();
      return 'accepted';
    }
    reporter_banniere();
    return 'dismissed';
  }, [reporter_banniere]);

  return {
    est_installable: !!etat_global.invite_differee,
    est_installe: etat_global.est_installe,
    est_ios: etat_global.est_ios,
    est_installation_manuelle: etat_global.est_installation_manuelle,
    banniere_reportee: etat_global.banniere_reportee,
    installer,
    reporter_banniere,
  };
}
