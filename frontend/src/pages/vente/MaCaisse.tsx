import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ouvrirPdf } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Hydra, RapportCaisse, CashSession, Sale } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Badge, Head, Kpi, PayBadge } from '@/components/ui';
import { cashDiscrepancy } from '@/lib/calculs';
import { dateHeure, fcfa, time } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { enqueue } from '@/offline/queue';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Ma caisse (maquette caisse.html + app.js initCaisse) : ouverture avec fond
 * de caisse, attendus par mode calculés par le serveur, espèces comptées,
 * écart (juste / manquant / excédent), justification, clôture.
 */
export function MaCaisse() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const qc = useQueryClient();
  const [fond, setFond] = useState(50000);
  const [compte, setCompte] = useState<string>('');
  const [justification, setJustification] = useState('');

  const courante = useQuery({
    queryKey: ['caisse', 'courante'],
    queryFn: async () => {
      try {
        return await api<CashSession>('/api/cash_sessions/current');
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }
    },
  });
  const session = courante.data ?? null;
  const rapport = useQuery({
    queryKey: ['caisse', 'rapport', session?.id],
    queryFn: () => api<RapportCaisse>('/api/cash-report', { query: { session: session!.id } }),
    enabled: !!session,
  });
  const sales = useQuery({
    queryKey: ['caisse', 'sales', session?.id],
    queryFn: () => api<Hydra<Sale>>('/api/sales', { query: { cashSession: session!['@id'], itemsPerPage: 50 } }),
    enabled: !!session,
  });

  const ouvrir = async () => {
    try {
      if (online) {
        await api('/api/cash_sessions', { method: 'POST', body: { openingFloat: fond } });
      } else {
        await enqueue('cash.open', { id: uuidv7(), openingFloat: fond, occurredAt: new Date().toISOString() });
      }
      toast('Caisse ouverte.');
      await qc.invalidateQueries({ queryKey: ['caisse'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const r = rapport.data;
  const compteN = parseInt(compte, 10);
  const discrepancy = r && !Number.isNaN(compteN) ? cashDiscrepancy(compteN, r.expected.cash) : null;

  const cloturer = async () => {
    if (!session || Number.isNaN(compteN)) return;
    try {
      if (online) {
        await api(`/api/cash_sessions/${session.id}/close`, { method: 'POST', body: { countedCash: compteN, justification: justification || null } });
        toast('Caisse clôturée. Rapport envoyé au propriétaire.');
      } else {
        await enqueue('cash.close', { session: session['@id'], countedCash: compteN, justification: justification || null, occurredAt: new Date().toISOString() });
        toast('Clôture enregistrée sur l’appareil : envoyée au retour du réseau.');
      }
      setCompte('');
      setJustification('');
      await qc.invalidateQueries({ queryKey: ['caisse'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  if (courante.isPending) return <Head titre="Ma caisse" sousTitre="Chargement…" />;

  if (!session) {
    return (
      <>
        <Head titre="Ma caisse" sousTitre="Aucune caisse ouverte" />
        <section className="card form" style={{ maxWidth: 420 }}>
          <h2>Ouvrir la caisse</h2>
          <p className="sub">Comptez le fond de caisse au début de l'équipe.</p>
          <div className="field">
            <label htmlFor="fond">Fond de caisse (FCFA)</label>
            <input id="fond" className="input" type="number" min={0} value={fond} onChange={(e) => setFond(Math.max(0, parseInt(e.target.value, 10) || 0))} />
          </div>
          <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => ouvrir()}>Ouvrir la caisse</AsyncButton>
        </section>
      </>
    );
  }

  return (
    <>
      <Head
        titre="Ma caisse"
        sousTitre={`Ouverte le ${dateHeure(session.openedAt)} · fond ${fcfa(session.openingFloat)}`}
        actions={online ? <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/cash_sessions/${session.id}/report.pdf`)}>Rapport PDF</AsyncButton> : null}
      />
      {r ? (
        <div className="g4">
          <Kpi label="Espèces attendues" icon="wallet" value={fcfa(r.expected.cash)} note="Fond de caisse inclus" />
          <Kpi label="MTN MoMo" icon="phone" tone="t-amber" value={fcfa(r.expected.mtn_momo)} note={r.unmatchedMobilePayments ? `${r.unmatchedMobilePayments} non rapproché(s)` : 'Rapprochés'} />
          <Kpi label="Moov Money" icon="phone" tone="t-blue" value={fcfa(r.expected.moov_money)} />
          <Kpi label="Ventes à crédit" icon="users" tone="t-red" value={fcfa(r.expected.credit)} note={`${r.creditSales.length} vente(s)`} />
        </div>
      ) : null}
      <div className="split">
        <section className="card">
          <div className="card-h"><div><h2>Ventes de la session</h2><p className="sub">{r?.salesCount ?? 0} ventes · {fcfa(r?.revenue)}</p></div></div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Heure</th><th>Ticket</th><th>Client</th><th className="num">Montant</th><th>Paiement</th></tr></thead>
              <tbody>
                {(sales.data?.member ?? []).map((v) => (
                  <tr key={v.id}>
                    <td>{time(v.occurredAt)}</td>
                    <td>{v.number} {v.status === 'cancelled' ? <Badge tone="t-red">Annulée</Badge> : null}</td>
                    <td>{v.customerName}</td>
                    <td className="num"><b>{fcfa(v.total)}</b></td>
                    <td><PayBadge mode={v.paymentMethod} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r ? (
            <div className="rows" style={{ marginTop: 12 }}>
              <div className="row"><span>Casiers consignés sortis / vides rendus</span><b>{r.crateFlows.depositsOut} / {r.crateFlows.returnedEmpty}</b></div>
              <div className="row"><span>Consigne encaissée</span><b>{fcfa(r.crateFlows.depositPaid)}</b></div>
              <div className="row"><span>Casiers inscrits au compte des clients</span><b>{r.crateFlows.cratesOnAccount}</b></div>
            </div>
          ) : null}
        </section>
        <section className="card form">
          <h2>Clôture</h2>
          <p className="sub">Comptez les espèces : l'écart est calculé par le système.</p>
          <div className="field">
            <label htmlFor="compte">Espèces comptées (FCFA)</label>
            <input id="compte" className="input" type="number" inputMode="numeric" min={0} value={compte} onChange={(e) => setCompte(e.target.value)} />
          </div>
          <div>
            {discrepancy ? (
              discrepancy.status === 'juste' ? <Badge tone="t-green">Caisse juste</Badge> : <Badge tone={discrepancy.status === 'manquant' ? 't-red' : 't-amber'}>{discrepancy.status === 'manquant' ? 'Manquant' : 'Excédent'} {fcfa(Math.abs(discrepancy.discrepancy))}</Badge>
            ) : null}
          </div>
          {discrepancy && discrepancy.discrepancy !== 0 ? (
            <div className="field">
              <label htmlFor="just">Justification {Math.abs(discrepancy.discrepancy) > 5000 ? '(obligatoire)' : ''}</label>
              <textarea id="just" className="input" style={{ minHeight: 70, paddingTop: 8 }} value={justification} onChange={(e) => setJustification(e.target.value)} />
            </div>
          ) : null}
          <AsyncButton type="button" className="btn pri" disabled={lectureSeule || Number.isNaN(compteN) || (!!discrepancy && Math.abs(discrepancy.discrepancy) > 5000 && !justification.trim())} onClick={() => cloturer()}>
            Clôturer la caisse
          </AsyncButton>
        </section>
      </div>
    </>
  );
}
