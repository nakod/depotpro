import { useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent } from 'react';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  /** Action lancée au clic ; si elle renvoie une promesse, le bouton reste occupé jusqu'à sa fin. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => unknown;
  /** Occupé de l'extérieur (ex. formulaire en cours d'envoi via type="submit"). */
  busy?: boolean;
};

/**
 * Bouton d'action vers le serveur : dès le clic, il se grise et affiche un
 * spinner jusqu'à la fin de l'action. Un 2e clic (même très rapide) est ignoré :
 * une seule requête part, plus de doublon « déjà enregistré ».
 */
export function AsyncButton({ onClick, busy = false, disabled, children, className, ...rest }: Props) {
  const enCours = useRef(false);
  const [occupe, setOccupe] = useState(false);
  const monte = useRef(true);
  useEffect(() => {
    // StrictMode (dev) démonte puis remonte : remettre le drapeau à chaque montage.
    monte.current = true;
    return () => { monte.current = false; };
  }, []);

  const actif = occupe || busy;

  const clic = (e: MouseEvent<HTMLButtonElement>) => {
    if (enCours.current || busy) {
      e.preventDefault();
      return;
    }
    const resultat = onClick?.(e);
    if (resultat && typeof (resultat as Promise<unknown>).then === 'function') {
      enCours.current = true;
      setOccupe(true);
      void Promise.resolve(resultat)
        .catch(() => undefined)
        .finally(() => {
          enCours.current = false;
          if (monte.current) setOccupe(false);
        });
    }
  };

  return (
    <button {...rest} className={[className, actif ? 'is-busy' : ''].filter(Boolean).join(' ') || undefined} disabled={disabled || actif} aria-busy={actif || undefined} onClick={clic}>
      {actif ? <span className="spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
