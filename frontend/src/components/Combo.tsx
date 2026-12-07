import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/theme/icons';

function sansAccents(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function enGras(texte: string, q: string): ReactNode {
  const i = sansAccents(texte).indexOf(sansAccents(q));
  if (!q || i < 0) return texte;
  return (
    <>
      {texte.slice(0, i)}
      <mark>{texte.slice(i, i + q.length)}</mark>
      {texte.slice(i + q.length)}
    </>
  );
}

/**
 * Recherche avec liste sous le champ (Select2) : dès 3 caractères sur le nom
 * ou le téléphone (sans accents), flèches + Entrée, bouton (+) pour créer,
 * ligne « Ajouter … » si rien n'est trouvé. `onCreate` absent : pas de
 * création, `noNew` affiche l'aide à la place.
 */
export function Combo<T>({
  id,
  label,
  placeholder,
  hint,
  items,
  getLabel,
  getSub,
  getPhone,
  onPick,
  onCreate,
  createLabel,
  noNew,
  min = 3,
  tout = false,
  disabled,
}: {
  id?: string;
  label: string;
  placeholder: string;
  hint?: ReactNode;
  items: T[];
  getLabel: (item: T) => string;
  getSub?: (item: T) => string | null;
  getPhone?: (item: T) => string | null;
  onPick: (item: T) => void;
  onCreate?: (texte: string) => void;
  createLabel?: (texte: string) => string;
  noNew?: string;
  min?: number;
  /** Liste complète dès le clic, sans saisie (catégories : peu d'éléments). */
  tout?: boolean;
  disabled?: boolean;
}) {
  const auto = useId();
  const base = id ?? `combo-${auto.replace(/:/g, '')}`;
  const [q, setQ] = useState('');
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const racine = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const requete = q.trim();
  const nq = sansAccents(requete);
  const chiffres = requete.replace(/\D/g, '');
  const resultats = requete.length < min && !tout
    ? []
    : items
        .filter((item) => {
          if (!requete) return true;
          const nom = sansAccents(getLabel(item));
          const tel = getPhone ? String(getPhone(item) ?? '').replace(/\D/g, '') : '';
          return nom.includes(nq) || (chiffres.length >= 3 && tel.includes(chiffres));
        })
        .slice(0, tout ? 12 : 8);

  useEffect(() => {
    if (!ouvert) return undefined;
    const dehors = (e: MouseEvent) => {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener('mousedown', dehors);
    return () => document.removeEventListener('mousedown', dehors);
  }, [ouvert]);

  const fermer = () => {
    setOuvert(false);
    setActif(-1);
  };
  const choisir = (item: T) => {
    fermer();
    setQ('');
    onPick(item);
  };
  const creer = (texte: string) => {
    if (!onCreate) return;
    fermer();
    setQ('');
    onCreate(texte);
  };

  return (
    <div className="combo" id={base} ref={racine}>
      <div className="combo-row">
        <div className="search" style={{ maxWidth: 'none' }}>
          <Icon name="search" />
          <input
            ref={input}
            id={`${base}-q`}
            className="input"
            role="combobox"
            aria-label={label}
            aria-expanded={ouvert}
            aria-controls={`${base}-lb`}
            aria-autocomplete="list"
            aria-activedescendant={actif >= 0 ? `${base}-o${actif}` : undefined}
            autoComplete="off"
            placeholder={placeholder}
            disabled={disabled}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActif(tout || e.target.value.trim().length >= min ? 0 : -1);
              setOuvert(tout || e.target.value.trim().length > 0);
            }}
            onFocus={() => {
              if (tout || q.trim()) setOuvert(true);
            }}
            onClick={() => {
              if (tout) setOuvert(true);
            }}
            onBlur={() => window.setTimeout(fermer, 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && resultats.length) {
                e.preventDefault();
                if (!ouvert) setOuvert(true);
                setActif((i) => (i + 1) % resultats.length);
              } else if (e.key === 'ArrowUp' && resultats.length) {
                e.preventDefault();
                setActif((i) => (i - 1 + resultats.length) % resultats.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (actif >= 0 && resultats[actif]) choisir(resultats[actif]!);
                else if (onCreate && requete.length >= min) creer(requete);
              } else if (e.key === 'Escape') {
                e.stopPropagation();
                fermer();
              }
            }}
          />
        </div>
        {onCreate ? (
          <button type="button" className="btn combo-add" aria-label="Ajouter" title="Ajouter" onClick={() => creer(requete)}>
            <Icon name="plus" />
          </button>
        ) : null}
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
      {ouvert ? (
        <div className="combo-lb" id={`${base}-lb`} role="listbox" aria-label={label}>
          {requete.length < min && !tout ? (
            <div className="combo-msg">Saisissez au moins {min} caractères…</div>
          ) : resultats.length ? (
            resultats.map((item, i) => {
              const nom = getLabel(item);
              const sous = getSub?.(item);
              return (
                <div
                  key={i}
                  id={`${base}-o${i}`}
                  className={`combo-opt${actif === i ? ' on' : ''}`}
                  role="option"
                  aria-selected={actif === i}
                  onMouseMove={() => setActif(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choisir(item);
                  }}
                >
                  <span className="ini">{nom.slice(0, 2).toUpperCase()}</span>
                  <span>
                    <b>{enGras(nom, requete)}</b>
                    {sous ? <span>{sous}</span> : null}
                  </span>
                </div>
              );
            })
          ) : (
            <>
              <div className="combo-msg">
                Aucun résultat pour « {requete} ».
                {!onCreate && noNew ? ` ${noNew}` : ''}
              </div>
              {onCreate ? (
                <button type="button" className="combo-new" onMouseDown={(e) => { e.preventDefault(); creer(requete); }}>
                  <Icon name="plus" />
                  {createLabel ? createLabel(requete) : `Ajouter « ${requete} »`}
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
