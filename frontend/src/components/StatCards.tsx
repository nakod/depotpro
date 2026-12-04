import type { ReactNode } from 'react';

export interface StatCard {
  key: string;
  label: string;
  count: number;
  value?: ReactNode;
}

/**
 * Cartes de filtre en haut des listes (maquette `.stats`) : carte active
 * entourée de vert, compteur en pastille, valeur en dessous ; clic = filtre.
 */
export function StatCards({ items, actif, onChange }: { items: StatCard[]; actif: string; onChange: (key: string) => void }) {
  return (
    <div className="stats" aria-label="Filtrer par statut">
      {items.map((item) => {
        const on = item.key === actif;
        return (
          <button key={item.key} type="button" className={`stat${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onChange(item.key)}>
            <span className="l">
              {item.label}
              <span className="n">{item.count}</span>
            </span>
            {item.value !== undefined ? <span className="v">{item.value}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
