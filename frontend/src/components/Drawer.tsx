import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/theme/icons';

/**
 * Panneau latéral (détail, création) : titre, corps défilant, pied avec
 * boutons. Échap ferme, le focus va au premier champ du corps (jamais à la
 * croix), et un simple réaffichage du parent ne déplace pas le focus. Plein
 * écran sur téléphone (CSS).
 */
export function Drawer({
  titre,
  open,
  onClose,
  children,
  footer,
  large,
}: {
  titre: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  large?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const fermer = useRef(onClose);

  useEffect(() => {
    fermer.current = onClose;
  }, [onClose]);

  // Dépendance volontairement limitée à `open` : un rendu du parent ne doit ni
  // remettre le focus ni relancer la fermeture avec un ancien onClose.
  useEffect(() => {
    if (!open) return undefined;
    const clavier = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') fermer.current();
    };
    document.addEventListener('keydown', clavier);
    const minuteur = window.setTimeout(() => {
      const premier = ref.current?.querySelector<HTMLElement>(
        '.drawer-b input:not([type="hidden"]),.drawer-b select,.drawer-b textarea,.drawer-b [tabindex]:not([tabindex="-1"]),.drawer-b button',
      );
      (premier ?? ref.current)?.focus();
    }, 30);
    return () => {
      window.clearTimeout(minuteur);
      document.removeEventListener('keydown', clavier);
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <>
      <div className="veil open" onClick={onClose} />
      <aside ref={ref} className={`drawer${large ? ' wide' : ''} open`} role="dialog" aria-modal="true" aria-labelledby="drawer-t" tabIndex={-1}>
        <div className="drawer-h">
          <button type="button" className="x" aria-label="Fermer" onClick={onClose}>
            <Icon name="x" />
          </button>
          <h2 id="drawer-t">{titre}</h2>
        </div>
        <div className="drawer-b">{children}</div>
        {footer ? <div className="drawer-f">{footer}</div> : null}
      </aside>
    </>,
    document.body,
  );
}
