import { nb } from '@/lib/format';

export interface PointBarre {
  label: string;
  value: number;
}

/**
 * Graphique à une série, en vert : barre la plus récente foncée, valeur au
 * survol et au focus (infobulle), libellé texte qui donne toutes les valeurs.
 */
export function BarChart({
  donnees,
  ariaLabel,
  valeur = (n) => nb(n),
  hauteur = 190,
}: {
  donnees: PointBarre[];
  ariaLabel: string;
  valeur?: (n: number) => string;
  hauteur?: number;
}) {
  if (donnees.length === 0) return <p className="nores">Aucune donnée.</p>;
  const max = Math.max(1, ...donnees.map((d) => d.value));
  return (
    <div className="bars" style={{ height: hauteur }} role="img" aria-label={`${ariaLabel} : ${donnees.map((d) => `${d.label} ${valeur(d.value)}`).join(', ')}`}>
      {donnees.map((d, i) => {
        const part = Math.round((d.value / max) * 100);
        const derniere = i === donnees.length - 1;
        return (
          <div key={`${d.label}-${i}`} className={`bar${derniere ? ' last' : ''}`} tabIndex={0} title={`${d.label} : ${valeur(d.value)}`}>
            <span className="bv">{valeur(d.value)}</span>
            <i style={{ height: `${part}%` }} />
            <span className="bl">{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
