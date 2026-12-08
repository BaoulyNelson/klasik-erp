import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { t_ui, utiliserTraduction } from '../../configuration/internationalisation';

interface ProprietesCodeQrSvg {
  valeur: string;
  taille?: number;
}

/**
 * Générateur de code QR ISO scannable (via qrcode.react)
 * pour badges d'accès, reçus 80 mm, fiches d'inscription et diplômes officiels.
 */
export const CodeQrSvg: React.FC<ProprietesCodeQrSvg> = ({ valeur, taille = 76 }) => {
  utiliserTraduction();
  return (
    <div
      className="inline-flex items-center justify-center bg-white p-1.5 rounded border border-slate-200 shrink-0"
      aria-label={t_ui("Code QR vérifiable {p0}", { p0: valeur })}
    >
      <QRCodeSVG
        value={valeur || t_ui("KLASIK-ERP")}
        size={taille}
        level="M"
        bgColor="#ffffff"
        fgColor="#0f172a"
      />
    </div>
  );
};
