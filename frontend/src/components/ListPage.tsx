import type { KeyboardEvent, ReactNode } from 'react';
import { Head, Chargement, Erreur } from './ui';

export interface ColonneListe<T> {
  titre: ReactNode;
  rendu: (item: T) => ReactNode;
  num?: boolean;
}

/**
 * Page de liste commune (point 12) : en-tête avec bouton principal en haut à
 * droite, cartes de filtre, barre de recherche, tableau dont chaque ligne est
 * cliquable et activable à la touche Entrée, état vide et totaux en pied.
 */
export function ListPage<T>({
  titre,
  sousTitre,
  action,
  stats,
  toolbar,
  colonnes,
  lignes,
  onLigne,
  vide = 'Aucun élément.',
  pied,
  chargement,
  erreur,
}: {
  titre: string;
  sousTitre?: ReactNode;
  action?: ReactNode;
  stats?: ReactNode;
  toolbar?: ReactNode;
  colonnes: ColonneListe<T>[];
  lignes: T[];
  onLigne?: (item: T) => void;
  vide?: string;
  pied?: ReactNode;
  chargement?: boolean;
  erreur?: unknown;
}) {
  const activer = (e: KeyboardEvent<HTMLTableRowElement>, item: T) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onLigne?.(item);
    }
  };
  return (
    <>
      <Head titre={titre} sousTitre={sousTitre} actions={action} />
      {stats}
      {toolbar ? <div className="toolbar">{toolbar}</div> : null}
      {chargement ? (
        <Chargement />
      ) : erreur ? (
        <Erreur erreur={erreur} />
      ) : lignes.length === 0 ? (
        <p className="nores">{vide}</p>
      ) : (
        <div className="tbl">
          <div className="tbl-scroll">
            <table>
              <thead>
                <tr>
                  {colonnes.map((c, i) => (
                    <th key={i} className={c.num ? 'num' : undefined}>
                      {c.titre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lignes.map((item, i) => (
                  <tr
                    key={i}
                    className={onLigne ? 'click' : undefined}
                    tabIndex={onLigne ? 0 : undefined}
                    onClick={onLigne ? () => onLigne(item) : undefined}
                    onKeyDown={onLigne ? (e) => activer(e, item) : undefined}
                  >
                    {colonnes.map((c, j) => (
                      <td key={j} className={c.num ? 'num' : undefined}>
                        {c.rendu(item)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {pied ? <tfoot>{pied}</tfoot> : null}
            </table>
          </div>
        </div>
      )}
    </>
  );
}
