import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ouvrirPdf } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { CashSession, Hydra, TableauDeBord } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { useToast } from '@/components/Toast';
import { Kpi } from '@/components/ui';
import { lireJournal, LIBELLES_EVENEMENT, resumeJournal, type EvenementPanier } from '@/offline/paniers';
import { fcfa, MODES_PAIEMENT, time } from '@/lib/format';

/**
 * Caisses du gérant (maquette caisse.html, lot 8) : caisses du jour, espèces
 * attendues, mobile money, crédit, écarts ; détail avec l'explication du
 * caissier ; validation d'une caisse clôturée ; ligne « Encaissé hors caisse »
 * (ventes du gérant sans caisse, point 11).
 */
export function debutDuJour(maintenant = new Date()): string {
  const d = new Date(maintenant);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function totauxCaisses(sessions: CashSession[]) {
  return {
    especes: sessions.reduce((a, s) => a + Math.max(0, s.expectedCash - s.openingFloat), 0),
    mobile: sessions.reduce((a, s) => a + s.expectedMtn + s.expectedMoov, 0),
    credit: sessions.reduce((a, s) => a + s.totalCredit, 0),
    ecarts: sessions.reduce((a, s) => a + (s.discrepancy ?? 0), 0),
    avecEcart: sessions.filter((s) => (s.discrepancy ?? 0) !== 0).length,
  };
}

export function etatCaisse(s: CashSession): [string, string] {
  if (s.status === 'open') return ['Ouverte', 't-green'];
  if (s.status === 'validated') return [`Validée${s.closedAt ? ` · clôturée à ${time(s.closedAt)}` : ''}`, 't-blue'];
  return [`Clôturée à ${time(s.closedAt)}`, 't-grey'];
}

export function Caisses() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [detail, setDetail] = useState<CashSession | null>(null);
  const depuis = debutDuJour();
  const { data, isPending, error } = useQuery({
    queryKey: ['caisses', depuis],
    queryFn: () => api<Hydra<CashSession>>('/api/cash_sessions', { query: { 'openedAt[after]': depuis, itemsPerPage: 100 } }),
  });
  const { data: tdb } = useQuery({ queryKey: ['tdb-caisses', me?.activeSite?.id], queryFn: () => api<TableauDeBord>('/api/dashboard') });
  // Caisses encore ouvertes d'un jour précédent : elles restent à suivre.
  const { data: ouvertes } = useQuery({ queryKey: ['caisses-ouvertes'], queryFn: () => api<Hydra<CashSession>>('/api/cash_sessions', { query: { status: 'open', itemsPerPage: 100 } }) });
  const sessions = [...(data?.member ?? []), ...(ouvertes?.member ?? []).filter((o) => !(data?.member ?? []).some((s) => s.id === o.id))];
  const t = totauxCaisses(sessions);
  const horsCaisse = tdb?.outsideCash ?? [];

  const valider = async (s: CashSession) => {
    try {
      await api(`/api/cash_sessions/${s.id}/validate`, { method: 'POST' });
      toast(`Caisse de ${s.sellerName ?? ''} validée.`);
      setDetail(null);
      await qc.invalidateQueries({ queryKey: ['caisses'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const [journal, setJournal] = useState<EvenementPanier[]>([]);
  useEffect(() => {
    void lireJournal().then(setJournal);
  }, []);
  const resume = resumeJournal(journal);

  return (
    <>
      <ListPage<CashSession>
        titre="Caisses"
        sousTitre={`Caisses du jour · ${me?.activeSite?.name ?? ''}`}
        stats={<div className="kpis g4">
          <Kpi label="Espèces encaissées" icon="wallet" value={fcfa(t.especes)} note="Hors fonds de caisse" />
          <Kpi label="Mobile money" icon="phone" tone="t-blue" value={fcfa(t.mobile)} note="MTN MoMo et Moov Money" />
          <Kpi label="À crédit" icon="users" tone="t-amber" value={fcfa(t.credit)} note="Ajouté aux comptes clients" />
          <Kpi label="Écarts de caisse" icon="alert" tone="t-red" value={fcfa(t.ecarts)} note={`${t.avecEcart} caisse(s) clôturée(s) avec écart`} />
        </div>}
        colonnes={[
          { titre: 'Caisse', rendu: (s) => <><span className="main-t">Caisse</span><span className="sub-t">{s.sellerName ?? '—'}</span></> },
          { titre: 'Ouverte', rendu: (s) => time(s.openedAt) },
          { titre: 'État', rendu: (s) => { const [l, c] = etatCaisse(s); return <span className={`badge ${c}`}>{l}</span>; } },
          { titre: 'Espèces attendues', num: true, rendu: (s) => fcfa(s.expectedCash) },
          { titre: 'Mobile money', num: true, rendu: (s) => fcfa(s.expectedMtn + s.expectedMoov) },
          { titre: 'À crédit', num: true, rendu: (s) => fcfa(s.totalCredit) },
          { titre: 'Écart', num: true, rendu: (s) => (s.discrepancy === null ? '—' : s.discrepancy ? <b style={{ color: 'var(--red)' }}>{fcfa(s.discrepancy)}</b> : 'Juste') },
        ]}
        lignes={sessions}
        onLigne={setDetail}
        chargement={isPending}
        erreur={error}
        vide="Aucune caisse ouverte aujourd’hui."
      />
      <section className="card">
        <h2>Encaissé hors caisse</h2>
        <p className="sub">Ventes faites sans caisse par le gérant, le directeur ou le propriétaire, aujourd’hui.</p>
        {horsCaisse.length ? (
          <div className="rows">
            {horsCaisse.map((h) => <div className="row" key={`${h.seller}-${h.mode}`}><span>{h.seller} · {MODES_PAIEMENT[h.mode] ?? h.mode}</span><b>{fcfa(h.amount)}</b></div>)}
            <div className="row total"><span>Total</span><b>{fcfa(horsCaisse.reduce((a, h) => a + h.amount, 0))}</b></div>
          </div>
        ) : <p className="nores">Rien d’encaissé hors caisse aujourd’hui.</p>}
      </section>
      <section className="card" style={{ marginTop: 14 }}>
        <div className="card-h">
          <div><h2>Paniers mis de côté</h2><p className="sub">Mises en attente, reprises et suppressions sans vente faites sur cet appareil</p></div>
          {resume.supprimes ? <span className="badge t-red">{resume.supprimes} supprimé(s) sans vente · {fcfa(resume.montant)}</span> : <span className="badge t-green">Aucun panier supprimé</span>}
        </div>
        {journal.length ? (
          <div className="tbl"><div className="tbl-scroll"><table>
            <thead><tr><th>Heure</th><th>Caissier</th><th>Panier</th><th className="num">Casiers</th><th className="num">Montant</th><th>Événement</th></tr></thead>
            <tbody>{journal.slice(0, 12).map((e) => {
              const [lib, tone] = LIBELLES_EVENEMENT[e.type];
              return <tr key={e.id}><td>{time(e.at)}</td><td>{e.by}</td><td>{e.label}</td><td className="num">{e.n}</td><td className="num">{fcfa(e.total)}</td><td><span className={`badge ${tone}`}>{lib}</span></td></tr>;
            })}</tbody>
          </table></div></div>
        ) : <p className="nores">Rien à signaler.</p>}
        <p className="hint" style={{ margin: '10px 0 0', fontSize: 12.5, color: 'var(--muted)' }}>Un panier supprimé sans vente peut cacher une vente encaissée à côté : vérifiez ceux qui reviennent souvent chez le même caissier.</p>
      </section>
      <Drawer titre={detail ? `Caisse · ${detail.sellerName ?? ''}` : 'Caisse'} open={!!detail} onClose={() => setDetail(null)} footer={detail ? <>
        <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/cash_sessions/${detail.id}/report.pdf`)}>Imprimer</AsyncButton>
        {detail.status === 'closed' ? <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => valider(detail)}>Valider</AsyncButton> : null}
      </> : undefined}>
        {detail ? <>
          <div className="rows">
            <div className="row"><span>Ouverte à</span><b>{time(detail.openedAt)}</b></div>
            <div className="row"><span>Fond de caisse</span><b>{fcfa(detail.openingFloat)}</b></div>
            <div className="row"><span>Espèces encaissées</span><b>{fcfa(Math.max(0, detail.expectedCash - detail.openingFloat))}</b></div>
            <div className="row"><span>MTN MoMo</span><b>{fcfa(detail.expectedMtn)}</b></div>
            <div className="row"><span>Moov Money</span><b>{fcfa(detail.expectedMoov)}</b></div>
            <div className="row"><span>À crédit</span><b>{fcfa(detail.totalCredit)}</b></div>
            <div className="row total"><span>Espèces attendues</span><b>{fcfa(detail.expectedCash)}</b></div>
            {detail.countedCash !== null ? <div className="row"><span>Espèces comptées</span><b>{fcfa(detail.countedCash)}</b></div> : null}
          </div>
          {detail.discrepancy ? <div className="banner err">Clôturée avec {fcfa(Math.abs(detail.discrepancy))} {detail.discrepancy < 0 ? 'en moins' : 'en trop'}. Explication du caissier : « {detail.justification ?? '—'} ».</div> : null}
          {detail.status === 'open' ? <div className="banner info">Le caissier clôture sa caisse lui-même en fin de journée.</div> : null}
        </> : null}
      </Drawer>
    </>
  );
}
