import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { api } from '@/api/http';
import type { Hydra } from '@/api/types';
import { Chargement, Erreur, Recherche } from './ui';

/**
 * Liste paginée côté serveur (modèle auto-moto DataTable) : recherche `q`,
 * tri `order[...]`, pagination Hydra.
 */
export interface Colonne<T> {
  titre: string;
  rendu: (item: T) => ReactNode;
  num?: boolean;
  tri?: string;
}

export function DataTable<T extends { '@id': string }>({
  path,
  colonnes,
  query = {},
  recherche,
  parPage = 30,
  onClick,
  selection,
  vide = 'Aucun élément.',
  actions,
}: {
  path: string;
  colonnes: Colonne<T>[];
  query?: Record<string, string | number | boolean | undefined>;
  recherche?: string;
  parPage?: number;
  onClick?: (item: T) => void;
  selection?: string | null;
  vide?: string;
  actions?: ReactNode;
}) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [tri, setTri] = useState<{ champ: string; sens: 'asc' | 'desc' } | null>(null);
  const params = { ...query, q: q || undefined, page, itemsPerPage: parPage, ...(tri ? { [`order[${tri.champ}]`]: tri.sens } : {}) };
  const { data, isPending, error } = useQuery({ queryKey: ['table', path, params], queryFn: () => api<Hydra<T>>(path, { query: params }) });
  const total = data?.totalItems ?? 0;

  return (
    <>
      {recherche || actions ? (
        <div className="toolbar">
          {recherche ? <Recherche value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={recherche} /> : null}
          {actions}
        </div>
      ) : null}
      {isPending ? (
        <Chargement />
      ) : error ? (
        <Erreur erreur={error} />
      ) : data!.member.length === 0 ? (
        <div className="empty">{vide}</div>
      ) : (
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                {colonnes.map((c) => (
                  <th key={c.titre} className={c.num ? 'num' : undefined}>
                    {c.tri ? (
                      <button type="button" style={{ border: 0, background: 'none', font: 'inherit', color: 'inherit', cursor: 'pointer', padding: 0 }}
                        onClick={() => setTri((t) => ({ champ: c.tri!, sens: t !== null && t.champ === c.tri && t.sens === 'asc' ? 'desc' : 'asc' }))}>
                        {c.titre} {tri?.champ === c.tri ? (tri.sens === 'asc' ? '▲' : '▼') : ''}
                      </button>
                    ) : (
                      c.titre
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data!.member.map((item) => (
                <tr key={item['@id']} className={`${onClick ? 'click' : ''}${selection === item['@id'] ? ' sel' : ''}`} onClick={onClick ? () => onClick(item) : undefined}>
                  {colonnes.map((c) => (
                    <td key={c.titre} className={c.num ? 'num' : undefined}>
                      {c.rendu(item)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > parPage ? (
        <div className="pager">
          <span>
            {(page - 1) * parPage + 1}–{Math.min(page * parPage, total)} sur {total}
          </span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Précédent</button>
            <button type="button" className="btn sm" disabled={page * parPage >= total} onClick={() => setPage((p) => p + 1)}>Suivant</button>
          </span>
        </div>
      ) : null}
    </>
  );
}
