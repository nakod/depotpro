import { useEffect, useMemo, useState } from 'react';
import { usePays } from '@/api/pays';
import { useAuth } from '@/auth/AuthProvider';
import { composer, decomposer, drapeau, erreurTelephone, PAYS_PAR_DEFAUT, type Country } from '@/lib/telephone';

const DERNIER_PAYS = 'dp.paysTelephone';

function dernierPays(): string | null {
  try {
    return localStorage.getItem(DERNIER_PAYS);
  } catch {
    return null;
  }
}

/** Pays proposé par défaut : celui du dépôt actif, sinon le dernier choisi sur l'appareil, sinon le Bénin. */
export function usePaysParDefaut(): string {
  const { me } = useAuth();
  return me?.activeSite?.countryIso ?? dernierPays() ?? PAYS_PAR_DEFAUT;
}

/** Numéro saisi dans un TelephoneInput : vérifie la longueur pour le pays choisi. */
export function verifierTelephone(e164: string, liste: Country[]): string | null {
  if (!e164) return 'Saisissez le numéro de téléphone.';
  const { country, national } = decomposer(e164, liste);
  if (!country) return 'Choisissez le pays (indicatif).';
  return erreurTelephone(country, national);
}

/**
 * Téléphone multi-pays : liste des pays (drapeau + indicatif) et numéro
 * national. `valeur` et `onChange` portent le numéro international E.164
 * (+2290197000000) ; l'utilisateur ne tape jamais l'indicatif.
 */
export function TelephoneInput({ id, value, onChange, paysDefaut, autoFocus, erreur, ariaLabel }: {
  id?: string;
  value: string;
  onChange: (e164: string) => void;
  paysDefaut?: string;
  autoFocus?: boolean;
  erreur?: string | null;
  ariaLabel?: string;
}) {
  const liste = usePays();
  const defaut = usePaysParDefaut();
  const opening = useMemo(() => decomposer(value, liste), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [iso, setIso] = useState<string>(opening.country?.iso ?? paysDefaut ?? defaut);
  const [national, setNational] = useState<string>(opening.national);
  const country = liste.find((p) => p.iso === iso) ?? liste[0]!;

  // Valeur vidée par le parent (formulaire réinitialisé) : on vide le champ.
  useEffect(() => {
    if (value === '' && national !== '') setNational('');
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const changerPays = (code: string) => {
    setIso(code);
    try {
      localStorage.setItem(DERNIER_PAYS, code);
    } catch {
      // ignore
    }
    const p = liste.find((x) => x.iso === code);
    if (p) onChange(composer(p, national));
  };

  const changerNumero = (saisie: string) => {
    const propre = saisie.replace(/[^\d\s.\-]/g, '');
    setNational(propre);
    onChange(composer(country, propre));
  };

  const longueur = national.replace(/\D/g, '').length;
  const indication = erreur ?? (longueur > 0 && erreurTelephone(country, national) && longueur >= Math.min(...country.lengths) ? erreurTelephone(country, national) : null);

  return (
    <div>
      <div className="tel">
        {/* Bouton compact « 🇧🇯 +229 » ; la liste native (invisible, par-dessus) montre les noms des pays. */}
        <div className="tel-pays" title={country.name}>
          <span aria-hidden="true">{drapeau(country.iso)} +{country.dialCode}</span>
          <select aria-label={`Pays (indicatif) : ${country.name}`} value={country.iso} onChange={(e) => changerPays(e.target.value)}>
            {liste.map((p) => (
              <option key={p.iso} value={p.iso}>{drapeau(p.iso)} {p.name} (+{p.dialCode})</option>
            ))}
          </select>
        </div>
        <input id={id} className="input" style={{ flex: 1, minWidth: 0 }} value={national} onChange={(e) => changerNumero(e.target.value)}
          inputMode="tel" autoComplete="tel-national" placeholder={country.example ?? ''} autoFocus={autoFocus} aria-label={ariaLabel}
          aria-invalid={!!indication} />
      </div>
      {indication ? <span className="err" style={{ fontSize: 12 }}>{indication}</span> : null}
    </div>
  );
}
