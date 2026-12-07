import type { ReactNode } from 'react';
import { Icon } from '@/theme/icons';

/**
 * Écran de fin d'une saisie (vente, achat, inventaire enregistrés) : même
 * mécanisme que la page de maintenance — page plein écran, logo, carte
 * centrée en largeur et en hauteur — au lieu d'un bloc collé en haut.
 */
export function EcranFin({ children, integre = false }: { children: ReactNode; /** Dans la page avec menu (Ma caisse) : carte centrée, sans logo ni plein écran. */ integre?: boolean }) {
  if (integre) {
    return (
      <div className="fin-integre">
        <div className="card center-card done">{children}</div>
      </div>
    );
  }
  return (
    <div className="center-page">
      <main className="center-box fin">
        <div className="logo center-logo">
          <span className="logo-mark"><Icon name="crate" /></span>
          <span className="brand">DépôtPro</span>
        </div>
        <div className="card center-card done">{children}</div>
      </main>
    </div>
  );
}
