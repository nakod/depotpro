import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export interface ActionMenu {
  label: ReactNode;
  onClick: () => unknown;
  danger?: boolean;
  hidden?: boolean;
}

/**
 * Menu d'actions d'une ligne (bouton « ⋯ » à droite) : se ferme au choix d'une
 * action, à un clic ailleurs ou sur Échap.
 */
export function MenuActions({ actions, label = 'Actions' }: { actions: ActionMenu[]; label?: string }) {
  const [ouvert, setOuvert] = useState(false);
  // Position fixe (calculée sur le bouton) : le menu n'est pas coupé par un tableau défilant.
  const [pos, setPos] = useState<CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const basculer = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      const enHaut = window.innerHeight - r.bottom < 260;
      setPos(enHaut ? { bottom: window.innerHeight - r.top + 4, right: window.innerWidth - r.right } : { top: r.bottom + 4, right: window.innerWidth - r.right });
    }
    setOuvert(!ouvert);
  };
  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOuvert(false);
    };
    const auDefilement = () => setOuvert(false);
    document.addEventListener('mousedown', fermer);
    document.addEventListener('keydown', fermer);
    window.addEventListener('scroll', auDefilement, true);
    window.addEventListener('resize', auDefilement);
    return () => {
      document.removeEventListener('mousedown', fermer);
      document.removeEventListener('keydown', fermer);
      window.removeEventListener('scroll', auDefilement, true);
      window.removeEventListener('resize', auDefilement);
    };
  }, [ouvert]);

  return (
    <div className="menu-actions" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button type="button" className="btn sm" aria-haspopup="menu" aria-expanded={ouvert} aria-label={label} onClick={basculer}>
        {label} <span aria-hidden="true">▾</span>
      </button>
      {ouvert ? (
        <div className="menu-actions-liste" role="menu" style={pos}>
          {actions.filter((a) => !a.hidden).map((a, i) => (
            <button key={i} type="button" role="menuitem" className={a.danger ? 'danger' : undefined} onClick={() => { setOuvert(false); void a.onClick(); }}>
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
