import { useMemo, useState } from 'react';
import { Dot, Head, Recherche, StatutStock } from '@/components/ui';
import { nb } from '@/lib/format';
import { useProduits } from '@/offline/referentiel';
import { appliquerDeltas } from '@/offline/stockLocal';
import { useFile } from '@/offline/useFile';

/** Stock pleins et vides, SANS valeurs financières (magasinier), stock local compris. */
export function Stock() {
  const { items, isPending } = useProduits();
  const { ops } = useFile(false);
  const [q, setQ] = useState('');
  const produits = useMemo(() => appliquerDeltas(items, ops), [items, ops]);
  const liste = produits.filter((p) => `${p.name} ${p.categoryLabel ?? p.category ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const tot = produits.reduce((a, p) => ({ pl: a.pl + (p.fullCrates ?? 0), vi: a.vi + (p.emptyCrates ?? 0) }), { pl: 0, vi: 0 });

  return (
    <>
      <Head titre="Stock" sousTitre={`${nb(tot.pl)} casiers pleins · ${nb(tot.vi)} casiers vides`} />
      <section className="card">
        <div className="toolbar"><Recherche value={q} onChange={setQ} placeholder="Rechercher un produit" /></div>
        {isPending && !items.length ? <div className="empty">Chargement…</div> : null}
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Produit</th><th>Catégorie</th><th className="num">Pleins</th><th className="num">Vides</th><th className="num">Seuil</th><th>Statut</th></tr></thead>
            <tbody>
              {liste.map((p) => {
                const status = (p.alertThreshold ?? 0) > 0 && (p.fullCrates ?? 0) < (p.alertThreshold ?? 0) * 0.5 ? 'rupture_proche' : (p.fullCrates ?? 0) < (p.alertThreshold ?? 0) ? 'bas' : 'ok';
                return (
                  <tr key={p.id}>
                    <td><div className="prod"><Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} /><div><b>{p.name}</b><span>{p.format}</span></div></div></td>
                    <td>{p.categoryLabel ?? p.category}</td>
                    <td className="num"><b>{p.fullCrates === undefined ? '—' : nb(p.fullCrates)}</b></td>
                    <td className="num">{!p.deposit ? <span className="muted">Non consigné</span> : p.emptyCrates === undefined ? '—' : nb(p.emptyCrates)}</td>
                    <td className="num">{p.alertThreshold ?? '—'}</td>
                    <td>{p.alertThreshold === undefined ? <span className="muted">—</span> : <StatutStock status={status} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
