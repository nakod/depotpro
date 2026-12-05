import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/theme/icons';
import { Drawer } from './Drawer';

export const TOUTES_CATEGORIES = '__toutes';

export interface CategorieChip {
  key: string;
  label: string;
  count?: number;
}

/**
 * Ligne de catégories des écrans de saisie : « Tous » fixé à gauche, la
 * catégorie choisie reste visible, dégradé à droite, molette et doigt. Quand
 * tout ne tient pas, ☰ « Catégories » ouvre la liste complète avec le nombre
 * de produits par catégorie.
 */
export function CategoryChips({
  categories,
  value,
  onChange,
  allLabel = 'Tous',
  allCount,
}: {
  categories: CategorieChip[];
  value: string;
  onChange: (key: string) => void;
  allLabel?: string;
  allCount?: number;
}) {
  const [deborde, setDeborde] = useState(false);
  const [panneau, setPanneau] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  const ligne = useRef<HTMLDivElement>(null);

  const mesurer = () => {
    const el = ligne.current;
    if (!el) return;
    setDeborde(el.scrollWidth > el.clientWidth + 2);
  };

  useEffect(() => {
    mesurer();
    const el = ligne.current;
    if (!el) return undefined;
    const molette = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', molette, { passive: false });
    window.addEventListener('resize', mesurer);
    let observateur: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observateur = new ResizeObserver(mesurer);
      observateur.observe(el);
    }
    return () => {
      el.removeEventListener('wheel', molette);
      window.removeEventListener('resize', mesurer);
      observateur?.disconnect();
    };
  }, [categories.length]);

  useEffect(() => {
    const el = ligne.current;
    if (!el || value === TOUTES_CATEGORIES) return;
    const choix = el.querySelector<HTMLElement>('.chip.on');
    if (!choix) return;
    const debut = choix.offsetLeft - el.offsetLeft;
    const fin = debut + choix.offsetWidth;
    if (debut < el.scrollLeft) el.scrollLeft = debut - 8;
    else if (fin > el.scrollLeft + el.clientWidth) el.scrollLeft = fin - el.clientWidth + 48;
  }, [value]);

  const toutes: CategorieChip = { key: TOUTES_CATEGORIES, label: allLabel, count: allCount };

  return (
    <>
      <div className={`chips-box${deborde ? ' more' : ''}`} ref={boite}>
        <div className="chips" ref={ligne}>
          {[toutes, ...categories].map((c) => {
            const on = value === c.key;
            return (
              <button
                key={c.key}
                type="button"
                className={`chip${on ? ' on' : ''}`}
                data-cat={c.key === TOUTES_CATEGORIES ? 'Tous' : c.label}
                data-key={c.key}
                aria-pressed={on}
                onClick={() => onChange(c.key)}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <button type="button" className="chip chip-all" hidden={!deborde} aria-label="Voir toutes les catégories" onClick={() => setPanneau(true)}>
          <Icon name="menu" />
          <span>Catégories</span>
        </button>
      </div>
      <Drawer titre="Catégories" open={panneau} onClose={() => setPanneau(false)}>
        <div className="plist">
          {[toutes, ...categories].map((c) => {
            const n = c.count ?? 0;
            return (
              <button
                key={c.key}
                type="button"
                className={`pitem${value === c.key ? ' on' : ''}`}
                onClick={() => {
                  onChange(c.key);
                  setPanneau(false);
                }}
              >
                <span>
                  <b>{c.key === TOUTES_CATEGORIES ? 'Tous les produits' : c.label}</b>
                </span>
                <span className="r">
                  {n} produit{n > 1 ? 's' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </Drawer>
    </>
  );
}
