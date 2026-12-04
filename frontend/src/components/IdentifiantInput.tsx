import { useState } from 'react';
import { TelephoneInput } from './TelephoneInput';

export type ModeIdentifiant = 'phone' | 'email';
const MODE = 'dp.modeIdentifiant';

function modeEnregistre(): ModeIdentifiant {
  try {
    return localStorage.getItem(MODE) === 'email' ? 'email' : 'phone';
  } catch {
    return 'phone';
  }
}

/**
 * Identifiant de connexion : bascule Téléphone / Email. En téléphone, le pays
 * (indicatif) se choisit dans une liste et seul le numéro national est tapé.
 * `valeur` : numéro E.164 ou email. Le dernier mode choisi est retenu sur l'appareil.
 */
export function IdentifiantInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const [mode, setMode] = useState<ModeIdentifiant>(() => (value.includes('@') ? 'email' : modeEnregistre()));

  const basculer = (m: ModeIdentifiant) => {
    setMode(m);
    onChange('');
    try {
      localStorage.setItem(MODE, m);
    } catch {
      // ignore
    }
  };

  return (
    <div className="field">
      <div className="tabs" role="tablist" aria-label="Se connecter avec" style={{ marginBottom: 6 }}>
        <button type="button" role="tab" aria-selected={mode === 'phone'} className={mode === 'phone' ? 'tab on' : 'tab'} onClick={() => basculer('phone')}>Téléphone</button>
        <button type="button" role="tab" aria-selected={mode === 'email'} className={mode === 'email' ? 'tab on' : 'tab'} onClick={() => basculer('email')}>Email</button>
      </div>
      {mode === 'phone' ? (
        <>
          <label htmlFor="u">Numéro de téléphone</label>
          <TelephoneInput id="u" value={value} onChange={onChange} autoFocus={autoFocus} />
        </>
      ) : (
        <>
          <label htmlFor="u">Adresse email</label>
          <input className="input" id="u" type="email" value={value} onChange={(e) => onChange(e.target.value.trim())} autoComplete="username" inputMode="email" placeholder="nom@exemple.com" autoFocus={autoFocus} />
        </>
      )}
    </div>
  );
}
