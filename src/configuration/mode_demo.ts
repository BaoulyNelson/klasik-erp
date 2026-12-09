/**
 * Contrôle strict de l'affichage des raccourcis de démonstration
 * (connexion rapide, pré-remplissage d'identifiants et aperçu OTP local).
 * Activé uniquement en environnement de développement local ou lorsque VITE_MODE_DEMO === 'true'.
 */
const URL_API_BACKEND = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';

export const EST_MODE_DEMO: boolean =
  URL_API_BACKEND.length === 0 &&
  (import.meta.env.DEV || import.meta.env.VITE_MODE_DEMO === 'true');
