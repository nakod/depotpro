import { useMemo, useState } from 'react';
import { Icon } from '@/theme/icons';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Hydra, PurchaseReceipt } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { PaymentRows } from '@/components/PaymentRows';
import { StatCards } from '@/components/StatCards';
import { useToast } from '@/components/Toast';
import { dateHeure, fcfa } from '@/lib/format';

export function ecartAchat(r: PurchaseReceipt): boolean {
  return r.status === 'validated' && r.lines.some((l) => (l.discrepancy ?? 0) !== 0);
}

export type FiltreAchat = 'a_valider' | 'ecart' | 'valides' | 'tous';

export const MESSAGE_ACHATS_A_VALIDER = 'Rien à valider. Tout est à jour.';

export function achatDansFiltre(r: PurchaseReceipt, cle: FiltreAchat): boolean {
  return cle === 'tous'
    || (cle === 'a_valider' && r.status === 'counted')
    || (cle === 'valides' && r.status === 'validated' && !ecartAchat(r))
    || (cle === 'ecart' && ecartAchat(r));
}

export function compterAchats(achats: PurchaseReceipt[], cle: FiltreAchat) {
  const liste = achats.filter((r) => achatDansFiltre(r, cle));
  return {
    n: liste.length,
    total: liste.reduce((a, r) => a + (r.totalAmount ?? 0), 0),
    crates: liste.reduce((a, r) => a + r.totalCountedCrates, 0),
  };
}

export function Achats({ nouveau }: { nouveau: string }) {
  const { hasRole } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const toast = useToast();
  const qc = useQueryClient();
  const [filtre, setFiltre] = useState<FiltreAchat>(gerant ? 'a_valider' : 'tous');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<PurchaseReceipt | null>(null);
  const [facture, setFacture] = useState<Record<string, string>>({});
  const [paiement, setPaiement] = useState(false);
  const [montants, setMontants] = useState<Record<string, string>>({});
  const [refs, setRefs] = useState<Record<string, string>>({});

  const { data, isPending, error } = useQuery({ queryKey: ['achats'], queryFn: () => api<Hydra<PurchaseReceipt>>('/api/purchase_receipts', { query: { itemsPerPage: 100 } }) });
  const achats = data?.member ?? [];
  const montant = (r: PurchaseReceipt) => r.totalAmount ?? 0;
  const liste = useMemo(
    () => achats.filter((r) => achatDansFiltre(r, filtre) && (!q || `${r.number} ${r.supplier?.name ?? ''} ${r.deliveryNoteNumber ?? ''}`.toLowerCase().includes(q.toLowerCase()))),
    [achats, filtre, q],
  );
  const compte = (cle: FiltreAchat) => compterAchats(achats, cle);
  const totaux = liste;

  const ouvrir = (r: PurchaseReceipt) => {
    setDetail(r);
    setPaiement(false);
    setMontants({});
    setRefs({});
    setFacture(Object.fromEntries(r.lines.map((l) => [l.siteProduct, String(l.invoicedQuantity ?? l.countedQuantity)])));
  };

  const valider = async (r: PurchaseReceipt) => {
    try {
      const qte = Object.fromEntries(r.lines.map((l) => [l.siteProduct.split('/').pop()!, parseInt(facture[l.siteProduct] ?? String(l.countedQuantity), 10) || 0]));
      const maj = await api<PurchaseReceipt>(`/api/purchase_receipts/${r.id}/validate`, { method: 'POST', body: { invoicedQuantities: qte } });
      toast(`Achat ${r.number} validé. Le stock est mis à jour.`);
      setDetail(maj);
      await qc.invalidateQueries({ queryKey: ['achats'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const regler = async (r: PurchaseReceipt) => {
    try {
      for (const [mode, valeur] of Object.entries(montants)) {
        const amount = parseInt(valeur || '0', 10);
        if (amount <= 0) continue;
        await api('/api/supplier_payments', { method: 'POST', body: { supplier: r.supplier?.['@id'], purchaseReceipt: r['@id'], mode, amount, externalReference: refs[mode] || null } });
      }
      toast('Règlement enregistré.');
      setPaiement(false);
      setDetail(null);
      await qc.invalidateQueries({ queryKey: ['achats'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <ListPage<PurchaseReceipt>
        titre="Achats"
        sousTitre="Achats et réceptions du site"
        action={gerant || hasRole('ROLE_STOREKEEPER') ? <Link className="btn pri big" to={nouveau}><Icon name="plus" />Nouvel achat</Link> : undefined}
        stats={<StatCards actif={filtre} onChange={(k) => setFiltre(k as FiltreAchat)} items={[
          { key: 'a_valider', label: 'À valider', count: compte('a_valider').n, value: gerant ? fcfa(compte('a_valider').total) : `${compte('a_valider').crates} casiers` },
          { key: 'ecart', label: 'Avec écart', count: compte('ecart').n, value: gerant ? fcfa(compte('ecart').total) : `${compte('ecart').crates} casiers` },
          { key: 'valides', label: 'Validés', count: compte('valides').n, value: gerant ? fcfa(compte('valides').total) : `${compte('valides').crates} casiers` },
          { key: 'tous', label: 'Tous', count: compte('tous').n, value: gerant ? fcfa(compte('tous').total) : `${compte('tous').crates} casiers` },
        ]} />}
        toolbar={<div className="search"><input className="input" aria-label="Rechercher un achat" placeholder="N° d’achat, fournisseur ou n° de bon" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        colonnes={[
          { titre: 'Achat', rendu: (r) => <><span className="main-t">{r.number}</span><span className="sub-t">{dateHeure(r.occurredAt)}</span></> },
          { titre: 'Fournisseur', rendu: (r) => <><b>{r.supplier?.name ?? '—'}</b><br /><span className="sub-t">{r.deliveryNoteNumber ? `BL ${r.deliveryNoteNumber}` : 'Sans n° de bon'}</span></> },
          { titre: 'Casiers', num: true, rendu: (r) => r.totalCountedCrates },
          ...(gerant ? [{ titre: 'Montant', num: true, rendu: (r: PurchaseReceipt) => fcfa(montant(r)) }] : []),
          { titre: 'Saisi par', rendu: (r) => r.countedByName ?? '—' },
          { titre: 'Statut', rendu: (r) => (r.status === 'validated' ? <span className={`badge ${ecartAchat(r) ? 't-amber' : 't-green'}`}>{ecartAchat(r) ? 'Validé avec écart' : 'Validé'}</span> : <span className="badge t-amber">À valider</span>) },
          ...(gerant ? [{ titre: '', rendu: (r: PurchaseReceipt) => (r.status === 'counted' ? <button type="button" className="btn sm pri" onClick={(e) => { e.stopPropagation(); ouvrir(r); }}>Valider</button> : null) }] : []),
        ]}
        lignes={liste}
        onLigne={ouvrir}
        chargement={isPending}
        erreur={error}
        vide={filtre === 'a_valider' ? MESSAGE_ACHATS_A_VALIDER : 'Aucun achat ne correspond.'}
        pied={<tr><td colSpan={gerant ? 6 : 5}>{totaux.length} achat(s) · {totaux.reduce((a, r) => a + r.totalCountedCrates, 0)} casiers</td>{gerant ? <td className="num">{fcfa(totaux.reduce((a, r) => a + montant(r), 0))}</td> : null}</tr>}
      />
      {!gerant ? <div className="banner info">Vous ne voyez ni les montants ni les quantités facturées : le comptage est à l’aveugle.</div> : null}

      <Drawer titre={detail ? `Achat ${detail.number}` : 'Achat'} open={!!detail} onClose={() => { setDetail(null); setPaiement(false); }} footer={detail && gerant ? (
        detail.status === 'counted' ? <AsyncButton type="button" className="btn pri" onClick={() => valider(detail)}>Valider l’achat</AsyncButton>
        : <><button type="button" className="btn" onClick={() => setDetail(null)}>Fermer</button><button type="button" className="btn pri" onClick={() => setPaiement(true)}>Régler le fournisseur</button></>
      ) : undefined}>
        {detail ? (
          <>
            <div className="rows">
              <div className="row"><span>Fournisseur</span><b>{detail.supplier?.name ?? '—'}</b></div>
              <div className="row"><span>Date</span><b>{dateHeure(detail.occurredAt)}</b></div>
              <div className="row"><span>N° du bon</span><b>{detail.deliveryNoteNumber || 'Sans n° de bon'}</b></div>
              <div className="row"><span>Compté par</span><b>{detail.countedByName ?? '—'}</b></div>
              <div className="row"><span>Statut</span><b>{detail.status === 'validated' ? (ecartAchat(detail) ? 'Validé avec écart' : 'Validé') : 'À valider'}</b></div>
              {detail.document?.contentUrl ? <div className="row"><span>Photo du bon</span><a href={detail.document.contentUrl} target="_blank" rel="noreferrer">Ouvrir</a></div> : null}
            </div>
            <div className="tbl-wrap">
              <table style={{ minWidth: 0 }}>
                <thead><tr><th>Produit</th><th className="num">Compté</th>{gerant ? <><th className="num">Facturé</th><th className="num">Écart</th></> : null}</tr></thead>
                <tbody>
                  {detail.lines.map((l) => {
                    const f = parseInt(facture[l.siteProduct] ?? String(l.countedQuantity), 10);
                    const e = l.countedQuantity - (Number.isNaN(f) ? l.countedQuantity : f);
                    return (
                      <tr key={l.siteProduct}>
                        <td>{l.productName}</td>
                        <td className="num">{l.countedQuantity}</td>
                        {gerant ? <>
                          <td className="num">{detail.status === 'validated' ? l.invoicedQuantity : <input className="input numin" type="number" min={0} value={facture[l.siteProduct] ?? ''} onChange={(ev) => setFacture({ ...facture, [l.siteProduct]: ev.target.value })} />}</td>
                          <td className="num"><b className={e < 0 ? 'ecart-ko' : ''}>{e > 0 ? `+${e}` : e}</b></td>
                        </> : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {gerant && detail.status === 'validated' && detail.totalAmount !== undefined ? <p><b>Montant : {fcfa(detail.totalAmount)}</b> (dont consigne {fcfa(detail.depositAmount ?? 0)})</p> : null}
            {paiement && detail.supplier ? (
              <PaymentRows
                variante="achat"
                total={detail.totalAmount ?? 0}
                fournisseur={detail.supplier.name}
                montants={montants}
                onMontant={(mode, m) => setMontants({ ...montants, [mode]: String(m) })}
                references={refs}
                onReference={(mode, r) => setRefs({ ...refs, [mode]: r })}
              />
            ) : null}
            {paiement && detail.supplier ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}><AsyncButton type="button" className="btn pri" onClick={() => regler(detail)}>Enregistrer le règlement</AsyncButton></div> : null}
          </>
        ) : null}
      </Drawer>
    </>
  );
}
