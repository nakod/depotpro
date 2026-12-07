import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, upload } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Categorie, Hydra, PurchaseReceipt, SiteProduct, Supplier } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { AmountInput } from '@/components/AmountInput';
import { CategoryChips, TOUTES_CATEGORIES } from '@/components/CategoryChips';
import { Combo } from '@/components/Combo';
import { EcranFin } from '@/components/EcranFin';
import { NewProductDrawer } from '@/components/NewProductDrawer';
import { NouveauFournisseurDrawer } from '@/components/NouveauFournisseurDrawer';
import { Icon } from '@/theme/icons';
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
  const qc = useQueryClient();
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
  const [fournisseurDrawer, setFournisseurDrawer] = useState<string | null>(null);
  const [nouveauProduit, setNouveauProduit] = useState<string | null>(null);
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
      <EcranFin>
        <div className="ok"><Icon name="check" /></div>
        <h2>{gerant ? `Achat ${dernier?.number} validé` : 'Comptage envoyé au gérant'}</h2>
        <p>{gerant ? `Le stock est mis à jour. ${dernier?.total ? `Montant : ${fcfa(dernier.total)}.` : ''}` : 'Le stock bougera quand le gérant aura validé l’achat.'}</p>
        <div className="acts">
          {gerant ? <button type="button" className="btn big" onClick={() => window.print()}><Icon name="print" />Imprimer le bon</button> : null}
          <Link className="btn big" to={liste}><Icon name="back" />Retour aux achats</Link>
          <button type="button" className="btn pri big" style={gerant ? { gridColumn: '1/-1' } : undefined} onClick={() => { setDernier(null); setStep(1); }}><Icon name="plus" />Nouvel achat</button>
        </div>
      </EcranFin>
    );
  }

  const edit = step === 1;
  const casiers = lignes.reduce((a, l) => a + l.quantity, 0);
  const paye = Object.values(montants).reduce((a, v) => a + (parseInt(v || '0', 10) || 0), 0);
  const modes = Object.entries(montants).filter(([, v]) => parseInt(v || '0', 10) > 0);
  const nomMode: Record<string, string> = { cash: 'Espèces', mtn_momo: 'MTN MoMo', moov_money: 'Moov Money', bank_transfer: 'Virement' };
  const maintenant = new Date().toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <>
    <EditorLayout
      titre="Nouvel achat"
      brouillon="Brouillon gardé sur l’appareil"
      etapes={gerant ? ['Produits', 'Règlement', 'Terminé'] : ['Comptage', 'Envoyé']}
      etape={step}
      retour={liste}
      total={gerant ? fcfa(total) : `${nb(casiers)} casiers`}
      libelleTotal={gerant ? 'Total' : 'Casiers comptés'}
      libelleDocument={`${gerant ? 'Bon' : 'Comptage'}${edit ? ` (${nb(casiers)})` : ''}`}
      onVider={lignes.length ? () => setD(VIDE) : undefined}
      actions={step === 1 ? (
        <AsyncButton type="button" className="btn pri big" disabled={!peutValiderAchat(lignes.length, d.fournisseur) || envoi} title={fournisseur ? undefined : 'Choisissez le fournisseur'} onClick={() => (gerant ? setStep(2) : valider())}>
          {gerant ? 'Continuer : règlement' : <><Icon name="send" />Envoyer au gérant</>}
        </AsyncButton>
      ) : (
        <>
          <button type="button" className="btn big" onClick={() => setStep(1)}><Icon name="back" /><span>Retour</span></button>
          <AsyncButton type="button" className="btn pri big" disabled={envoi || paye > total} onClick={valider}><Icon name="check" />{envoi ? 'Enregistrement…' : 'Valider l’achat'}</AsyncButton>
        </>
      )}
      document={
        <div className="paper">
          <div className="paper-h">
            <div className="t"><h2>{gerant ? 'Bon d’achat' : 'Comptage'}</h2></div>
            <div className="meta">{me?.activeSite?.name} · {maintenant}</div>
            <div className="meta">Fournisseur : <b style={{ color: 'var(--ink)' }}>{fournisseur?.name ?? '—'}</b>{d.bon ? ` · ${d.bon}` : ''}</div>
          </div>
          <div className="paper-b">
            {lignes.length === 0 ? <div className="empty">Touchez les produits déchargés pour les compter.</div> : lignes.map((l) => (
              <div className="line" key={l.produit.id}>
                <div><b>{l.produit.name}</b> <span className="pu">{(l.produit.format ?? '').split(' · ')[0]}{gerant ? ` · ${fcfa(prixLigne(l.produit))}` : ''}</span></div>
                <div className="st">{gerant ? fcfa(l.quantity * prixLigne(l.produit)) : `${l.quantity} cas.`}</div>
                {edit ? (
                  <div className="ctl">
                    <QtyStepper label={l.produit.name} value={l.quantity} onChange={(n) => qte(l.produit.id, n)} />
                    {gerant ? (
                      <label className="pu-wrap">Prix
                        <AmountInput label={`Prix d’achat d’un casier de ${l.produit.name}`} value={d.prix[l.produit.id] ?? String(l.produit.purchasePrice ?? 0)} onChange={(v) => maj({ prix: { ...d.prix, [l.produit.id]: v } })} />
                      </label>
                    ) : null}
                    <button type="button" className="trash" aria-label={`Retirer ${l.produit.name}`} onClick={() => qte(l.produit.id, 0)}><Icon name="trash" /></button>
                  </div>
                ) : <div className="pu" style={{ gridColumn: '1/-1' }}>{l.quantity}{gerant ? ` × ${fcfa(prixLigne(l.produit))}` : ' casier(s)'}</div>}
              </div>
            ))}
            <div className="box" style={{ margin: '10px 0 4px' }}>
              <div className="box-t">
                <span><b>Vides rendus au chauffeur</b><br /><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Casiers vides repartis avec le camion</span></span>
                {edit ? <QtyStepper label="casier vide rendu" value={d.vides} onChange={(n) => maj({ vides: n })} /> : <b>{d.vides}</b>}
              </div>
            </div>
          </div>
          <div className="paper-f">
            {gerant ? (
              <>
                <div className="rows">
                  <div className="row"><span>Marchandises ({nb(casiers)} casiers)</span><b>{fcfa(marchandise)}</b></div>
                  {consignes || d.vides ? <div className="row"><span>Consigne ({consignes} reçus − {d.vides} rendus) × {fcfa(me?.activeSite?.crateDeposit ?? 3600)}</span><b>{fcfa(consigne)}</b></div> : null}
                  <div className="row total"><span>Total à régler</span><b>{fcfa(total)}</b></div>
                </div>
                {step >= 2 && modes.length ? (
                  <div className="rows" style={{ marginTop: 8, borderTop: '1px dashed #CBD4D0', paddingTop: 6 }}>
                    {modes.map(([m, v]) => <div className="row" key={m}><span>{nomMode[m] ?? m}</span><b>{fcfa(parseInt(v, 10))}</b></div>)}
                    {paye < total ? <div className="row"><span>Reste dû au fournisseur</span><b>{fcfa(total - paye)}</b></div> : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rows">
                <div className="row"><span>Casiers comptés</span><b>{nb(casiers)}</b></div>
                <div className="row"><span>Vides rendus</span><b>{d.vides}</b></div>
              </div>
            )}
          </div>
        </div>
      }
    >
      {step === 1 ? (
        <>
          {!gerant ? <div className="banner info"><Icon name="info" /><span><b>Comptez ce qui est vraiment déchargé</b>, sans regarder la facture. Le gérant comparera et validera.</span></div> : null}
          <section className="box" aria-labelledby="t-f">
            <div className="box-t"><b id="t-f">Fournisseur</b></div>
            {!fournisseur ? (
              <Combo<Supplier>
                label="Fournisseur"
                placeholder="Nom ou téléphone du fournisseur (3 caractères minimum)"
                items={fournisseurs}
                getLabel={(f) => f.name}
                getSub={(f) => f.deliveryDays ?? null}
                getPhone={(f) => f.phone}
                onPick={(f) => maj({ fournisseur: f.id })}
                noNew={gerant ? undefined : 'Demandez au gérant de le créer.'}
                onCreate={gerant ? (texte) => setFournisseurDrawer(texte) : undefined}
                hint="Obligatoire."
              />
            ) : (
              <div className="picker">
                <div className="chosen"><span className="ini">{fournisseur.name.slice(0, 2).toUpperCase()}</span><span><b>{fournisseur.name}</b><span>{fournisseur.phone ?? ''} · livre : {fournisseur.deliveryDays ?? 'à la demande'}</span></span></div>
                <button type="button" className="btn" onClick={() => maj({ fournisseur: '' })}><Icon name="x" /><span>Changer</span></button>
              </div>
            )}
          </section>
          <section className="box" aria-labelledby="t-d">
            <div className="box-t"><b id="t-d">Document du chauffeur</b><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Facultatif</span></div>
            <div className="grid2">
              <div className="field"><label htmlFor="bon">N° du bon de livraison ou de la facture</label><input id="bon" className="input" placeholder="Ex. BL 48214" value={d.bon} onChange={(e) => maj({ bon: e.target.value })} /></div>
              <div className="field">
                <span className="lbl">Photo du bon</span>
                <label className={`photo${photo ? ' ok' : ''}`} htmlFor="photo">
                  <Icon name="camera" />
                  <span><b>{photo ? 'Photo ajoutée' : 'Prendre une photo'}</b><span>{photo ? photo.name : 'Avec l’appareil photo du téléphone'}</span></span>
                </label>
                <input className="sr" type="file" id="photo" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </div>
            </div>
          </section>
          <section className="box" aria-labelledby="t-p">
            <div className="box-t"><b id="t-p">Produits reçus</b><span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Un appui = un casier (ou un pack)</span></div>
            <div className="combo-row">
              <div className="search" style={{ maxWidth: 'none' }}>
                <Icon name="search" />
                <input className="input" aria-label="Rechercher un produit" placeholder="Rechercher ou scanner un code-barres" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              {gerant ? <button type="button" className="btn combo-add" aria-label="Nouveau produit" title="Nouveau produit" onClick={() => setNouveauProduit('')}><Icon name="plus" /></button> : null}
            </div>
            <CategoryChips allCount={produits.length} categories={categories.map((c) => ({ key: c.id, label: c.label, count: produits.filter((p) => (p.category ?? '').endsWith(`/${c.id}`)).length }))} value={cat} onChange={setCat} />
            <ProductTiles produits={filtres} quantites={d.panier} requete={q} prixVisible={gerant} prix={(p) => (gerant ? p.purchasePrice : undefined)} onAjouter={(p) => qte(p.id, (d.panier[p.id] ?? 0) + 1)} onCreer={gerant ? (t) => setNouveauProduit(t) : undefined} />
          </section>
        </>
      ) : (
        <PaymentRows variante="achat" total={total} fournisseur={fournisseur?.name} montants={montants} onMontant={(mode, m) => setMontants({ ...montants, [mode]: String(m) })} references={refs} onReference={(mode, r) => setRefs({ ...refs, [mode]: r })} />
      )}
    </EditorLayout>
    {gerant ? (
      <NouveauFournisseurDrawer
        open={fournisseurDrawer !== null}
        texte={fournisseurDrawer ?? ''}
        onClose={() => setFournisseurDrawer(null)}
        fournisseurs={fournisseurs}
        enLigne={online}
        onChoisir={(f) => maj({ fournisseur: f.id })}
        onCree={async (f) => {
          qc.setQueryData<Supplier[]>(['fournisseurs-achat'], (l) => [...(l ?? []), f]);
          maj({ fournisseur: f.id });
          toast(`Fournisseur ${f.name} créé et choisi pour l’achat.`);
        }}
      />
    ) : null}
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
          await qc.invalidateQueries({ queryKey: ['catalogue-achat'] });
          await qc.invalidateQueries({ queryKey: ['categories-achat'] });
          if (cree?.id) qte(cree.id, 1);
          toast(`${p.name} ajouté à l’achat.`);
        }}
      />
    ) : null}
    </>
  );
}
