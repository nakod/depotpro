import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api, upload } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Categorie, Hydra, PurchaseReceipt, SiteProduct, Supplier } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { AmountInput } from '@/components/AmountInput';
import { CategoryChips, TOUTES_CATEGORIES } from '@/components/CategoryChips';
import { Combo } from '@/components/Combo';
import { EditorLayout } from '@/layout/EditorLayout';
import { PaymentRows } from '@/components/PaymentRows';
import { ProductTiles } from '@/components/ProductTiles';
import { QtyStepper } from '@/components/QtyStepper';
import { useToast } from '@/components/Toast';
import { fcfa, nb } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { enqueue } from '@/offline/queue';
import { useOnline } from '@/offline/useOnline';

interface Draft {
  fournisseur: string;
  bon: string;
  panier: Record<string, number>;
  prix: Record<string, string>;
  vides: number;
}

const VIDE: Draft = { fournisseur: '', bon: '', panier: {}, prix: {}, vides: 0 };

/** Lignes d'achat : le magasinier n'envoie jamais de prix (prix de la fiche). */
export function lignesAchat(
  lignes: { produit: SiteProduct; quantity: number }[],
  gerant: boolean,
  prix: (produit: SiteProduct) => number,
) {
  return lignes.map((l) => ({
    siteProduct: l.produit['@id'],
    quantity: l.quantity,
    ...(gerant ? { purchasePrice: prix(l.produit) } : {}),
  }));
}

export function paiementsAchat(montants: Record<string, string>, refs: Record<string, string>) {
  return Object.entries(montants)
    .filter(([, v]) => parseInt(v || '0', 10) > 0)
    .map(([mode, amount]) => ({ mode, amount: parseInt(amount, 10), externalReference: refs[mode] || undefined }));
}

/** Corps exact de POST /api/purchase_receipts (gérant) ou du comptage magasinier. */
export function corpsAchat({
  id, fournisseur, bon, vides, document, lignes, gerant, prix, montants, refs,
}: {
  id: string;
  fournisseur: Supplier;
  bon: string;
  vides: number;
  document: string | null;
  lignes: { produit: SiteProduct; quantity: number }[];
  gerant: boolean;
  prix: (produit: SiteProduct) => number;
  montants: Record<string, string>;
  refs: Record<string, string>;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    id,
    supplier: fournisseur['@id'],
    deliveryNoteNumber: bon || null,
    returnedEmpty: vides,
    document,
    lines: lignesAchat(lignes, gerant, prix),
    occurredAt: new Date().toISOString(),
  };
  if (gerant) body.payments = paiementsAchat(montants, refs);

  return body;
}

export function peutValiderAchat(nbLignes: number, fournisseur: string): boolean {
  return nbLignes > 0 && fournisseur !== '';
}

export function NouvelAchat({ liste, profil }: { liste: string; profil: 'manager' | 'storekeeper' }) {
  const { me } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const gerant = profil === 'manager';
  const cle = cleBrouillon('achat-v2', me?.phone ?? '');
  const [d, setD] = useState<Draft>(VIDE);
  const [step, setStep] = useState(1);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(TOUTES_CATEGORIES);
  const [photo, setPhoto] = useState<File | null>(null);
  const [montants, setMontants] = useState<Record<string, string>>({});
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [envoi, setEnvoi] = useState(false);
  const [reprise, setReprise] = useState(false);
  const [charge, setCharge] = useState(false);
  const [dernier, setDernier] = useState<{ number: string; total?: number } | null>(null);

  const { data: produits = [] } = useQuery({ queryKey: ['catalogue-achat'], queryFn: () => api<Hydra<SiteProduct>>('/api/site_products', { query: { itemsPerPage: 200, active: true } }).then((r) => r.member) });
  const { data: categories = [] } = useQuery({ queryKey: ['categories-achat'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200, active: true } }).then((r) => r.member) });
  const { data: fournisseurs = [] } = useQuery({ queryKey: ['fournisseurs-achat'], queryFn: () => api<Hydra<Supplier>>('/api/suppliers', { query: { itemsPerPage: 200 } }).then((r) => r.member) });

  useEffect(() => {
    void lire<Draft>(cle).then((x) => {
      if (x && Object.keys(x.panier ?? {}).length) {
        setD((v) => ({ ...v, ...x, prix: x.prix ?? {} }));
        setReprise(true);
      }
      setCharge(true);
    });
  }, [cle]);
  useEffect(() => {
    if (charge) void ecrire(cle, d);
  }, [cle, d, charge]);
  useEffect(() => {
    if (reprise) toast('Achat en cours repris (brouillon gardé sur l’appareil).');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reprise]);

  const fournisseur = fournisseurs.find((f) => f.id === d.fournisseur);
  const lignes = Object.entries(d.panier)
    .filter(([, n]) => n > 0)
    .map(([id, quantity]) => ({ produit: produits.find((p) => p.id === id), quantity }))
    .filter((l): l is { produit: SiteProduct; quantity: number } => !!l.produit);
  const prixLigne = (p: SiteProduct) => parseInt(d.prix[p.id] ?? String(p.purchasePrice ?? 0), 10) || 0;
  const marchandise = lignes.reduce((a, l) => a + l.quantity * prixLigne(l.produit), 0);
  const consignes = lignes.reduce((a, l) => a + (l.produit.deposit ? l.quantity : 0), 0);
  const consigne = Math.max(0, consignes - d.vides) * (me?.activeSite?.crateDeposit ?? 3600);
  const total = marchandise + consigne;
  const filtres = produits.filter((p) => {
    const okCat = cat === TOUTES_CATEGORIES || (p.category ?? '').endsWith(`/${cat}`);
    return okCat && (!q || `${p.name} ${p.format ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  });

  const maj = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const qte = (id: string, n: number) => {
    const p = produits.find((x) => x.id === id);
    const panier = { ...d.panier };
    if (n > 0) panier[id] = n;
    else delete panier[id];
    maj({ panier, prix: p && !d.prix[id] ? { ...d.prix, [id]: String(p.purchasePrice ?? 0) } : d.prix });
  };

  const valider = async () => {
    if (!lignes.length || envoi) return;
    if (!fournisseur) {
      toast('Choisissez le fournisseur.');
      return;
    }
    setEnvoi(true);
    const id = uuidv7();
    let document: string | null = null;
    try {
      if (photo && online) document = (await upload<{ '@id': string }>(photo))['@id'];
    } catch {
      toast('Photo non envoyée : le comptage continue sans elle.');
    }
    const body = corpsAchat({ id, fournisseur, bon: d.bon, vides: d.vides, document, lignes, gerant, prix: prixLigne, montants, refs });
    try {
      let receipt: PurchaseReceipt | null = null;
      if (online) {
        receipt = await api<PurchaseReceipt>('/api/purchase_receipts', { method: 'POST', body });
      } else {
        await enqueue(gerant ? 'purchase.create' : 'receipt.count', body);
      }
      setDernier({ number: receipt?.number ?? '(envoyé au retour du réseau)', total: receipt?.totalAmount ?? total });
      setD(VIDE);
      setReprise(false);
      setMontants({});
      setRefs({});
      setPhoto(null);
      setStep(3);
      await effacer(cle);
    } catch (e) {
      toast(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  if (step === 3) {
    return (
      <div className="done">
        <div className="ok">✓</div>
        <h2>{gerant ? `Achat ${dernier?.number} validé` : 'Comptage envoyé au gérant'}</h2>
        <p>{gerant ? `Le stock est mis à jour. ${dernier?.total ? `Montant : ${fcfa(dernier.total)}.` : ''}` : 'Le stock bougera quand le gérant aura validé l’achat.'}</p>
        <div className="acts">
          <Link className="btn big" to={liste}>Retour aux achats</Link>
          <button type="button" className="btn pri big" onClick={() => { setDernier(null); setStep(1); }}>Nouvel achat</button>
        </div>
      </div>
    );
  }

  return (
    <EditorLayout
      titre="Nouvel achat"
      brouillon="Brouillon gardé sur l’appareil"
      etapes={gerant ? ['Produits', 'Règlement', 'Terminé'] : ['Comptage', 'Envoyé']}
      etape={step}
      retour={liste}
      total={gerant ? fcfa(total) : `${nb(lignes.reduce((a, l) => a + l.quantity, 0))} casiers`}
      onVider={() => setD(VIDE)}
      actions={step === 1 ? (
        <AsyncButton type="button" className="btn pri big" disabled={!peutValiderAchat(lignes.length, d.fournisseur) || envoi} onClick={() => (gerant ? setStep(2) : valider())}>
          {gerant ? 'Continuer : règlement' : 'Envoyer au gérant'}
        </AsyncButton>
      ) : (
        <>
          <button type="button" className="btn big" onClick={() => setStep(1)}>Retour</button>
          <AsyncButton type="button" className="btn pri big" disabled={envoi} onClick={valider}>{envoi ? 'Enregistrement…' : 'Valider l’achat'}</AsyncButton>
        </>
      )}
      document={
        <div className="paper">
          <div className="paper-h">
            <div className="t"><h2>Bon d’achat</h2><span>{me?.activeSite?.name}</span></div>
            <div className="meta">Fournisseur : <b>{fournisseur?.name ?? '—'}</b></div>
          </div>
          <div className="paper-b">
            {lignes.length === 0 ? <div className="empty">Touchez les produits déchargés pour les compter.</div> : lignes.map((l) => (
              <div className="line" key={l.produit.id}>
                <div><b>{l.produit.name}</b><span>{l.quantity} casier(s)</span></div>
                {gerant ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AmountInput label={`Prix d’achat ${l.produit.name}`} value={d.prix[l.produit.id] ?? String(l.produit.purchasePrice ?? 0)} onChange={(v) => maj({ prix: { ...d.prix, [l.produit.id]: v } })} />
                    <span className="st">{fcfa(l.quantity * prixLigne(l.produit))}</span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="paper-f">
            <div className="rows">
              <div className="row"><span>Marchandises ({lignes.reduce((a, l) => a + l.quantity, 0)} casiers)</span><b>{fcfa(marchandise)}</b></div>
              <div className="row"><span>Consigne</span><b>{fcfa(consigne)}</b></div>
              <div className="row total"><span>Total à régler</span><b>{fcfa(total)}</b></div>
            </div>
          </div>
        </div>
      }
    >
      <section className="card">
        <h2>Fournisseur</h2>
        <Combo<Supplier>
          label="Fournisseur"
          placeholder="Nom ou téléphone du fournisseur (3 caractères minimum)"
          items={fournisseurs}
          getLabel={(f) => f.name}
          getSub={(f) => f.deliveryDays ?? null}
          getPhone={(f) => f.phone}
          onPick={(f) => maj({ fournisseur: f.id })}
          noNew={gerant ? undefined : 'Demandez au gérant de le créer.'}
          onCreate={gerant ? () => toast('La création de fournisseur se fait dans la page Fournisseurs.') : undefined}
          hint={fournisseur ? undefined : 'Obligatoire.'}
        />
        {fournisseur ? <div className="picker" style={{ marginTop: 10 }}><div className="chosen"><span className="ini">{fournisseur.name.slice(0, 2).toUpperCase()}</span><span><b>{fournisseur.name}</b><span>{fournisseur.phone ?? ''} · {fournisseur.deliveryDays ?? 'à la demande'}</span></span><button type="button" className="btn sm" onClick={() => maj({ fournisseur: '' })}>Changer</button></div></div> : null}
      </section>
      <section className="card">
        <div className="card-h"><div><h2>Document du chauffeur</h2><p className="sub">Facultatif</p></div></div>
        <div className="field"><label htmlFor="bon">N° du bon de livraison ou de la facture</label><input id="bon" className="input" value={d.bon} onChange={(e) => maj({ bon: e.target.value })} /></div>
        <div className="field" style={{ marginTop: 10 }}><label htmlFor="photo">Photo du bon</label><input id="photo" className="input" type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /><span className="hint">{photo ? photo.name : 'Avec l’appareil photo du téléphone.'}</span></div>
      </section>
      {step === 1 ? (
        <>
          <section className="card">
            <div className="card-h"><div><h2>Produits reçus</h2><p className="sub">Un appui = un casier (ou un pack).</p></div></div>
            <div className="toolbar"><div className="search"><input className="input" aria-label="Rechercher un produit" placeholder="Rechercher ou scanner un code-barres" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
            <CategoryChips allCount={produits.length} categories={categories.map((c) => ({ key: c.id, label: c.label, count: produits.filter((p) => (p.category ?? '').endsWith(`/${c.id}`)).length }))} value={cat} onChange={setCat} />
            <ProductTiles produits={filtres} quantites={d.panier} requete={q} prixVisible={gerant} prix={(p) => (gerant ? p.purchasePrice : undefined)} onAjouter={(p) => qte(p.id, (d.panier[p.id] ?? 0) + 1)} />
          </section>
          <section className="card">
            <h2>Vides rendus au chauffeur</h2>
            <QtyStepper label="casier vide" value={d.vides} onChange={(n) => maj({ vides: n })} />
          </section>
        </>
      ) : (
        <PaymentRows variante="achat" total={total} fournisseur={fournisseur?.name} montants={montants} onMontant={(mode, m) => setMontants({ ...montants, [mode]: String(m) })} references={refs} onReference={(mode, r) => setRefs({ ...refs, [mode]: r })} />
      )}
    </EditorLayout>
  );
}
