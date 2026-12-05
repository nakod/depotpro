import { useEffect, useMemo, useState } from 'react';
import { api, ouvrirPdf } from '@/api/http';
import { ApiError } from '@/api/errors';
import type { Customer, Sale as VenteApi, SiteProduct } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { prochainTicket } from '@/auth/device';
import { useToast } from '@/components/Toast';
import { Dot, Head } from '@/components/ui';
import { dansLePlafond, modesAutorises, totauxVente, type CrateMode } from '@/lib/calculs';
import { fcfa, nb, MODES_PAIEMENT } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { enqueue } from '@/offline/queue';
import { rafraichirReferentiel, useClients, useProduits } from '@/offline/referentiel';
import { appliquerDeltas } from '@/offline/stockLocal';
import { useFile } from '@/offline/useFile';
import { useOnline } from '@/offline/useOnline';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Nouvelle vente (maquette vente.html + app.js initVente) : grille de
 * produits, ticket, vides rapportés, consigne, paiement. En ligne : POST
 * /api/ventes ; hors ligne (ou réseau coupé pendant l'envoi) : file d'envoi
 * avec UUID et numéro de ticket tirés sur l'appareil.
 */
interface Brouillon {
  panier: Record<string, number>;
  clientId: string;
  returned: number;
  modeEmb: CrateMode;
  pay: string;
}

interface TicketImprime {
  number: string;
  date: string;
  customer: string;
  lines: { name: string; quantity: number; prix: number }[];
  subtotal: number;
  deposit: number;
  manquants: number;
  returned: number;
  total: number;
  mode: string;
  seller: string;
  site: string;
  venteId: string | null;
  horsLigne: boolean;
}

const VIDE: Brouillon = { panier: {}, clientId: '', returned: 0, modeEmb: 'pay_deposit', pay: 'cash' };

/** Lignes envoyées à l'API : la fiche du catalogue du site porte le produit. */
export function lignesVentePayload(lines: { product: SiteProduct; quantity: number }[]) {
  return lines.map((l) => ({ siteProduct: l.product['@id'], quantity: l.quantity, unitPrice: l.product.salePrice }));
}

export function Sale() {
  const { me, hasRole, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const produitsQ = useProduits();
  const clientsQ = useClients();
  const { ops } = useFile(false);
  const [b, setB] = useState<Brouillon>(VIDE);
  const [scan, setScan] = useState('');
  const [reference, setReference] = useState('');
  const [depasser, setDepasser] = useState(false);
  const [reason, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [dernier, setDernier] = useState<TicketImprime | null>(null);
  const compte = me?.phone ?? me?.id ?? '';
  const cle = cleBrouillon('ticket', compte);

  // Brouillon gardé dans IndexedDB : survit à la fermeture de l'application.
  useEffect(() => {
    void lire<Brouillon>(cle).then((d) => d && setB(d));
  }, [cle]);
  useEffect(() => {
    void ecrire(cle, b);
  }, [cle, b]);

  const produits = useMemo(() => appliquerDeltas(produitsQ.items.filter((p) => p.active && p.salePrice), ops), [produitsQ.items, ops]);
  const parId = useMemo(() => new Map(produits.map((p) => [p.id, p])), [produits]);
  const customer: Customer | undefined = clientsQ.items.find((c) => c.id === b.clientId);
  const comptoir = !customer;
  const autorises = modesAutorises(comptoir);
  const crateDeposit = me?.activeSite?.crateDeposit ?? 3600;

  const lines = Object.entries(b.panier)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ product: parId.get(id), quantity: q }))
    .filter((l): l is { product: SiteProduct; quantity: number } => !!l.product);
  const t = totauxVente(
    lines.map((l) => ({ produitId: l.product.id, quantity: l.quantity, unitPrice: l.product.salePrice ?? 0, deposit: l.product.deposit })),
    b.returned,
    b.modeEmb,
    crateDeposit,
  );
  const credit = b.pay === 'credit' ? t.total : 0;
  const plafondOk = !customer || credit === 0 || dansLePlafond(customer.moneyBalance, customer.creditLimit, credit);
  const manager = hasRole('ROLE_MANAGER');

  // Client comptoir : ni crédit, ni « au compte » (app.js initVente).
  useEffect(() => {
    if (comptoir && (b.pay === 'credit' || b.modeEmb === 'on_account')) {
      setB((x) => ({ ...x, pay: x.pay === 'credit' ? 'cash' : x.pay, modeEmb: 'pay_deposit' }));
    }
  }, [comptoir, b.pay, b.modeEmb]);

  const maj = (patch: Partial<Brouillon>) => setB((x) => ({ ...x, ...patch }));
  const ajouter = (id: string, delta: number) => setB((x) => ({ ...x, panier: { ...x.panier, [id]: Math.max(0, (x.panier[id] ?? 0) + delta) } }));

  const filtres = produits.filter((p) => `${p.name} ${p.format ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(scan.toLowerCase()));

  const valider = async () => {
    if (!lines.length || envoi) return;
    if (!plafondOk && !(manager && depasser && reason.trim())) {
      toast(`Plafond de crédit dépassé pour ${customer?.name}.`);
      return;
    }
    setEnvoi(true);
    const id = uuidv7();
    const number = me?.device?.active ? prochainTicket(me.device.ticketPrefix, me.device.lastTicketCounter) : undefined;
    const payload: Record<string, unknown> = {
      id,
      number,
      customer: customer ? customer['@id'] : null,
      lines: lignesVentePayload(lines),
      returnedEmpty: t.returnedEmpty,
      crateMode: b.modeEmb,
      paymentMethod: b.pay,
      externalReference: reference || null,
      exceedLimit: depasser,
      overrideReason: reason || null,
      occurredAt: new Date().toISOString(),
    };
    let ticket: TicketImprime = {
      number: number ?? '(numéro attribué par le serveur)',
      date: new Date().toLocaleString('fr-FR'),
      customer: customer?.name ?? 'Comptoir',
      lines: lines.map((l) => ({ name: l.product.name, quantity: l.quantity, prix: l.product.salePrice ?? 0 })),
      subtotal: t.subtotal,
      deposit: t.depositAmount,
      manquants: t.manquants,
      returned: t.returnedEmpty,
      total: t.total,
      mode: MODES_PAIEMENT[b.pay] ?? b.pay,
      seller: me?.fullName ?? '',
      site: me?.activeSite?.name ?? '',
      venteId: null,
      horsLigne: true,
    };
    try {
      if (online) {
        try {
          const v = await api<VenteApi>('/api/sales', { method: 'POST', body: payload });
          ticket = { ...ticket, number: v.number, total: v.total, subtotal: v.subtotal, deposit: v.depositAmount, venteId: v.id, horsLigne: false };
          toast(`Vente ${v.number} enregistrée · ${fcfa(v.total)} · ${MODES_PAIEMENT[b.pay]}. Stock mis à jour.`);
          void rafraichirReferentiel();
        } catch (e) {
          if (!(e instanceof ApiError) || !e.reseau) throw e;
          await enqueue('sale.create', payload);
          toast(`Réseau coupé : vente ${ticket.number} gardée et envoyée au retour du réseau.`);
        }
      } else {
        await enqueue('sale.create', payload);
        toast(`Hors ligne : vente ${ticket.number} enregistrée sur l'appareil.`);
      }
      setDernier(ticket);
      setB({ ...VIDE, pay: b.pay });
      setReference('');
      setDepasser(false);
      setMotif('');
      await effacer(cle);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Vente refusée.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Head
        titre="Nouvelle vente"
        sousTitre={`Ticket ouvert par ${me?.firstName ?? me?.fullName ?? ''}${me?.device ? ` · ${me.device.label}` : ''}`}
        actions={
          <div className="search">
            <Icon name="search" />
            <input className="input" aria-label="Rechercher un produit" placeholder="Rechercher un produit ou scanner un code" value={scan} onChange={(e) => setScan(e.target.value)} />
          </div>
        }
      />
      <div className="split-r">
        <section className="card" aria-labelledby="t-pr">
          <div className="card-h">
            <div>
              <h2 id="t-pr">Produits</h2>
              <p className="sub">Prix de gros au casier. Touchez pour ajouter au ticket.</p>
            </div>
          </div>
          {produitsQ.isPending && !produits.length ? <div className="empty">Chargement du catalogue…</div> : null}
          <div className="pgrid">
            {filtres.map((p) => (
              <button key={p.id} type="button" className="pcard" onClick={() => ajouter(p.id, 1)}>
                <Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} />
                <b>{p.name}</b>
                <span>
                  {p.format}{p.fullCrates !== undefined ? ` · ${nb(p.fullCrates)} en stock` : ''}
                </span>
                <strong>{fcfa(p.salePrice)}</strong>
              </button>
            ))}
          </div>
        </section>

        <section className="card ticket" aria-labelledby="t-tk">
          <div className="card-h">
            <div>
              <h2 id="t-tk">Ticket</h2>
              <p className="sub">{new Date().toLocaleDateString('fr-FR')}{online ? '' : ' · hors ligne'}</p>
            </div>
            <button type="button" className="btn sm" onClick={() => maj({ panier: {} })}>Vider</button>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label htmlFor="customer">Client</label>
            <select className="input" id="customer" value={b.clientId} onChange={(e) => maj({ clientId: e.target.value })}>
              <option value="">Client comptoir (passage)</option>
              {clientsQ.items.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.district ? ` — ${c.district}` : ''}
                </option>
              ))}
            </select>
            {customer ? (
              <small className="muted">
                Doit {fcfa(customer.moneyBalance)} · {customer.crateBalance} casier(s) · crédit disponible {fcfa(customer.availableCredit)}
              </small>
            ) : null}
          </div>

          {lines.length ? (
            lines.map(({ product: p, quantity }) => (
              <div className="line" key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <span>
                    {p.format} · {fcfa(p.salePrice)}
                  </span>
                </div>
                <div className="qty">
                  <button type="button" aria-label={`Retirer un casier de ${p.name}`} onClick={() => ajouter(p.id, -1)}>−</button>
                  <output>{quantity}</output>
                  <button type="button" aria-label={`Ajouter un casier de ${p.name}`} onClick={() => ajouter(p.id, 1)}>+</button>
                </div>
                <b style={{ fontVariantNumeric: 'tabular-nums' }}>{fcfa(quantity * (p.salePrice ?? 0))}</b>
              </div>
            ))
          ) : (
            <div className="empty">Touchez un produit pour l'ajouter au ticket</div>
          )}

          <div className="field" style={{ margin: '16px 0 0' }}>
            <label htmlFor="returned">Casiers vides rapportés par le client</label>
            <input className="input" id="returned" type="number" min={0} inputMode="numeric" value={b.returned} onChange={(e) => maj({ returned: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
          </div>

          {t.manquants > 0 ? (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Emballages manquants</div>
              <div className="seg">
                <button type="button" className={b.modeEmb === 'pay_deposit' ? 'on' : ''} aria-pressed={b.modeEmb === 'pay_deposit'} onClick={() => maj({ modeEmb: 'pay_deposit' })}>Payer la consigne</button>
                <button type="button" className={b.modeEmb === 'on_account' ? 'on' : ''} aria-pressed={b.modeEmb === 'on_account'} disabled={!autorises.onAccount} onClick={() => maj({ modeEmb: 'on_account' })}>Inscrire au compte</button>
              </div>
            </div>
          ) : null}

          <div className="rows" style={{ marginTop: 14 }}>
            <div className="row"><span>Sous-total boissons</span><b>{fcfa(t.subtotal)}</b></div>
            <div className="row"><span>Casiers consignés sortis / rendus</span><b>{t.depositedCrates} / {t.returnedEmpty}</b></div>
            <div className="row">
              <span>Consigne due</span>
              <b>{t.manquants ? (b.modeEmb === 'pay_deposit' ? `${fcfa(t.depositAmount)} (${t.manquants} casier${t.manquants > 1 ? 's' : ''})` : `${t.manquants} casier${t.manquants > 1 ? 's' : ''} au compte client`) : 'Aucun'}</b>
            </div>
            <div className="row total"><span>Total à encaisser</span><b>{fcfa(t.total)}</b></div>
          </div>

          <div style={{ fontSize: 13, fontWeight: 600, margin: '14px 0 6px' }}>Mode de paiement</div>
          <div className="seg">
            {(['cash', 'mtn_momo', 'moov_money', 'credit'] as const).map((m) => (
              <button key={m} type="button" className={b.pay === m ? 'on' : ''} aria-pressed={b.pay === m} disabled={m === 'credit' && !autorises.credit} onClick={() => maj({ pay: m })}>
                {m === 'credit' ? 'À crédit' : MODES_PAIEMENT[m]}
              </button>
            ))}
          </div>
          {b.pay === 'mtn_momo' || b.pay === 'moov_money' ? (
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="ref">N° de transaction (rapprochement)</label>
              <input id="ref" className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          ) : null}
          {!plafondOk ? (
            <div className="banner-info" style={{ marginTop: 10 }}>
              <span>Plafond dépassé : crédit disponible {fcfa(customer?.availableCredit)}.</span>
              {manager ? (
                <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={depasser} onChange={(e) => setDepasser(e.target.checked)} /> Dépasser (gérant)
                </label>
              ) : null}
              {manager && depasser ? <input className="input" placeholder="Motif du dépassement" value={reason} onChange={(e) => setMotif(e.target.value)} /> : null}
            </div>
          ) : null}

          <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: 8, marginTop: 16 }}>
            <button type="button" className="btn" aria-label="Imprimer le dernier ticket" disabled={!dernier} onClick={() => window.print()}>
              <Icon name="print" />
            </button>
            <AsyncButton type="button" className="btn pri" disabled={!lines.length || envoi || lectureSeule} onClick={() => valider()}>
              <Icon name="check" />
              {envoi ? 'Enregistrement…' : 'Valider la vente'}
            </AsyncButton>
          </div>
          {dernier ? (
            <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
              Dernier ticket : <b>{dernier.number}</b> · {fcfa(dernier.total)}
              {dernier.venteId && online ? (
                <>
                  {' · '}
                  <AsyncButton type="button" className="btn sm" onClick={() => ouvrirPdf(`/api/sales/${dernier.venteId}/ticket.pdf`)}>PDF</AsyncButton>
                </>
              ) : null}
            </p>
          ) : null}
        </section>
      </div>

      {dernier ? (
        <div className="ticket-print" aria-hidden="true">
          <h3>{dernier.site}</h3>
          <div style={{ textAlign: 'center' }}>Ticket {dernier.number}<br />{dernier.date} · {dernier.seller}<br />Client : {dernier.customer}</div>
          <hr />
          {dernier.lines.map((l) => (
            <div key={l.name} className="l"><span>{l.quantity} × {l.name}</span><span>{nb(l.quantity * l.prix)}</span></div>
          ))}
          <hr />
          <div className="l"><span>Sous-total</span><span>{nb(dernier.subtotal)}</span></div>
          <div className="l"><span>Vides rendus</span><span>{dernier.returned}</span></div>
          {dernier.deposit ? <div className="l"><span>Consigne ({dernier.manquants})</span><span>{nb(dernier.deposit)}</span></div> : null}
          <div className="l"><b>TOTAL</b><b>{fcfa(dernier.total)}</b></div>
          <div className="l"><span>Paiement</span><span>{dernier.mode}</span></div>
          <hr />
          <div style={{ textAlign: 'center' }}>Merci de votre visite{dernier.horsLigne ? ' · enregistré hors ligne' : ''}</div>
        </div>
      ) : null}
    </>
  );
}
