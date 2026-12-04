import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ouvrirPdf } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { RapportCaisse, CashSession, Sale } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { DataTable } from '@/components/DataTable';
import { useToast } from '@/components/Toast';
import { Badge, ConfirmDialog, Head, Modal, PayBadge } from '@/components/ui';
import { dateHeure, fcfa, time, signe } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

/** Caisse de l'équipe (maquette caisse.html) : sessions, rapport, validation, annulation de ticket. */
export function Caisse() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [sel, setSel] = useState<CashSession | null>(null);
  const [annuler, setAnnuler] = useState<Sale | null>(null);
  const [reason, setMotif] = useState('');
  const rapport = useQuery({ queryKey: ['rapport-caisse', sel?.id], queryFn: () => api<RapportCaisse>('/api/cash-report', { query: { session: sel!.id } }), enabled: !!sel });

  const valider = async (s: CashSession) => {
    try {
      await api(`/api/cash_sessions/${s.id}/validate`, { method: 'POST' });
      toast('Caisse validée.');
      await qc.invalidateQueries({ queryKey: ['table', '/api/cash_sessions'] });
      setSel(null);
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const annulerVente = async () => {
    try {
      await api(`/api/sales/${annuler!.id}/cancel`, { method: 'POST', body: { reason } });
      toast(`Ticket ${annuler!.number} annulé : stock et compte client rétablis.`);
      setAnnuler(null);
      setMotif('');
      await qc.invalidateQueries({ queryKey: ['table'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const status = (s: CashSession) => (s.status === 'open' ? <Badge tone="t-blue">Ouverte</Badge> : s.status === 'validated' ? <Badge tone="t-green">Validée</Badge> : <Badge tone="t-amber">À valider</Badge>);

  return (
    <>
      <Head titre="Caisse" sousTitre="Sessions de l'équipe, clôtures et écarts" />
      <section className="card">
        <h2>Sessions de caisse</h2>
        <DataTable<CashSession>
          path="/api/cash_sessions"
          onClick={setSel}
          colonnes={[
            { titre: 'Vendeur', rendu: (s) => <b>{s.sellerName}</b> },
            { titre: 'Ouverte', rendu: (s) => dateHeure(s.openedAt) },
            { titre: 'Fermée', rendu: (s) => dateHeure(s.closedAt) },
            { titre: 'Espèces attendues', num: true, rendu: (s) => fcfa(s.expectedCash) },
            { titre: 'Comptées', num: true, rendu: (s) => (s.countedCash === null ? '—' : fcfa(s.countedCash)) },
            { titre: 'Écart', num: true, rendu: (s) => (s.discrepancy === null ? '—' : <b className={s.discrepancy < 0 ? 'ecart-ko' : 'ecart-ok'}>{signe(s.discrepancy)}</b>) },
            { titre: 'Statut', rendu: status },
          ]}
        />
      </section>
      <section className="card">
        <h2>Tickets récents</h2>
        <DataTable<Sale>
          path="/api/sales"
          parPage={15}
          recherche="Rechercher un n° de ticket"
          colonnes={[
            { titre: 'Heure', rendu: (v) => `${dateHeure(v.occurredAt)}` },
            { titre: 'Ticket', rendu: (v) => <>{v.number} {v.status === 'cancelled' ? <Badge tone="t-red">Annulé</Badge> : null}</> },
            { titre: 'Client', rendu: (v) => v.customerName },
            { titre: 'Montant', num: true, rendu: (v) => <b>{fcfa(v.total)}</b> },
            { titre: 'Paiement', rendu: (v) => <PayBadge mode={v.paymentMethod} /> },
            { titre: 'Vendeur', rendu: (v) => v.sellerName },
            {
              titre: '',
              rendu: (v) => (
                <span style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn sm" onClick={(e) => { e.stopPropagation(); void ouvrirPdf(`/api/sales/${v.id}/ticket.pdf`); }}>PDF</button>
                  {v.status === 'valid' && !lectureSeule ? <button type="button" className="btn sm" onClick={(e) => { e.stopPropagation(); setAnnuler(v); }}>Annuler</button> : null}
                </span>
              ),
            },
          ]}
        />
      </section>
      {sel ? (
        <Modal
          titre={`Caisse de ${sel.sellerName} · ${time(sel.openedAt)}`}
          onClose={() => setSel(null)}
          footer={
            <>
              <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/cash_sessions/${sel.id}/report.pdf`)}>Rapport PDF</AsyncButton>
              {sel.status === 'closed' && !lectureSeule ? <AsyncButton type="button" className="btn pri" onClick={() => valider(sel)}>Valider la caisse</AsyncButton> : null}
            </>
          }
        >
          {rapport.data ? (
            <div className="rows">
              <div className="row"><span>Espèces attendues (fond {fcfa(rapport.data.openingFloat)})</span><b>{fcfa(rapport.data.expected.cash)}</b></div>
              <div className="row"><span>MTN MoMo</span><b>{fcfa(rapport.data.expected.mtn_momo)}</b></div>
              <div className="row"><span>Moov Money</span><b>{fcfa(rapport.data.expected.moov_money)}</b></div>
              <div className="row"><span>Virement</span><b>{fcfa(rapport.data.expected.bank_transfer)}</b></div>
              <div className="row"><span>Ventes à crédit</span><b>{fcfa(rapport.data.expected.credit)}</b></div>
              <div className="row"><span>Espèces comptées</span><b>{rapport.data.countedCash === null ? '—' : fcfa(rapport.data.countedCash)}</b></div>
              <div className="row total"><span>Écart</span><b>{rapport.data.discrepancy === null ? '—' : signe(rapport.data.discrepancy)}</b></div>
              {rapport.data.justification ? <p className="muted">Justification : {rapport.data.justification}</p> : null}
              <p className="muted">{rapport.data.salesCount} ventes · {fcfa(rapport.data.revenue)} · {rapport.data.unmatchedMobilePayments} paiement(s) mobile(s) non rapproché(s)</p>
            </div>
          ) : (
            <p className="muted">Chargement…</p>
          )}
        </Modal>
      ) : null}
      {annuler ? (
        <ConfirmDialog
          titre={`Annuler le ticket ${annuler.number}`}
          danger
          label="Annuler le ticket"
          onClose={() => setAnnuler(null)}
          onConfirm={() => (reason.trim().length >= 3 ? annulerVente() : toast('Indiquez le motif.'))}
          message={
            <>
              {fcfa(annuler.total)} · {annuler.customerName}. Le stock et le compte client seront rétablis ; rien n'est supprimé.
              <input className="input" style={{ marginTop: 10 }} placeholder="Motif (obligatoire)" value={reason} onChange={(e) => setMotif(e.target.value)} />
            </>
          }
        />
      ) : null}
    </>
  );
}
