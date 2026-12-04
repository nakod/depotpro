import { Icon } from '@/theme/icons';

/**
 * Contrôle de quantité − [n] + : saisie directe au clavier numérique ; 0
 * retire la ligne (le parent décide de la suppression).
 */
export function QtyStepper({ value, onChange, min = 0, max, label }: { value: number; onChange: (value: number) => void; min?: number; max?: number; label: string }) {
  const borner = (n: number) => Math.max(min, max === undefined ? n : Math.min(max, n));
  return (
    <span className="qty">
      <button type="button" aria-label={`Retirer un ${label}`} onClick={() => onChange(borner(value - 1))}>
        <Icon name="minus" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        aria-label={`Quantité ${label}`}
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10);
          onChange(Number.isNaN(n) ? min : borner(n));
        }}
      />
      <button type="button" aria-label={`Ajouter un ${label}`} onClick={() => onChange(borner(value + 1))}>
        <Icon name="plus" />
      </button>
    </span>
  );
}
