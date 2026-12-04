import { nb } from '@/lib/format';

export interface BarreHorizontale {
  label: string;
  value: number;
}

/**
 * Barres horizontales (modes de paiement, ventes par produit) : libellé,
 * jauge verte, montant et part de la série.
 */
export function HBars({
  items,
  ariaLabel,
  valeur = (n) => nb(n),
}: {
  items: BarreHorizontale[];
  ariaLabel?: string;
  valeur?: (n: number) => string;
}) {
  if (items.length === 0) return <p className="nores">Aucune donnée.</p>;
  const total = items.reduce((somme, i) => somme + Math.max(0, i.value), 0);
  return (
    <div className="hbars" role="img" aria-label={ariaLabel ?? items.map((i) => `${i.label} ${valeur(i.value)}`).join(', ')}>
      {items.map((item) => {
        const part = total > 0 ? Math.round((Math.max(0, item.value) / total) * 100) : 0;
        return (
          <div key={item.label} className="hb">
            <span className="muted">{item.label}</span>
            <span className="hb-t">
              <i style={{ width: `${part}%` }} />
            </span>
            <b>
              {valeur(item.value)} <span className="muted">· {part} %</span>
            </b>
          </div>
        );
      })}
    </div>
  );
}
