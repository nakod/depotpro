import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, telecharger } from '@/api/http';
import type { RapportVentes, TableauDeBord } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { Chargement, Erreur, Gauge, Head, Kpi, Tabs } from '@/components/ui';
import { date, fcfa, MODES_PAIEMENT, nb } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Rapports (maquette rapports.html + app.js initRapports) : CA, marge,
 * casiers, pertes, évolution, modes de paiement, ventes par produit, bilan
 * des emballages, vendeurs, journal des pertes ; export CSV ; vue consolidée.
 */
export function Rapports() {
  const { me, hasRole, sitesActifs } = useAuth();
  // OWNER / DIRECTOR : « Tous les sites » ou un site ; '' = contexte actif.
  const pilotage = hasRole('ROLE_DIRECTOR');
  const [period, setPeriode] = useState<'week' | 'month' | 'quarter'>('week');
  const [site, setDepot] = useState<string>('');
  const { data: r, isPending, error } = useQuery({ queryKey: ['rapport', period, site], queryFn: () => api<RapportVentes>('/api/reports/sales', { query: { period, site: site || undefined } }) });
  const { data: jour } = useQuery({ queryKey: ['rapport-hors-caisse', site], queryFn: () => api<TableauDeBord>('/api/dashboard', { query: { site: site || undefined } }) });
  const max = Math.max(1, ...(r?.trend.map((e) => e.revenue) ?? [1]));
  const totalModes = Object.values(r?.paymentMethods ?? {}).reduce((a, b) => a + b, 0) || 1;

  return (
    <>
      <Head
        titre="Rapports"
        sousTitre={r ? `${r.sites.length > 1 ? `Tous les sites (${r.sites.length})` : r.sites.map((d) => d.name).join(' + ')} · du ${date(r.from)} au ${date(r.to)}` : ''}
        actions={
          <>
            {pilotage && sitesActifs.length > 1 ? (
              <select className="input" style={{ width: 220 }} aria-label="Site" value={site} onChange={(e) => setDepot(e.target.value)}>
                {me?.activeSite ? (
                  <>
                    <option value="">{me.activeSite.name} (actif)</option>
                    <option value="all">Tous les sites</option>
                  </>
                ) : (
                  <option value="">Tous les sites</option>
                )}
                {sitesActifs.filter((d) => d.id !== me?.activeSite?.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            ) : null}
            <AsyncButton type="button" className="btn" onClick={() => telecharger('/api/reports/sales', { period, site: site || undefined, format: 'csv' }, `rapport-${period}.csv`)}>Exporter CSV</AsyncButton>
          </>
        }
      />
      <Tabs value={period} onChange={setPeriode} items={[['week', '7 jours'], ['month', '30 jours'], ['quarter', 'Trimestre']]} />
      {isPending ? <Chargement /> : error ? <Erreur erreur={error} /> : r ? (
        <>
          <div className="g4">
            <Kpi label="Chiffre d'affaires" icon="chart" value={fcfa(r.revenue)} note={`${r.salesCount} ventes · panier moyen ${fcfa(r.averageBasket)}`} />
            <Kpi label="Marge brute" icon="wallet" tone="t-blue" value={fcfa(r.margin)} note={`${r.marginRate} % du CA boissons`} />
            <Kpi label="Casiers vendus" icon="crate" tone="t-amber" value={nb(r.crates)} />
            <Kpi label="Pertes" icon="alert" tone="t-red" value={fcfa(r.losses.value)} note="Casse et écarts d'inventaire" />
          </div>
          {jour?.outsideCash?.length ? (
            <section className="card">
              <div className="card-h"><div><h2>Encaissé hors caisse · aujourd'hui</h2><p className="sub">Ventes sans caisse du gérant et plus</p></div></div>
              <div className="rows">
                {jour.outsideCash.map((l) => <div className="row" key={`${l.seller}-${l.mode}`}><span>{l.seller} · {MODES_PAIEMENT[l.mode] ?? l.mode}</span><b>{fcfa(l.amount)}</b></div>)}
              </div>
            </section>
          ) : null}
          <div className="split">
            <section className="card">
              <h2>Évolution du chiffre d'affaires</h2>
              <div className="bars" style={{ gap: r.trend.length > 14 ? 2 : 10 }}>
                {r.trend.map((e, i) => (
                  <div key={e.date} className={`bar${i === r.trend.length - 1 ? ' today' : ''}`} title={`${date(e.date)} : ${fcfa(e.revenue)}`}>
                    {r.trend.length <= 14 ? <em>{(e.revenue / 1_000_000).toFixed(2).replace('.', ',')} M</em> : null}
                    <i style={{ height: `${Math.round((e.revenue / max) * 140)}px` }} />
                    {r.trend.length <= 14 ? <span>{new Date(e.date).getDate()}</span> : null}
                  </div>
                ))}
              </div>
            </section>
            <section className="card">
              <h2>Modes de paiement</h2>
              <div className="rows">
                {Object.entries(r.paymentMethods).map(([m, v]) => (
                  <div className="row" key={m} style={{ alignItems: 'center' }}>
                    <span style={{ width: 110 }}>{MODES_PAIEMENT[m] ?? m}</span>
                    <div style={{ flex: 1 }}><Gauge pct={(v / totalModes) * 100} color="var(--green)" /></div>
                    <b>{fcfa(v)}</b>
                  </div>
                ))}
              </div>
              <h2 style={{ marginTop: 18 }}>Bilan des emballages</h2>
              <div className="rows">
                <div className="row"><span>Casiers consignés sortis</span><b>{nb(r.crateFlows.issued)}</b></div>
                <div className="row"><span>Vides rendus par les clients</span><b>{nb(r.crateFlows.returned)}</b></div>
                <div className="row"><span>Consigne encaissée</span><b>{fcfa(r.crateFlows.depositPaid)}</b></div>
                <div className="row"><span>Casiers mis au compte des clients</span><b>{nb(r.crateFlows.onAccount)}</b></div>
              </div>
            </section>
          </div>
          <div className="split">
            <section className="card">
              <h2>Ventes par produit</h2>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Produit</th><th className="num">Casiers</th><th className="num">CA</th><th className="num">Marge</th></tr></thead>
                  <tbody>{r.salesByProduct.map((p) => <tr key={p.product}><td><b>{p.product}</b> <span className="muted">{p.format}</span></td><td className="num">{nb(p.crates)}</td><td className="num">{fcfa(p.revenue)}</td><td className="num">{fcfa(p.margin)}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section className="card">
              <h2>Vendeurs</h2>
              <div className="rows">{r.sellers.map((v) => <div className="row" key={v.seller}><span>{v.seller} · {v.sales} ventes</span><b>{fcfa(v.revenue)}</b></div>)}</div>
            </section>
          </div>
          <section className="card">
            <h2>Journal des pertes</h2>
            {!r.losses.daily.length ? <div className="empty">Aucune perte sur la période.</div> : (
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Type</th><th>Produit</th><th className="num">Pleins</th><th className="num">Vides</th><th className="num">Valeur</th><th>Détail</th></tr></thead>
                  <tbody>{r.losses.daily.map((p, i) => <tr key={i}><td>{date(p.date)}</td><td>{p.type}</td><td>{p.product}</td><td className="num">{p.fullCrates}</td><td className="num">{p.emptyCrates}</td><td className="num">{fcfa(p.value)}</td><td className="muted">{p.label}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
