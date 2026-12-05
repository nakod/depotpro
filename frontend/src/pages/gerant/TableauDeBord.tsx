import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { messageErreur } from '@/api/errors';
import { api } from '@/api/http';
import type { TableauDeBord as TDB } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Badge, Chargement, Dot, Erreur, Gauge, Head, Kpi, PayBadge } from '@/components/ui';
import { fcfa, MODES_PAIEMENT, nb } from '@/lib/format';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

/**
 * Tableau de bord (maquette index.html + app.js initDash) : KPI du jour,
 * CA 7 jours, « À traiter aujourd'hui », dernières ventes, niveaux de stock.
 *  - `consolide` (OWNER / DIRECTOR) : « Tous les sites » ou un site, avec le
 *    détail par site et l'entrée dans un site pour les opérations ;
 *  - `company` (Super-admin) : consultation d'une compagnie, lecture seule.
 */
export function TableauDeBord({ consolide = false, company, siteConsulte, titre, actions }: { consolide?: boolean; company?: string; siteConsulte?: string; titre?: string; actions?: ReactNode }) {
  const { me, profil, sitesActifs, changerContexte } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const lectureSeule = !!company;
  // '' = contexte actif (un site, ou « Tous les sites » sans site actif).
  const [site, setDepot] = useState<string>('');
  const demande = lectureSeule ? siteConsulte || undefined : site || undefined;
  const base = profil === 'director' ? '/direction' : consolide ? '/proprietaire' : '/gerant';
  const { data, isPending, error } = useQuery({
    queryKey: ['tdb', company ?? '', demande ?? ''],
    queryFn: () => api<TDB>('/api/dashboard', { query: { site: demande, company } }),
    refetchInterval: 60_000,
  });
  const entrer = async (id: string) => {
    try {
      await changerContexte({ company: me?.activeCompany?.id, site: id });
      navigate(`${base}/gestion`);
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  const choixSite = consolide && !lectureSeule && sitesActifs.length > 1;

  const max = Math.max(1, ...(data?.last7Days.map((j) => j.revenue) ?? [1]));

  return (
    <>
      <Head
        titre={titre ?? 'Tableau de bord'}
        sousTitre={data ? `${data.sites.length > 1 ? `Tous les sites (${data.sites.length})` : data.sites.map((d) => d.name).join(' + ')} · ${new Date(data.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}` : 'Chargement…'}
        actions={
          actions ?? (choixSite ? (
            <select className="input" style={{ width: 240 }} aria-label="Site" value={site} onChange={(e) => setDepot(e.target.value)}>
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
          ) : null)
        }
      />
      {isPending ? <Chargement /> : error ? <Erreur erreur={error} /> : data ? (
        <>
          <div className="g4">
            <Kpi label="Ventes du jour" icon="cart" value={fcfa(data.todaySales.revenue)} note={`${data.todaySales.saleCount} ventes · ${nb(data.todaySales.crates)} casiers`} />
            <Kpi label="Casiers pleins" icon="crate" tone="t-blue" value={nb(data.totalFullCrates)} note="en stock au dépôt" />
            <Kpi label="Emballages vides" icon="box" tone="t-amber" value={nb(data.emptyAtSite)} note={`+ ${nb(data.emptyAtCustomers)} chez les clients`} />
            <Kpi label="Créances clients" icon="users" tone="t-red" value={fcfa(data.receivables)} note={`${data.customersOverLimit} client(s) au-delà du plafond`} />
          </div>
          {data.outsideCash?.length ? (
            <section className="card">
              <div className="card-h"><div><h2>Encaissé hors caisse</h2><p className="sub">Ventes du gérant et plus, sans caisse caissier</p></div></div>
              <div className="rows">
                {data.outsideCash.map((l) => <div className="row" key={`${l.seller}-${l.mode}`}><span>{l.seller} · {MODES_PAIEMENT[l.mode] ?? l.mode}</span><b>{fcfa(l.amount)}</b></div>)}
              </div>
            </section>
          ) : null}
          {data.bySite.length > 0 ? (
            <section className="card">
              <div className="card-h"><div><h2>Par site · aujourd'hui</h2><p className="sub">{lectureSeule ? 'Consultation seule' : 'Entrez dans un site pour vendre, réceptionner, compter ou tenir la caisse'}</p></div></div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Site</th><th className="num">Chiffre d'affaires</th><th className="num">Ventes</th><th className="num">Casiers</th><th>Caisse</th><th>Stocks bas</th><th>Alertes non lues</th>{lectureSeule ? null : <th />}</tr></thead>
                  <tbody>
                    {data.bySite.map((s) => (
                      <tr key={s.id}>
                        <td><b style={{ fontWeight: 600 }}>{s.name}</b>{s.city ? <span className="muted"> · {s.city}</span> : null}</td>
                        <td className="num"><b>{fcfa(s.revenue)}</b></td>
                        <td className="num">{nb(s.saleCount)}</td>
                        <td className="num">{nb(s.crates)}</td>
                        <td>{s.openCashSessions > 0 ? <Badge tone="t-green">{s.openCashSessions} ouverte{s.openCashSessions > 1 ? 's' : ''}</Badge> : <span className="muted">Fermée</span>}</td>
                        <td>{s.lowStock > 0 ? <Badge tone="t-amber">{s.lowStock} produit{s.lowStock > 1 ? 's' : ''}</Badge> : <span className="muted">—</span>}</td>
                        <td>{s.unreadAlerts > 0 ? <Badge tone="t-red">{s.unreadAlerts}</Badge> : <span className="muted">—</span>}</td>
                        {lectureSeule ? null : <td><AsyncButton type="button" className="btn sm" onClick={() => entrer(s.id)}>Entrer</AsyncButton></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          <div className="split">
            <section className="card">
              <div className="card-h"><div><h2>Chiffre d'affaires · 7 jours</h2><p className="sub">En FCFA, ventes validées</p></div></div>
              <div className="bars">
                {data.last7Days.map((j, i) => (
                  <div key={j.date} className={`bar${i === 6 ? ' today' : ''}`}>
                    <em>{(j.revenue / 1_000_000).toFixed(2).replace('.', ',')} M</em>
                    <i style={{ height: `${Math.round((j.revenue / max) * 140)}px` }} />
                    <span>{JOURS[new Date(j.date).getDay()]}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="card">
              <div className="card-h"><div><h2>À traiter aujourd'hui</h2><p className="sub">{data.todayAlerts.length} alerte(s)</p></div>{lectureSeule ? null : <Link className="btn sm" to={`${base}/alertes`}>Tout voir</Link>}</div>
              <div className="alerts">
                {data.todayAlerts.length === 0 ? <div className="empty">Rien à signaler.</div> : null}
                {data.todayAlerts.slice(0, 5).map((a) => (
                  <div key={a.id} className="alert">
                    <span className={`ico ${a.severity === 'critical' ? 't-red' : a.severity === 'warning' ? 't-amber' : 't-blue'}`}><Icon name="alert" /></span>
                    <div><b>{a.typeLabel}</b><span>{a.message}</span></div>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="split">
            <section className="card">
              <div className="card-h"><div><h2>Dernières ventes</h2></div></div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Heure</th><th>Client</th><th>Articles</th><th className="num">Montant</th><th>Paiement</th><th>Vendeur</th></tr></thead>
                  <tbody>
                    {data.latestSales.map((v) => (
                      <tr key={v.id}>
                        <td>{v.time}</td>
                        <td><b style={{ fontWeight: 600 }}>{v.customer}</b></td>
                        <td style={{ color: 'var(--muted)' }}>{v.items}</td>
                        <td className="num"><b>{fcfa(v.total)}</b></td>
                        <td><PayBadge mode={v.paymentMethod} /></td>
                        <td>{v.seller}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="card">
              <div className="card-h"><div><h2>Niveaux de stock</h2><p className="sub">Produits les plus proches du seuil</p></div></div>
              <div className="rows">
                {data.stockLevels.map((p) => {
                  const pct = Math.min(100, Math.round((p.fullCrates / Math.max(1, p.threshold * 2.5)) * 100));
                  const col = p.fullCrates < p.threshold * 0.5 ? 'var(--red)' : p.fullCrates < p.threshold ? '#D08A1E' : 'var(--green)';
                  return (
                    <div className="row" key={`${p.site ?? ''}${p.product}`} style={{ alignItems: 'center' }}>
                      <div className="prod"><Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} /><div><b>{p.product}</b><span>{p.site ? `${p.site} · ` : ''}{nb(p.fullCrates)} casiers · seuil {p.threshold}</span></div></div>
                      <div style={{ width: 110 }}><Gauge pct={pct} color={col} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </>
  );
}
