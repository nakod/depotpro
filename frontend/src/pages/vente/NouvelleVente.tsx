import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { CashSession, Categorie, Customer, Hydra, Sale, SiteProduct } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { NouveauClientDrawer } from '@/components/NouveauClientDrawer';
import { libelleType } from '@/pages/clients/Clients';
import { AmountInput } from '@/components/AmountInput';
import { AsyncButton } from '@/components/AsyncButton';
import { CategoryChips, TOUTES_CATEGORIES } from '@/components/CategoryChips';
import { Combo } from '@/components/Combo';
import { Drawer } from '@/components/Drawer';
import { EcranFin } from '@/components/EcranFin';
import { NewProductDrawer } from '@/components/NewProductDrawer';
import { Icon } from '@/theme/icons';
import { EditorLayout } from '@/layout/EditorLayout';
import { etatPaiement, PaymentRows } from '@/components/PaymentRows';
import { ProductTiles } from '@/components/ProductTiles';
import { QtyStepper } from '@/components/QtyStepper';
import { useToast } from '@/components/Toast';
import { fcfa, nb } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { consigner, ecrireAttente, listerAttente, prochainLibelle, refusMiseEnAttente, sans, stockInsuffisant, type PanierAttente } from '@/offline/paniers';
import { PaniersAttenteDrawer } from '@/components/PaniersAttenteDrawer';
import { enqueue } from '@/offline/queue';
import { rafraichirReferentiel } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';

interface Draft {
  panier: Record<string, number>;
  clientId: string;
  returned: number;
  crateMode: 'pay_deposit' | 'on_account';
  pay: Record<string, string>;
  refs: Record<string, string>;
}

const VIDE: Draft = { panier: {}, clientId: '', returned: 0, crateMode: 'pay_deposit', pay: {}, refs: {} };

/** Paiements non nuls du brouillon, un objet par mode (même forme que POST /api/sales). */
export function paiementsSaisis(pay: Record<string, string>, refs: Record<string, string>) {
  return Object.entries(pay)
    .filter(([, v]) => parseInt(v || '0', 10) > 0)
    .map(([mode, amount]) => ({ mode, amount: parseInt(amount, 10), externalReference: refs[mode] || undefined }));
}

/** Corps exact envoyé à POST /api/sales (et à la file hors ligne sale.create). */
export function corpsVente({
  id, client, lignes, d, gerant, motif,
}: {
  id: string;
  client: Customer | undefined;
  lignes: { produit: SiteProduct; quantity: number }[];
  d: Draft;
  gerant: boolean;
  motif: string;
}): Record<string, unknown> {
  return {
    id,
    customer: client?.['@id'] ?? null,
    lines: lignes.map((l) => ({ siteProduct: l.produit['@id'], quantity: l.quantity })),
    returnedEmpty: d.returned,
    crateMode: d.crateMode,
    payments: paiementsSaisis(d.pay, d.refs),
    exceedLimit: gerant && motif.trim().length >= 5,
    overrideReason: motif || null,
    occurredAt: new Date().toISOString(),
  };
}

export function peutContinuerVente(nbLignes: number, caisseOk: boolean): boolean {
  return nbLignes > 0 && caisseOk;
}

export function NouvelleVente({ liste, profil }: { liste: string; profil: 'seller' | 'manager' }) {
  const { me } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const online = useOnline();
  const cle = cleBrouillon('vente-v2', me?.phone ?? '');
  const [d, setD] = useState<Draft>(VIDE);
  const [step, setStep] = useState(1);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(TOUTES_CATEGORIES);
  const [ouvert, setOuvert] = useState(false);
  const [fond, setFond] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [derniere, setDerniere] = useState<{
    number: string; total: number; id?: string; clientName: string; quantity: number; monnaie: number;
    lines: { name: string; quantity: number; prix: number }[]; date: string; seller: string; site: string; horsLigne: boolean;
  } | null>(null);
  const [motif, setMotif] = useState('');
  const [clientDrawer, setClientDrawer] = useState<string | null>(null);
  const [nouveauProduit, setNouveauProduit] = useState<string | null>(null);
  const [attente, setAttente] = useState<PanierAttente[]>([]);
  const [attenteOuverte, setAttenteOuverte] = useState(false);
  const gerant = profil === 'manager';

  const { data: produits = [] } = useQuery({ queryKey: ['catalogue-vente'], queryFn: () => api<Hydra<SiteProduct>>('/api/site_products', { query: { itemsPerPage: 200, active: true } }).then((r) => r.member) });
  const { data: categories = [] } = useQuery({ queryKey: ['categories-vente'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200, active: true } }).then((r) => r.member) });
  const { data: clients = [] } = useQuery({ queryKey: ['clients-vente'], queryFn: () => api<Hydra<Customer>>('/api/customers', { query: { itemsPerPage: 200 } }).then((r) => r.member) });
  const { data: caisse } = useQuery({ queryKey: ['caisse-courante'], queryFn: () => api<CashSession>('/api/cash_sessions/current'), retry: false, enabled: !gerant });
  const [reprise, setReprise] = useState(false);
  const [charge, setCharge] = useState(false);

  useEffect(() => {
    void lire<Draft>(cle).then((x) => {
      if (x && x.panier && Object.keys(x.panier).length) {
        setD(x);
        setReprise(true);
      }
      setCharge(true);
    });
  }, [cle]);
  useEffect(() => {
    if (charge) void ecrire(cle, d);
  }, [cle, d, charge]);

  useEffect(() => {
    if (!categories.length) return;
    const ids = new Set(categories.map((c) => c.id));
    if (cat !== TOUTES_CATEGORIES && !ids.has(cat)) setCat(TOUTES_CATEGORIES);
  }, [categories, cat]);
  useEffect(() => {
    if (reprise) toast('Vente en cours reprise (brouillon gardé sur l’appareil).');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reprise]);

  const client = clients.find((c) => c.id === d.clientId);
  const lignes = Object.entries(d.panier)
    .filter(([, qte]) => qte > 0)
    .map(([id, quantity]) => ({ produit: produits.find((p) => p.id === id), quantity }))
    .filter((l): l is { produit: SiteProduct; quantity: number } => !!l.produit);
  const consignes = lignes.reduce((a, l) => a + (l.produit.deposit ? l.quantity : 0), 0);
  const manquants = Math.max(0, consignes - d.returned);
  const subtotal = lignes.reduce((a, l) => a + l.quantity * l.produit.salePrice, 0);
  const depositAmount = d.crateMode === 'pay_deposit' ? manquants * (me?.activeSite?.crateDeposit ?? 3600) : 0;
  const total = subtotal + depositAmount;
  const etat = etatPaiement({ variante: 'vente', total, montants: d.pay, references: d.refs, credit: client ? { comptoir: false, doit: client.moneyBalance, plafond: client.creditLimit, peutDepasser: gerant, motif, onMotif: setMotif } : { comptoir: true, doit: 0, plafond: 0, peutDepasser: false, motif: '' } });
  const filtres = produits.filter((p) => {
    const okCat = cat === TOUTES_CATEGORIES || (p.category ?? '').endsWith(`/${cat}`);
    return okCat && (!q || `${p.name} ${p.format ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  });
  const caisseOk = gerant || !!caisse;
  const peutValider = lignes.length > 0 && caisseOk && etat.valide;

  const maj = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const qte = (id: string, n: number) => {
    const panier = { ...d.panier };
    if (n > 0) panier[id] = n;
    else delete panier[id];
    maj({ panier });
  };

  // ---- Paniers en attente (point 26) ----
  useEffect(() => {
    void listerAttente(me?.phone ?? '').then(setAttente);
  }, [me?.phone]);
  const persister = async (liste: PanierAttente[]) => {
    setAttente(liste);
    await ecrireAttente(me?.phone ?? '', liste);
  };
  const casiersDuPanier = lignes.reduce((a, l) => a + l.quantity, 0);
  const instantane = (liste: PanierAttente[]): PanierAttente => ({
    id: uuidv7(),
    label: prochainLibelle(liste, client?.name),
    clientId: d.clientId,
    panier: d.panier,
    returned: d.returned,
    crateMode: d.crateMode,
    n: casiersDuPanier,
    total,
    at: new Date().toISOString(),
    by: me?.fullName ?? '',
  });
  const mettreEnAttente = async () => {
    const refus = refusMiseEnAttente(attente, lignes.length);
    if (refus) return toast(refus);
    const p = instantane(attente);
    await persister([...attente, p]);
    await consigner({ type: 'attente', by: p.by, label: p.label, n: p.n, total: p.total });
    setD(VIDE);
    setStep(1);
    setMotif('');
    toast(`Panier « ${p.label} » mis en attente. Vous pouvez servir un autre client.`);
  };
  const reprendre = async (id: string) => {
    const p = attente.find((x) => x.id === id);
    if (!p) return;
    let liste = sans(attente, id);
    let suite = '';
    if (lignes.length) {
      // une vente est en cours : elle part en attente à son tour, rien n'est perdu
      const courant = instantane(liste);
      liste = [...liste, courant];
      suite = ` La vente en cours est passée en attente (« ${courant.label} »).`;
      await consigner({ type: 'attente', by: courant.by, label: courant.label, n: courant.n, total: courant.total });
    }
    await persister(liste);
    await consigner({ type: 'reprise', by: p.by, label: p.label, n: p.n, total: p.total });
    setD({ ...VIDE, panier: p.panier, clientId: p.clientId, returned: p.returned, crateMode: p.crateMode });
    setStep(1);
    setMotif('');
    setAttenteOuverte(false);
    const bas = stockInsuffisant(p.panier, (pid) => {
      const prod = produits.find((x) => x.id === pid);
      return prod ? { nom: prod.name, plein: prod.fullCrates ?? null } : undefined;
    });
    toast(`Panier « ${p.label} » repris.${suite}${bas.length ? ` Stock insuffisant maintenant : ${bas.join(', ')}.` : ''}`);
  };
  const supprimer = async (id: string) => {
    const p = attente.find((x) => x.id === id);
    if (!p) return;
    await persister(sans(attente, id));
    await consigner({ type: 'supprime', by: me?.fullName ?? '', label: p.label, n: p.n, total: p.total });
    toast(`Panier « ${p.label} » supprimé. Le gérant en est informé.`);
  };

  const ouvrirCaisse = async () => {
    try {
      await api('/api/cash_sessions', { method: 'POST', body: { openingFloat: parseInt(fond || '0', 10) || 0 } });
      toast('Caisse ouverte. Vous pouvez vendre.');
      setOuvert(false);
      await qc.invalidateQueries({ queryKey: ['caisse-courante'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const valider = async () => {
    if (!peutValider || envoi) return;
    setEnvoi(true);
    const id = uuidv7();
    const body = corpsVente({ id, client, lignes, d, gerant, motif });
    const paye = Object.values(d.pay).reduce((a, v) => a + (parseInt(v || '0', 10) || 0), 0);
    try {
      let sale: Sale | null = null;
      let horsLigne = !online;
      if (online) {
        try {
          sale = await api<Sale>('/api/sales', { method: 'POST', body });
        } catch (e) {
          if (!(e instanceof ApiError) || !e.reseau) throw e;
          await enqueue('sale.create', body);
          horsLigne = true;
        }
      } else {
        await enqueue('sale.create', body);
      }
      setDerniere({
        number: sale?.number ?? '(envoyée au retour du réseau)', total: sale?.total ?? total, id: sale?.id,
        clientName: client?.name ?? 'Client comptoir', quantity: lignes.reduce((a, l) => a + l.quantity, 0),
        monnaie: Math.max(0, paye - total), lines: lignes.map((l) => ({ name: l.produit.name, quantity: l.quantity, prix: l.produit.salePrice ?? 0 })),
        date: new Date().toLocaleString('fr-FR'), seller: me?.fullName ?? '', site: me?.activeSite?.name ?? '', horsLigne,
      });
      setD(VIDE);
      setReprise(false);
      setStep(3);
      await effacer(cle);
      void rafraichirReferentiel();
    } catch (e) {
      toast(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  if (step === 3 && derniere) {
    return (
      <>
        <EcranFin>
          <div className="ok"><Icon name="check" /></div>
          <h2>Vente {derniere.number} enregistrée</h2>
          <p>{derniere.clientName} · {nb(derniere.quantity)} casier(s) · <b>{fcfa(derniere.total)}</b></p>
          {derniere.monnaie > 0 ? <p className="pay-amount"><span>Monnaie à rendre</span><b>{fcfa(derniere.monnaie)}</b></p> : null}
          <p>Le stock est mis à jour{derniere.clientName !== 'Client comptoir' ? ' et le compte du client aussi' : ''}.</p>
          <div className="acts">
            <button type="button" className="btn big" onClick={() => window.print()}><Icon name="print" />Imprimer le ticket</button>
            <button type="button" className="btn big" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Vente ${derniere.number} — ${fcfa(derniere.total)} — ${derniere.site}`)}`, '_blank', 'noopener')}><Icon name="send" />Envoyer par WhatsApp</button>
            <Link className="btn big" to={liste}><Icon name="back" />Retour aux ventes</Link>
            <button type="button" className="btn pri big" style={{ gridColumn: '1/-1' }} onClick={() => { setDerniere(null); setStep(1); }}><Icon name="plus" />Nouvelle vente</button>
          </div>
          <div className="ticket-print" aria-hidden="true">
            <h3>{derniere.site}</h3>
            <div style={{ textAlign: 'center' }}>Ticket {derniere.number}<br />{derniere.date} · {derniere.seller}<br />Client : {derniere.clientName}</div>
            <hr />
            {derniere.lines.map((l) => <div key={l.name} className="l"><span>{l.quantity} × {l.name}</span><span>{nb(l.quantity * l.prix)}</span></div>)}
            <hr />
            <div className="l"><b>TOTAL</b><b>{fcfa(derniere.total)}</b></div>
            <div className="l"><span>Monnaie</span><span>{nb(derniere.monnaie)}</span></div>
            <div style={{ textAlign: 'center' }}>Merci de votre visite{derniere.horsLigne ? ' · enregistré hors ligne' : ''}</div>
          </div>
        </EcranFin>
      </>
    );
  }

  const casiers = lignes.reduce((a, l) => a + l.quantity, 0);
  const modes = Object.entries(d.pay).filter(([, v]) => parseInt(v || '0', 10) > 0);
  const nomMode: Record<string, string> = { cash: 'Espèces', mtn_momo: 'MTN MoMo', moov_money: 'Moov Money', credit: 'À crédit' };
  const maintenant = new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <EditorLayout
        titre="Nouvelle vente"
        brouillon="Brouillon gardé sur l’appareil"
        etapes={['Produits', 'Paiement', 'Terminé']}
        etape={step}
        retour={liste}
        total={fcfa(total)}
        libelleTotal={step === 1 ? 'Total' : 'À payer'}
        libelleDocument={`Ticket${step === 1 ? ` (${nb(casiers)})` : ''}`}
        onVider={lignes.length ? () => setD(VIDE) : undefined}
        enteteDroite={step === 1 && attente.length ? (
          <button type="button" className="btn sm wait-pill" title="Paniers mis de côté" onClick={() => setAttenteOuverte(true)}>
            <Icon name="pause" />
            En attente
            <b>{attente.length}</b>
          </button>
        ) : undefined}
        avantVider={step === 1 && lignes.length ? (
          <button type="button" className="btn" title="Mettre ce panier de côté pour servir un autre client" onClick={() => void mettreEnAttente()}>
            <Icon name="pause" />
            Mettre en attente
          </button>
        ) : undefined}
        actions={
          step === 1 ? (
            <AsyncButton type="button" className="btn pri big" disabled={!peutContinuerVente(lignes.length, caisseOk)} onClick={() => setStep(2)}>Continuer : paiement</AsyncButton>
          ) : (
            <>
              <button type="button" className="btn big" onClick={() => setStep(1)}><Icon name="back" /><span>Retour</span></button>
              <AsyncButton type="button" className="btn pri big" disabled={!peutValider || envoi} onClick={valider}><Icon name="check" />{envoi ? 'Enregistrement…' : 'Valider la vente'}</AsyncButton>
            </>
          )
        }
        document={
          <div className="paper">
            <div className="paper-h">
              <div className="t"><h2>Ticket</h2></div>
              <div className="meta">{me?.activeSite?.name} · {maintenant}</div>
              <div className="meta">Client : <b style={{ color: 'var(--ink)' }}>{client?.name ?? 'Client comptoir'}</b></div>
            </div>
            <div className="paper-b">
              {lignes.length === 0 ? <div className="empty">Touchez un produit pour l’ajouter au ticket.</div> : lignes.map((l) => (
                <div className="line" key={l.produit.id}>
                  <div><b>{l.produit.name}</b> <span className="pu">{(l.produit.format ?? '').split(' · ')[0]} · {fcfa(l.produit.salePrice)}</span></div>
                  <div className="st">{fcfa(l.quantity * l.produit.salePrice)}</div>
                  {step === 1 ? (
                    <div className="ctl">
                      <QtyStepper label={l.produit.name} value={l.quantity} onChange={(n) => qte(l.produit.id, n)} />
                      <button type="button" className="trash" aria-label={`Retirer ${l.produit.name}`} onClick={() => qte(l.produit.id, 0)}><Icon name="trash" /></button>
                    </div>
                  ) : <div className="pu" style={{ gridColumn: '1/-1' }}>{l.quantity} × {fcfa(l.produit.salePrice)}</div>}
                </div>
              ))}
              {consignes > 0 ? (
                <div className="box" style={{ margin: '10px 0 4px' }}>
                  <div className="box-t">
                    <span><b>Casiers vides rendus</b><br /><span className="pu" style={{ fontSize: 12.5, color: 'var(--muted)' }}>{consignes} casier(s) consigné(s) dans cette vente</span></span>
                    {step === 1 ? <QtyStepper label="casier vide" value={d.returned} onChange={(n) => maj({ returned: n })} /> : <b>{d.returned}</b>}
                  </div>
                  {manquants > 0 && client ? (
                    <div>
                      <span className="lbl">{manquants} casier(s) manquant(s)</span>
                      {step === 1 ? (
                        <div className="seg" style={{ marginTop: 6 }}>
                          <button type="button" className={d.crateMode === 'pay_deposit' ? 'on' : ''} onClick={() => maj({ crateMode: 'pay_deposit' })}>Payer la consigne<small>{fcfa(manquants * (me?.activeSite?.crateDeposit ?? 3600))}</small></button>
                          <button type="button" className={d.crateMode === 'on_account' ? 'on' : ''} onClick={() => maj({ crateMode: 'on_account' })}>Au compte du client<small>{manquants} casier(s) dû(s)</small></button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {d.returned > consignes ? <span className="pu" style={{ fontSize: 12.5, color: 'var(--green-d)' }}>{d.returned - consignes} vide(s) de plus : enregistrés en « retour de casiers ».</span> : null}
                </div>
              ) : null}
            </div>
            <div className="paper-f">
              <div className="rows">
                <div className="row"><span>Produits ({nb(casiers)} casier{casiers > 1 ? 's' : ''})</span><b>{fcfa(subtotal)}</b></div>
                {depositAmount ? <div className="row"><span>Consigne {manquants} × {fcfa(me?.activeSite?.crateDeposit ?? 3600)}</span><b>{fcfa(depositAmount)}</b></div> : null}
                {d.crateMode === 'on_account' && manquants > 0 && client ? <div className="row"><span>Casiers au compte du client</span><b>{manquants}</b></div> : null}
                <div className="row total"><span>Total</span><b>{fcfa(total)}</b></div>
              </div>
              {step >= 2 && modes.length ? (
                <div className="rows" style={{ marginTop: 8, borderTop: '1px dashed #CBD4D0', paddingTop: 6 }}>
                  {modes.map(([m, v]) => <div className="row" key={m}><span>{nomMode[m] ?? m}</span><b>{fcfa(parseInt(v, 10))}</b></div>)}
                </div>
              ) : null}
            </div>
          </div>
        }
      >
        <div className="banner info">
          {caisse ? <><b>Caisse ouverte</b> · fond {fcfa(caisse.openingFloat)}</> : gerant ? <>Vous vendez <b>sans caisse</b>. L’argent encaissé sera suivi dans le rapport du jour.</> : <><b>Votre caisse n’est pas ouverte.</b> Ouvrez-la avant de vendre. <button type="button" className="btn pri sm" onClick={() => setOuvert(true)}>Ouvrir ma caisse</button></>}
        </div>
        {step === 1 ? (
          <>
            <section className="box" aria-labelledby="t-cl">
              <div className="box-t"><b id="t-cl">Client</b></div>
              {!client ? (
                <Combo<Customer>
                  label="Client"
                  placeholder="Nom ou téléphone du client (3 caractères minimum)"
                  items={clients}
                  getLabel={(c) => c.name}
                  getSub={(c) => [c.type, c.phone].filter(Boolean).join(' · ')}
                  getPhone={(c) => c.phone}
                  onPick={(c) => maj({ clientId: c.id })}
                  onCreate={(texte) => setClientDrawer(texte)}
                  hint="Aucun client choisi = vente au comptoir (ni crédit, ni casiers au compte)."
                />
              ) : (
                <div className="picker">
                  <div className="chosen"><span className="ini">{client.name.slice(0, 2).toUpperCase()}</span><span><b>{client.name}</b><span>{libelleType(client)}{client.phone ? ` · ${client.phone}` : ''} · doit {fcfa(client.moneyBalance)} · plafond {fcfa(client.creditLimit)}</span></span></div>
                  <button type="button" className="btn" onClick={() => maj({ clientId: '' })}><Icon name="x" /><span>Changer</span></button>
                </div>
              )}
              {!gerant ? <div className="banner info">Un client créé par le caissier n’a pas de crédit : le plafond reste à 0 jusqu’à l’accord du gérant.</div> : null}
            </section>
            <section className="box" aria-labelledby="t-pr">
              <div className="box-t"><b id="t-pr">Produits</b><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Un appui = un casier (ou un pack)</span></div>
              <div className="combo-row">
                <div className="search" style={{ maxWidth: 'none' }}>
                  <Icon name="search" />
                  <input className="input" aria-label="Rechercher un produit" placeholder="Rechercher ou scanner un code-barres" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                {gerant ? <button type="button" className="btn combo-add" aria-label="Nouveau produit" title="Nouveau produit" onClick={() => setNouveauProduit('')}><Icon name="plus" /></button> : null}
              </div>
              <CategoryChips allCount={produits.length} categories={categories.map((c) => ({ key: c.id, label: c.label, count: produits.filter((p) => (p.category ?? '').endsWith(`/${c.id}`)).length }))} value={cat} onChange={setCat} />
              <ProductTiles produits={filtres} quantites={d.panier} requete={q} onAjouter={(p) => qte(p.id, (d.panier[p.id] ?? 0) + 1)} onCreer={gerant ? (t) => setNouveauProduit(t) : undefined} />
            </section>
          </>
        ) : (
          <PaymentRows
            variante="vente"
            total={total}
            montants={d.pay}
            onMontant={(mode, montant) => maj({ pay: { ...d.pay, [mode]: String(montant) } })}
            references={d.refs}
            onReference={(mode, ref) => maj({ refs: { ...d.refs, [mode]: ref } })}
            credit={client ? { comptoir: false, doit: client.moneyBalance, plafond: client.creditLimit, peutDepasser: gerant, motif, onMotif: setMotif, nonBloquant: me?.activeSite?.settings?.blockOverLimit === false } : { comptoir: true, doit: 0, plafond: 0, peutDepasser: false, motif: '' }}
            acceptes={me?.activeSite?.settings?.paymentMethods}
          />
        )}
      </EditorLayout>
      {gerant ? (
        <NewProductDrawer
          open={nouveauProduit !== null}
          prefill={nouveauProduit ?? ''}
          onClose={() => setNouveauProduit(null)}
          categories={categories.map((c) => ({ id: c.id, label: c.label }))}
          enLigne={online}
          onCreer={async (p) => {
            const cree = await api<SiteProduct>('/api/site_products', { method: 'POST', body: {
              newProduct: { name: p.name, format: p.format, category: p.categoryId ? `/api/categories/${p.categoryId}` : null, newCategory: p.newCategory, deposit: p.deposit },
              salePrice: p.salePrice,
              purchasePrice: p.purchasePrice,
            } });
            await qc.invalidateQueries({ queryKey: ['catalogue-vente'] });
            await qc.invalidateQueries({ queryKey: ['categories-vente'] });
            if (cree?.id) qte(cree.id, 1);
            toast(`${p.name} créé et ajouté à la vente.`);
          }}
        />
      ) : null}
      <PaniersAttenteDrawer open={attenteOuverte} onClose={() => setAttenteOuverte(false)} liste={attente} onReprendre={(id) => void reprendre(id)} onSupprimer={(id) => void supprimer(id)} />
      <NouveauClientDrawer
        open={clientDrawer !== null}
        texte={clientDrawer ?? ''}
        onClose={() => setClientDrawer(null)}
        clients={clients}
        gerant={gerant}
        enLigne={online}
        onChoisir={(c) => maj({ clientId: c.id })}
        onCree={async (c) => {
          qc.setQueryData<Customer[]>(['clients-vente'], (l) => [...(l ?? []), c]);
          maj({ clientId: c.id });
          toast(`${c.name} créé et choisi pour la vente.`);
          if (online) void rafraichirReferentiel(['clients']);
        }}
      />
      <Drawer titre="Ouvrir ma caisse" open={ouvert} onClose={() => setOuvert(false)} footer={<><button className="btn" type="button" onClick={() => setOuvert(false)}>Annuler</button><AsyncButton className="btn pri" type="button" onClick={ouvrirCaisse}>Ouvrir la caisse</AsyncButton></>}>
        <p className="muted">Fond de caisse au début du service. 0 est accepté.</p>
        <div className="field"><label htmlFor="fond-vente">Fond de caisse (FCFA)</label><AmountInput id="fond-vente" label="Fond de caisse" value={fond} onChange={setFond} /></div>
      </Drawer>
    </>
  );
}
