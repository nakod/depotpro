import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, telecharger } from '@/api/http';
import type { RapportVentes } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Barres, Carte, millions, Montant } from '@/components/Barres';
import { Chargement, Erreur, Head, Tabs } from '@/components/ui';
import { date, fcfa, MODES_PAIEMENT, nb } from '@/lib/format';

/**
 * Rapports (maquette rapports.html, lot 10) : Aujourd'hui / 7 derniers jours /
 * Ce mois ; chiffre d'affaires, marge brute, ce que doivent les clients,
 * pertes ; ventes par heure, jour ou semaine ; modes de paiement ; ventes par
 * produit ; pertes et écarts d'inventaire. Export CSV (lisible dans Excel).
 * Le propriétaire et le directeur choisissent un site ou « Tous les sites ».
 */
export type Periode = 'day' | 'week' | 'month';

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function libelleGraphique(p: Periode): string {
  return p === 'day' ? 'Ventes par heure' : p === 'week' ? 'Ventes par jour' : 'Ventes par semaine';
}

/** Points du graphique : jours de la semaine (le dernier = « Auj. »), sinon libellé du serveur. */
export function pointsGraphique(p: Periode, chart: RapportVentes['chart']): [string, number][] {
  if (p !== 'week') return chart.map((c) => [c.label, c.revenue]);
  return chart.map((c, i) => [i === chart.length - 1 ? 'Auj.' : JOURS[new Date(`${c.label}T12:00:00`).getDay()], c.revenue]);
}

/** Barres « Modes de paiement » : libellé, part, « montant · % ». Le crédit s'écrit « À crédit ». */
export function partsModes(modes: Record<string, number>): [string, number, string][] {
  const total = Object.values(modes).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(modes)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([m, v]) => [m === 'credit' ? 'À crédit' : MODES_PAIEMENT[m] ?? m, v / total, `${fcfa(v)} · ${Math.round((v * 100) / total)} %`]);
}

export function tauxMarge(revenue: number, margin: number): number {
  return revenue > 0 ? Math.round((margin * 100) / revenue) : 0;
}

function abreviation(n: number): string {
  return n >= 1_000_000 ? millions(n, 1) : `${Math.round(n / 1000)} k`;
}

export function Rapports() {
  const { me, hasRole, sitesActifs } = useAuth();
  const pilotage = hasRole('ROLE_DIRECTOR');
  const [periode, setPeriode] = useState<Periode>('week');
  const [site, setSite] = useState<string>('');
  const { data: r, isPending, error } = useQuery({
    queryKey: ['rapport', periode, site],
    queryFn: () => api<RapportVentes>('/api/reports/sales', { query: { period: periode, site: site || undefined } }),
  });
  // Le lien vers les inventaires suppose un site actif (espace de gestion).
  const base = me?.activeSite ? '/gerant' : '';
  const nomSites = r ? (r.sites.length > 1 ? `tous les sites (${r.sites.length})` : r.sites.map((d) => d.name).join(' + ')) : me?.activeSite?.name ?? '';

  return (
    <>
      <Head
        titre="Rapports"
        sousTitre={`Ventes, marges et pertes de ${nomSites}${r ? ` · ${r.from === r.to ? date(r.from) : `du ${date(r.from)} au ${date(r.to)}`}` : ''}`}
        actions={<>
          {pilotage && sitesActifs.length > 1 ? (
            <select className="input" style={{ width: 220 }} aria-label="Site" value={site} onChange={(e) => setSite(e.target.value)}>
              {me?.activeSite ? <><option value="">{me.activeSite.name} (actif)</option><option value="all">Tous les sites</option></> : <option value="">Tous les sites</option>}
              {sitesActifs.filter((d) => d.id !== me?.activeSite?.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          ) : null}
          <AsyncButton type="button" className="btn big" onClick={() => telecharger('/api/reports/sales', { period: periode, site: site || undefined, format: 'csv' }, `rapport-${periode}.csv`)}>Exporter</AsyncButton>
        </>}
      />
      <Tabs value={periode} onChange={setPeriode} items={[['day', 'Aujourd’hui'], ['week', '7 derniers jours'], ['month', 'Ce mois']]} />
      {isPending ? <Chargement /> : error ? <Erreur erreur={error} /> : r ? (
        <>
          <div className="kpis">
            <Carte label="Chiffre d’affaires" icon="cart" tone="t-green" value={<Montant v={r.revenue} />} note={`${nb(r.crates)} casiers vendus`} />
            <Carte label="Marge brute" icon="chart" tone="t-blue" value={<Montant v={r.margin} />} note={`${tauxMarge(r.revenue, r.margin)} % du chiffre d’affaires`} />
            <Carte label="Les clients doivent" icon="users" tone="t-amber" value={<Montant v={r.receivables} />} note="À la fin de la période" />
            <Carte label="Pertes (casse, écarts)" icon="alert" tone="t-red" value={<Montant v={r.losses.value} />} note={`${r.losses.stockCountLines} écart(s) d’inventaire validés`} />
          </div>
          <div className="split">
            <section className="card"><h2>{libelleGraphique(periode)}</h2><p className="sub">Chiffre d’affaires, toutes caisses</p><Barres donnees={pointsGraphique(periode, r.chart)} format={abreviation} /></section>
            <section className="card">
              <h2>Modes de paiement</h2><p className="sub">Part du chiffre d’affaires</p>
              {(() => {
                const parts = partsModes(r.paymentMethods);
                const max = Math.max(0.0001, ...parts.map((p) => p[1]));
                return parts.length ? (
                  <div className="hbars">
                    {parts.map(([l, part, texte]) => <div className="hb" key={l}><span className="hb-l">{l}</span><span className="hb-t"><i style={{ width: `${Math.max(2, Math.round((part / max) * 100))}%` }} /></span><b>{texte}</b></div>)}
                  </div>
                ) : <p className="nores">Aucune vente sur la période.</p>;
              })()}
            </section>
          </div>
          <section className="card">
            <h2>Ventes par produit</h2><p className="sub">Classées par chiffre d’affaires · marge au prix d’achat</p>
            <div className="tbl-wrap">
              <table>
                <thead><tr><th>Produit</th><th className="num">Casiers vendus</th><th className="num">Chiffre d’affaires</th><th className="num">Marge</th><th className="num">Taux</th></tr></thead>
                <tbody>
                  {r.salesByProduct.map((p) => (
                    <tr key={`${p.product}-${p.format ?? ''}`}>
                      <td><span className="main-t">{p.product}</span><span className="sub-t">{p.format ?? ''}</span></td>
                      <td className="num">{nb(p.crates)}</td><td className="num">{fcfa(p.revenue)}</td><td className="num">{fcfa(p.margin)}</td><td className="num">{tauxMarge(p.revenue, p.margin)} %</td>
                    </tr>
                  ))}
                </tbody>
                {r.salesByProduct.length ? (
                  <tfoot><tr><td>Total</td><td className="num">{nb(r.salesByProduct.reduce((a, p) => a + p.crates, 0))}</td><td className="num">{fcfa(r.salesByProduct.reduce((a, p) => a + p.revenue, 0))}</td><td className="num">{fcfa(r.margin)}</td><td className="num">{tauxMarge(r.salesByProduct.reduce((a, p) => a + p.revenue, 0), r.margin)} %</td></tr></tfoot>
                ) : null}
              </table>
              {r.salesByProduct.length ? null : <p className="nores">Aucune vente sur la période.</p>}
            </div>
          </section>
          <section className="card">
            <div className="card-h"><div><h2>Pertes et écarts d’inventaire</h2><p className="sub">Écarts validés, avec leur motif</p></div>{base ? <Link className="btn sm" to={`${base}/inventaire`}>Voir les inventaires</Link> : null}</div>
            {r.losses.daily.length ? (
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Inventaire</th><th>Produit</th><th className="num">Casiers</th><th className="num">Valeur</th><th>Motif</th><th>Validé par</th></tr></thead>
                  <tbody>
                    {r.losses.daily.map((p, i) => (
                      <tr key={i}>
                        <td><span className="main-t">{p.stockCount ?? (p.type === 'breakage' ? 'Casse' : 'Correction')}</span><span className="sub-t">{date(p.date)}</span></td>
                        <td>{p.product}{p.format ? ` ${p.format.split(' · ')[0]}` : ''}</td>
                        <td className="num">{p.fullCrates > 0 ? '+' : p.fullCrates < 0 ? '−' : ''}{Math.abs(p.fullCrates)}{p.emptyCrates ? ` · ${p.emptyCrates} vide(s)` : ''}</td>
                        <td className="num">{fcfa(-p.value)}</td>
                        <td>{p.reason ?? p.label ?? '—'}</td>
                        <td>{p.validatedBy ?? p.user ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="nores">Aucune perte sur la période.</p>}
          </section>
        </>
      ) : null}
    </>
  );
}
