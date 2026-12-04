import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { Icon } from '@/theme/icons';
import { nb } from '@/lib/format';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** Montant saisi en chiffres (sans séparateurs), '' si vide. */
  value: string;
  onChange: (value: string) => void;
  label?: string;
};

/**
 * Montant en FCFA : clavier numérique, séparateur de milliers pendant la
 * saisie sans perdre la position du curseur, bouton ✕ à gauche pour vider.
 */
export function AmountInput({ value, onChange, label, id, className, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [curseur, setCurseur] = useState<number | null>(null);
  const chiffres = value.replace(/\D/g, '');
  const affichage = chiffres ? nb(parseInt(chiffres, 10)) : '';

  useLayoutEffect(() => {
    if (curseur === null || !ref.current) return;
    const el = ref.current;
    let position = 0;
    let vus = 0;
    while (position < el.value.length && vus < curseur) {
      if (/\d/.test(el.value[position]!)) vus += 1;
      position += 1;
    }
    try {
      el.setSelectionRange(position, position);
    } catch {
      // type=number sur certains navigateurs : pas de sélection.
    }
    setCurseur(null);
  }, [affichage, curseur]);

  return (
    <span className="amt-wrap">
      {affichage ? (
        <button
          type="button"
          className="clr"
          aria-label="Effacer le montant"
          title="Effacer"
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
        >
          <Icon name="x" />
        </button>
      ) : null}
      <input
        {...rest}
        ref={ref}
        id={id}
        className={['input amt', className].filter(Boolean).join(' ')}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        placeholder="—"
        value={affichage}
        onChange={(e) => {
          const brut = e.target.value;
          const avant = brut.slice(0, e.target.selectionStart ?? brut.length).replace(/\D/g, '').length;
          onChange(brut.replace(/\D/g, '').replace(/^0+(?=\d)/, ''));
          setCurseur(avant);
        }}
      />
    </span>
  );
}
