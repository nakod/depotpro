import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ouvrirPdf } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Hydra, StockCount, PurchaseReceipt } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Badge, Chargement, Head, Modal, Tabs } from '@/components/ui';
import { dateHeure, fcfa, MOTIFS_ECART, nb, signe } from '@/lib/format';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Validations (en ligne uniquement) : réceptions comptées (quantités
 * facturées, écarts) et inventaires (motif par écart, autre personne que le compteur).
 */
export function Validations() {
  const [onglet, setOnglet] = useState<'receptions' | 'inventaires' | 'historique'>('receptions');
  const online = useOnline();
  return (
    <>
      <Head titre="Validations" sousTitre="Réceptions et inventaires en attente" />
      {!online ? <div className="banner-info">La validation nécessite du réseau : le stock théorique ne quitte jamais le serveur.</div> : null}
      <Tabs value={onglet} onChange={setOnglet} items={[['receptions', 'Réceptions'], ['inventaires', 'Inventaires'], ['historique', 'Historique']]} />
      {onglet === 'receptions' ? <Receptions status="counted" /> : onglet === 'inventaires' ? <Inventaires status="counted" /> : (
        <div className="g2">
          <Receptions status="validated" />
          <Inventaires status="validated" />
        </div>
      )}
    </>
  );
}

function Receptions({ status }: { status: string }) {
  const { data, isPending } = useQuery({ queryKey: ['receptions', status], queryFn: () => api<Hydra<PurchaseReceipt>>('/api/purchase_receipts', { query: { status, itemsPerPage: 50 } }) });
  const [sel, setSel] = useState<PurchaseReceipt | null>(null);
  if (isPending) return <Chargement />;
  return (
    <section className="card">
      <h2>Réceptions {status === 'validated' ? 'validées' : 'à valider'}</h2>
      {!data?.member.length ? <div className="empty">Aucune réception.</div> : (
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>N°</th><th>Fournisseur</th><th>BL</th><th>Date</th><th className="num">Casiers</th><th /></tr></thead>
            <tbody>
              {data.member.map((r) => (
                <tr key={r.id} className="click" onClick={() => setSel(r)}>
                  <td>{r.number}</td><td>{r.supplier?.name ?? '—'}</td><td>{r.deliveryNoteNumber ?? '—'}</td><td>{dateHeure(r.occurredAt)}</td>
                  <td className="num">{nb(r.totalCountedCrates)}</td>
                  <td>{status === 'validated' ? <Badge tone="t-green">Validée</Badge> : <button type="button" className="btn sm pri">Valider</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel ? <ValiderReception receipt={sel} onClose={() => setSel(null)} /> : null}
    </section>
  );
}

function ValiderReception({ receipt, onClose }: { receipt: PurchaseReceipt; onClose: () => void }) {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [facture, setFacture] = useState<Record<string, string>>(() => Object.fromEntries(receipt.lines.map((l) => [l.siteProduct ?? l.product, String(l.invoicedQuantity ?? l.countedQuantity)])));
  const validated = receipt.status === 'validated';
  const valider = async () => {
    try {
      const q = Object.fromEntries(receipt.lines.map((l) => [(l.siteProduct ?? l.product).split('/').pop()!, parseInt(facture[l.siteProduct ?? l.product] ?? '0', 10) || 0]));
      await api(`/api/purchase_receipts/${receipt.id}/validate`, { method: 'POST', body: { invoicedQuantities: q } });
      toast(`Réception ${receipt.number} validée : stock mis à jour.`);
      await qc.invalidateQueries({ queryKey: ['receptions'] });
      onClose();
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  return (
    <Modal
      titre={`Réception ${receipt.number}`}
      onClose={onClose}
      footer={
        <>
          <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/purchase_receipts/${receipt.id}/delivery-note.pdf`)}>Bon PDF</AsyncButton>
          {!validated ? <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => valider()}>Valider</AsyncButton> : null}
        </>
      }
    >
      <p className="muted">{receipt.supplier?.name ?? ''} {receipt.deliveryNoteNumber ? `· BL ${receipt.deliveryNoteNumber}` : ''} · {receipt.returnedEmpty} vides rendus{receipt.document?.contentUrl ? <> · <a href={receipt.document.contentUrl} target="_blank" rel="noreferrer">document</a></> : null}</p>
      <table style={{ minWidth: 0 }}>
        <thead><tr><th>Produit</th><th className="num">Compté</th><th className="num">Facturé</th><th className="num">Écart</th></tr></thead>
        <tbody>
          {receipt.lines.map((l) => {
            const cle = l.siteProduct ?? l.product;
            const f = parseInt(facture[cle] ?? '', 10);
            const discrepancy = Number.isNaN(f) ? 0 : l.countedQuantity - f;
            return (
              <tr key={l.siteProduct ?? l.product}>
                <td>{l.productName}</td>
                <td className="num">{l.countedQuantity}</td>
                <td className="num">{validated ? l.invoicedQuantity : <input className="input numin" type="number" min={0} value={facture[cle] ?? ''} onChange={(e) => setFacture({ ...facture, [cle]: e.target.value })} />}</td>
                <td className="num"><b className={discrepancy < 0 ? 'ecart-ko' : ''}>{signe(validated ? (l.discrepancy ?? 0) : discrepancy)}</b></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {validated && receipt.totalAmount !== undefined ? <p><b>Total : {fcfa(receipt.totalAmount)}</b> (dont consigne {fcfa(receipt.depositAmount)})</p> : null}
    </Modal>
  );
}

function Inventaires({ status }: { status: string }) {
  const { data, isPending } = useQuery({ queryKey: ['inventaires', status], queryFn: () => api<Hydra<StockCount>>('/api/stock_counts', { query: { status, itemsPerPage: 50 } }) });
  const [sel, setSel] = useState<StockCount | null>(null);
  if (isPending) return <Chargement />;
  return (
    <section className="card">
      <h2>Inventaires {status === 'validated' ? 'validés' : 'à valider'}</h2>
      {!data?.member.length ? <div className="empty">Aucun inventaire.</div> : (
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>N°</th><th>Compté par</th><th>Date</th><th className="num">Produits</th><th className="num">Valeur des écarts</th><th /></tr></thead>
            <tbody>
              {data.member.map((i) => (
                <tr key={i.id} className="click" onClick={() => setSel(i)}>
                  <td>{i.number}</td><td>{i.countedByName}</td><td>{dateHeure(i.occurredAt)}</td><td className="num">{i.lines.length}</td>
                  <td className="num">{i.discrepanciesValue !== undefined && status === 'validated' ? fcfa(i.discrepanciesValue) : '—'}</td>
                  <td>{status === 'validated' ? <Badge tone="t-green">Validé</Badge> : <button type="button" className="btn sm pri">Valider</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel ? <ValiderInventaire stockCount={sel} onClose={() => setSel(null)} /> : null}
    </section>
  );
}

function ValiderInventaire({ stockCount, onClose }: { stockCount: StockCount; onClose: () => void }) {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [reasons, setMotifs] = useState<Record<string, string>>({});
  const [resultat, setResultat] = useState<StockCount | null>(stockCount.status === 'validated' ? stockCount : null);
  const [erreur, setErreur] = useState<string | null>(null);
  const valider = async () => {
    setErreur(null);
    try {
      const body = { reasons: Object.fromEntries(Object.entries(reasons).filter(([, v]) => v).map(([k, v]) => [k.split('/').pop()!, v])) };
      const r = await api<StockCount>(`/api/stock_counts/${stockCount.id}/validate`, { method: 'POST', body });
      setResultat(r);
      toast(`Inventaire ${stockCount.number} validé : stock ajusté.`);
      await qc.invalidateQueries({ queryKey: ['inventaires'] });
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : messageErreur(e));
    }
  };
  const lines = resultat?.lines ?? stockCount.lines;
  return (
    <Modal
      titre={`Inventaire ${stockCount.number} · ${stockCount.countedByName ?? ''}`}
      onClose={onClose}
      footer={resultat ? <AsyncButton type="button" className="btn" onClick={() => ouvrirPdf(`/api/stock_counts/${stockCount.id}/report.pdf`)}>Rapport PDF</AsyncButton> : <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => valider()}>Valider</AsyncButton>}
    >
      <p className="muted">{resultat ? 'Écarts calculés par le serveur à partir du stock théorique photographié à la validation.' : 'Indiquez un motif pour chaque produit en écart : le serveur calcule les écarts à la validation.'}</p>
      <div className="tbl-wrap">
        <table style={{ minWidth: 0 }}>
          <thead><tr><th>Produit</th><th className="num">Pleins</th><th className="num">Vides</th>{resultat ? <><th className="num">Écart</th><th className="num">Valeur</th></> : null}<th>Motif</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.product}>
                <td>{l.productName}</td>
                <td className="num">{l.countedFull}{resultat ? <span className="muted"> / {l.expectedFull}</span> : null}</td>
                <td className="num">{l.countedEmpty ?? '—'}{resultat && l.countedEmpty !== null ? <span className="muted"> / {l.expectedEmpty}</span> : null}</td>
                {resultat ? <><td className="num">{signe(l.discrepancyFull ?? 0)} / {signe(l.discrepancyEmpty ?? 0)}</td><td className="num">{fcfa(l.discrepancyValue)}</td></> : null}
                <td>
                  {resultat ? (MOTIFS_ECART[l.reason ?? ''] ?? '—') : (
                    <select className="input" value={reasons[l.siteProduct ?? l.product] ?? ''} onChange={(e) => setMotifs({ ...reasons, [l.siteProduct ?? l.product]: e.target.value })}>
                      <option value="">— Aucun écart —</option>
                      {Object.entries(MOTIFS_ECART).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {erreur ? <p className="err" role="alert">{erreur}</p> : null}
      {resultat?.discrepanciesValue !== undefined ? <p><b>Valeur totale des écarts : {fcfa(resultat.discrepanciesValue)}</b></p> : null}
    </Modal>
  );
}
