import { useState } from 'react';
import { Badge, Head, Recherche } from '@/components/ui';
import { fcfa, TYPES_CLIENT } from '@/lib/format';
import { useClients } from '@/offline/referentiel';

/** Consultation du solde d'un client, en lecture seule (README § Vendeur), même hors ligne. */
export function SoldesClients() {
  const { items, isPending } = useClients();
  const [q, setQ] = useState('');
  const liste = items.filter((c) => `${c.name} ${c.district ?? ''}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <Head titre="Soldes clients" sousTitre="Dettes en argent et en emballages (lecture seule)" />
      <section className="card">
        <div className="toolbar"><Recherche value={q} onChange={setQ} placeholder="Rechercher un client" /></div>
        {isPending && !items.length ? <div className="empty">Chargement…</div> : null}
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Client</th><th className="num">Doit</th><th className="num">Emballages</th><th className="num">Crédit disponible</th><th>État</th></tr></thead>
            <tbody>
              {liste.map((c) => (
                <tr key={c.id}>
                  <td><b style={{ fontWeight: 600 }}>{c.name}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>{TYPES_CLIENT[c.type] ?? c.type} · {c.district}</div></td>
                  <td className="num"><b>{fcfa(c.moneyBalance)}</b></td>
                  <td className="num">{c.crateBalance ? `${c.crateBalance} casiers` : '—'}</td>
                  <td className="num">{fcfa(c.availableCredit)}</td>
                  <td><EtatClient state={c.state} retard={c.daysLate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function EtatClient({ state, retard }: { state: string; retard: number }) {
  if (state === 'credit_limit_exceeded') return <Badge tone="t-red">Plafond dépassé</Badge>;
  if (state === 'retard') return <Badge tone="t-amber">Retard {retard} j</Badge>;
  return <Badge tone="t-green">À jour</Badge>;
}
