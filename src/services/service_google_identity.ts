interface ReponseCredentialGoogle {
  credential: string;
}

interface GoogleIdentityServices {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback: (reponse: ReponseCredentialGoogle) => void;
      }): void;
      renderButton(
        conteneur: HTMLElement,
        options: {
          theme: 'outline';
          size: 'large';
          text: 'continue_with';
          shape: 'rectangular';
          width: number;
          locale: string;
        }
      ): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityServices;
  }
}

const URL_SCRIPT_GOOGLE_IDENTITY = 'https://accounts.google.com/gsi/client';
let promesse_google_identity: Promise<GoogleIdentityServices> | null = null;
let client_google_initialise: string | null = null;
let traiter_credential_actif: ((credential: string) => void) | null = null;

function charger_google_identity(): Promise<GoogleIdentityServices> {
  const google_existant = window.google;
  if (google_existant?.accounts?.id) return Promise.resolve(google_existant);
  if (promesse_google_identity) return promesse_google_identity;

  promesse_google_identity = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = URL_SCRIPT_GOOGLE_IDENTITY;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const google_charge = window.google;
      if (google_charge?.accounts?.id) {
        resolve(google_charge);
      } else {
        promesse_google_identity = null;
        script.remove();
        reject(new Error('Le service de connexion Google n’a pas pu être initialisé.'));
      }
    };
    script.onerror = () => {
      promesse_google_identity = null;
      script.remove();
      reject(new Error('Impossible de charger le service de connexion Google.'));
    };
    document.head.appendChild(script);
  });

  return promesse_google_identity;
}

export async function afficher_bouton_google(
  conteneur: HTMLElement,
  client_id: string,
  traiter_credential: (credential: string) => void,
  langue: string
): Promise<() => void> {
  const google = await charger_google_identity();
  traiter_credential_actif = traiter_credential;

  if (client_google_initialise !== client_id) {
    google.accounts.id.initialize({
      client_id,
      callback: (reponse) => {
        if (reponse.credential) traiter_credential_actif?.(reponse.credential);
      },
    });
    client_google_initialise = client_id;
  }

  google.accounts.id.renderButton(conteneur, {
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    width: Math.min(Math.max(conteneur.clientWidth, 240), 400),
    locale: langue,
  });

  return () => {
    conteneur.replaceChildren();
    if (traiter_credential_actif === traiter_credential) {
      traiter_credential_actif = null;
    }
  };
}
