import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { Icon } from '@/theme/icons';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  /** « mot de passe » (défaut) ou « code » pour le libellé du bouton œil. */
  nature?: 'mot de passe' | 'code';
};

/**
 * Champ masqué avec bouton œil (point 4) : affiche / masque la saisie, sans
 * soumettre le formulaire. Le texte repasse en masqué à l'envoi du formulaire
 * et quand on quitte la page.
 */
export function PasswordInput({ value, onChange, nature = 'mot de passe', id, className, ...rest }: Props) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVisible(false);
  }, []);

  useEffect(() => {
    const input = ref.current;
    const form = input?.closest('form');
    if (!form) return undefined;
    const masquer = () => setVisible(false);
    form.addEventListener('submit', masquer);
    return () => form.removeEventListener('submit', masquer);
  }, []);

  const libelle = `${visible ? 'Masquer' : 'Afficher'} le ${nature}`;
  return (
    <span className="pw-wrap">
      <input
        {...rest}
        ref={ref}
        id={id}
        className={['input', className].filter(Boolean).join(' ')}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="eye"
        aria-label={libelle}
        title={libelle}
        aria-pressed={visible}
        aria-controls={id}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? 'eyeOff' : 'eye'} />
      </button>
    </span>
  );
}
