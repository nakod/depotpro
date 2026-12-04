import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/theme/icons';

/**
 * Panneau latéral (détail, création) : titre, corps défilant, pied avec
 * boutons. Échap ferme, le focus entre dans le panneau, plein écran sur
 * téléphone (CSS).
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

  useEffect(() => {
    if (!open) return undefined;
    const clavier = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', clavier);
    const premier = ref.current?.querySelector<HTMLElement>('input,select,textarea,button.pitem,button');
    window.setTimeout(() => premier?.focus(), 30);
    return () => document.removeEventListener('keydown', clavier);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <>
      <div className="veil open" onClick={onClose} />
      <aside ref={ref} className={`drawer${large ? ' wide' : ''} open`} role="dialog" aria-modal="true" aria-labelledby="drawer-t">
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
