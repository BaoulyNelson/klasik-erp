import { useEffect, useState } from 'react';

export function useOnlineStatus(): boolean {
  const [est_en_ligne, definir_est_en_ligne] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const sur_en_ligne = () => definir_est_en_ligne(true);
    const sur_hors_ligne = () => definir_est_en_ligne(false);

    window.addEventListener('online', sur_en_ligne);
    window.addEventListener('offline', sur_hors_ligne);

    return () => {
      window.removeEventListener('online', sur_en_ligne);
      window.removeEventListener('offline', sur_hors_ligne);
    };
  }, []);

  return est_en_ligne;
}
