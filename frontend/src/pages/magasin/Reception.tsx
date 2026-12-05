import { useEffect, useState } from 'react';
import { api, upload } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { PurchaseReceipt as ReceptionApi } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Dot, Head } from '@/components/ui';
import { nb } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { enqueue } from '@/offline/queue';
import { useFournisseurs, useProduits } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Réception fournisseur (maquette appro.html), comptage À L'AVEUGLE : le
 * magasinier saisit ce qu'il compte, sans jamais voir la facture. Photo du
 * document (caméra). Hors ligne : file d'envoi (reception.compter).
 */
interface Brouillon {
  supplier: string;
  deliveryNoteNumber: string;
  orderNumber: string;
  invoiceNumber: string;
  immatriculation: string;
  emptyCrates: number;
  quantites: Record<string, string>;
  comment: string;
}

const VIDE: Brouillon = { supplier: '', deliveryNoteNumber: '', orderNumber: '', invoiceNumber: '', immatriculation: '', emptyCrates: 0, quantites: {}, comment: '' };

/** Lignes de comptage : fiche du catalogue du site. */
export function lignesReceptionPayload(lignes: { id: string; q: number }[], produits: { id: string; '@id': string }[]) {
  return lignes.map((l) => ({ siteProduct: produits.find((p) => p.id === l.id)!['@id'], quantity: l.q }));
}

export function PurchaseReceipt() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const produits = useProduits().items.filter((p) => p.active);
  const fournisseurs = useFournisseurs().items;
  const [b, setB] = useState<Brouillon>(VIDE);
  const [photo, setPhoto] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const cle = cleBrouillon('reception', me?.phone ?? '');

  useEffect(() => {
    void lire<Brouillon>(cle).then((d) => d && setB(d));
  }, [cle]);
  useEffect(() => {
    void ecrire(cle, b);
  }, [cle, b]);

  const lines = Object.entries(b.quantites)
    .map(([id, q]) => ({ id, q: parseInt(q, 10) }))
    .filter((l) => !Number.isNaN(l.q) && l.q > 0);
  const total = lines.reduce((s, l) => s + l.q, 0);

  const enregistrer = async () => {
    setEnvoi(true);
    try {
      let document: string | null = null;
      if (photo && online) {
        const media = await upload<{ '@id': string }>(photo);
        document = media['@id'];
      }
      const payload = {
        id: uuidv7(),
        supplier: b.supplier || null,
        deliveryNoteNumber: b.deliveryNoteNumber || null,
        orderNumber: b.orderNumber || null,
        invoiceNumber: b.invoiceNumber || null,
        truckPlate: b.immatriculation || null,
        returnedEmpty: b.emptyCrates,
        comment: b.comment || null,
        document,
        lines: lignesReceptionPayload(lines, produits),
        occurredAt: new Date().toISOString(),
      };
      if (online) {
        try {
          const r = await api<ReceptionApi>('/api/purchase_receipts', { method: 'POST', body: payload });
          toast(`Réception ${r.number} enregistrée : ${r.totalCountedCrates} casiers. En attente de validation par le gérant.`);
        } catch (e) {
          if (!(e instanceof ApiError) || !e.reseau) throw e;
          await enqueue('receipt.count', payload);
          toast('Réseau coupé : réception gardée sur l’appareil.');
        }
      } else {
        await enqueue('receipt.count', payload);
        toast('Hors ligne : réception enregistrée sur l’appareil (photo à reprendre en ligne).');
      }
      setB(VIDE);
      setPhoto(null);
      await effacer(cle);
    } catch (e) {
      toast(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Head titre="Réception fournisseur" sousTitre="Comptez ce que vous recevez : les quantités facturées ne sont pas affichées." />
      <div className="split">
        <section className="card">
          <div className="card-h"><div><h2>Casiers reçus</h2><p className="sub">Saisie à l'aveugle, produit par produit.</p></div></div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Produit</th><th className="num">Casiers comptés</th></tr></thead>
              <tbody>
                {produits.map((p) => (
                  <tr key={p.id}>
                    <td><div className="prod"><Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} /><div><b>{p.name}</b><span>{p.format}</span></div></div></td>
                    <td className="num">
                      <input className="input numin" type="number" min={0} inputMode="numeric" aria-label={`Casiers reçus ${p.name}`} value={b.quantites[p.id] ?? ''}
                        onChange={(e) => setB((x) => ({ ...x, quantites: { ...x.quantites, [p.id]: e.target.value } }))} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card form">
          <h2>Livraison</h2>
          <div className="field">
            <label htmlFor="f">Fournisseur</label>
            <select id="f" className="input" value={b.supplier} onChange={(e) => setB({ ...b, supplier: e.target.value })}>
              <option value="">—</option>
              {fournisseurs.map((f) => <option key={f.id} value={f['@id']}>{f.name}</option>)}
            </select>
          </div>
          <div className="g2">
            <div className="field"><label htmlFor="bl">N° bon de livraison</label><input id="bl" className="input" value={b.deliveryNoteNumber} onChange={(e) => setB({ ...b, deliveryNoteNumber: e.target.value })} /></div>
            <div className="field"><label htmlFor="im">Immatriculation du camion</label><input id="im" className="input" value={b.immatriculation} onChange={(e) => setB({ ...b, immatriculation: e.target.value })} /></div>
            <div className="field"><label htmlFor="bc">N° commande (si présent)</label><input id="bc" className="input" value={b.orderNumber} onChange={(e) => setB({ ...b, orderNumber: e.target.value })} /></div>
            <div className="field"><label htmlFor="fa">N° facture (si présent)</label><input id="fa" className="input" value={b.invoiceNumber} onChange={(e) => setB({ ...b, invoiceNumber: e.target.value })} /></div>
          </div>
          <div className="field">
            <label htmlFor="emptyCrates">Casiers vides rendus au chauffeur</label>
            <input id="emptyCrates" className="input" type="number" min={0} value={b.emptyCrates} onChange={(e) => setB({ ...b, emptyCrates: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
          </div>
          <div className="field">
            <label htmlFor="ph">Photo du document</label>
            <input id="ph" className="input" style={{ paddingTop: 8 }} type="file" accept="image/*,application/pdf" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            {photo && !online ? <small className="muted">La photo sera à joindre une fois en ligne.</small> : null}
          </div>
          <div className="field"><label htmlFor="co">Commentaire</label><input id="co" className="input" value={b.comment} onChange={(e) => setB({ ...b, comment: e.target.value })} /></div>
          <div className="rows">
            <div className="row"><span>Casiers comptés</span><b>{nb(total)} casiers</b></div>
            <div className="row"><span>Vides rendus</span><b>{nb(b.emptyCrates)} casiers</b></div>
          </div>
          <AsyncButton type="button" className="btn pri" disabled={!lines.length || envoi || lectureSeule} onClick={() => enregistrer()}>
            <Icon name="check" />Enregistrer la réception
          </AsyncButton>
        </section>
      </div>
    </>
  );
}
