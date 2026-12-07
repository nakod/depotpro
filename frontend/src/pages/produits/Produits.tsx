import { useMemo, useState } from 'react';
import { Icon } from '@/theme/icons';
import { Link, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Categorie, Hydra, Mouvement, SiteProduct } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { NewProductDrawer } from '@/components/NewProductDrawer';
import { StatCards } from '@/components/StatCards';
import { useToast } from '@/components/Toast';
import { Tabs } from '@/components/ui';
import { dateHeure, fcfa } from '@/lib/format';
import { useOnline } from '@/offline/useOnline';

/**
 * Produits (maquette produits.html, lot 6). Gérant : état du stock (pleins,
 * vides, seuil, prix, statut) et mouvements ; prix et seuil modifiables.
 * Magasinier : catalogue seul, sans quantité ni prix (comptage à l'aveugle) :
 * le serveur ne lui envoie ni les uns ni les autres.
 */
export type EtatStock = 'tous' | 'ok' | 'bas' | 'rupture';

export function etatProduit(p: Pick<SiteProduct, 'fullCrates' | 'alertThreshold'>): Exclude<EtatStock, 'tous'> {
  const stock = p.fullCrates ?? 0;
  if (stock <= 0) return 'rupture';
  if (stock < (p.alertThreshold ?? 0)) return 'bas';
  return 'ok';
}

export const LIBELLES_ETAT: Record<Exclude<EtatStock, 'tous'>, [string, string]> = {
  ok: ['Suffisant', 't-green'],
  bas: ['Stock bas', 't-amber'],
  rupture: ['Rupture', 't-red'],
};

export const TYPES_MOUVEMENT: Record<string, string> = {
  sale: 'Vente',
  receipt: 'Achat',
  stock_count: 'Inventaire',
  stock_count_correction: 'Inventaire',
  breakage: 'Casse',
  customer_return: 'Retour de vides',
  supplier_return: 'Retour fournisseur',
  cancellation: 'Annulation',
  opening: 'Stock initial',
};

export function dansEtat(p: SiteProduct, f: EtatStock): boolean {
  return f === 'tous' || etatProduit(p) === f;
}

/** Recherche sans accents sur le nom, le format et la catégorie. */
export function correspond(p: Pick<SiteProduct, 'name' | 'format' | 'categoryLabel'>, q: string): boolean {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return !q || n(`${p.name} ${p.format ?? ''} ${p.categoryLabel ?? ''}`).includes(n(q));
}

function Delta({ n }: { n: number }) {
  if (n === 0) return <>—</>;
  return <b style={{ color: `var(--${n > 0 ? 'green' : 'red'})` }}>{n > 0 ? '+' : '−'}{Math.abs(n)}</b>;
}

export function Produits({ inventaire }: { inventaire: string }) {
  const { me, hasRole, lectureSeule } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const toast = useToast();
  const qc = useQueryClient();
  const online = useOnline();
  const [params] = useSearchParams();
  const [onglet, setOnglet] = useState<'stock' | 'mvt'>('stock');
  const [filtre, setFiltre] = useState<EtatStock>(params.get('f') === 'bas' ? 'bas' : params.get('f') === 'rupture' ? 'rupture' : 'tous');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [detail, setDetail] = useState<SiteProduct | null>(null);
  const [form, setForm] = useState({ achat: '', vente: '', seuil: '' });
  const [nouveau, setNouveau] = useState(false);

  const { data, isPending, error } = useQuery({ queryKey: ['produits-site'], queryFn: () => api<Hydra<SiteProduct>>('/api/site_products', { query: { itemsPerPage: 300, active: true } }) });
  const { data: cats } = useQuery({ queryKey: ['categories'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200 } }) });
  const { data: mvts, isPending: mvtsCharge } = useQuery({
    queryKey: ['mouvements'],
    queryFn: () => api<Hydra<Mouvement & { siteProduct: string }>>('/api/stock_movements', { query: { itemsPerPage: 100 } }),
    enabled: gerant && onglet === 'mvt',
  });
  const produits = useMemo(() => data?.member ?? [], [data]);
  const categories = (cats?.member ?? []).filter((c) => produits.some((p) => p.category === c['@id']));
  const liste = produits.filter((p) => (!gerant || dansEtat(p, filtre)) && (!cat || p.category === cat) && correspond(p, q));
  const somme = (l: SiteProduct[], f: (p: SiteProduct) => number) => l.reduce((a, p) => a + f(p), 0);
  const groupe = (f: EtatStock) => produits.filter((p) => dansEtat(p, f));

  const ouvrir = (p: SiteProduct) => {
    if (!gerant) return;
    setDetail(p);
    setForm({ achat: String(p.purchasePrice ?? 0), vente: String(p.salePrice), seuil: String(p.alertThreshold ?? 0) });
  };

  const enregistrer = async (p: SiteProduct) => {
    const achat = parseInt(form.achat, 10);
    const vente = parseInt(form.vente, 10);
    const seuil = parseInt(form.seuil, 10);
    if (!(achat > 0) || !(vente > 0) || !(seuil >= 0)) {
      toast('Prix et seuil : des nombres positifs.');
      return;
    }
    try {
      await api(p['@id'], { method: 'PATCH', body: { purchasePrice: achat, salePrice: vente, alertThreshold: seuil } });
      toast(`${p.name} mis à jour.`);
      setDetail(null);
      await qc.invalidateQueries({ queryKey: ['produits-site'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const nomProduit = (iri: string) => produits.find((p) => p['@id'] === iri);
  const mouvements = (mvts?.member ?? []).filter((m) => {
    const p = nomProduit(m.siteProduct);
    return (!cat || p?.category === cat) && (!q || `${m.productName} ${m.label ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  });

  const filtres = (
    <>
      <div className="search"><input className="input" aria-label="Rechercher" placeholder="Nom, format ou catégorie" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <select className="input" aria-label="Catégorie" style={{ width: 'auto' }} value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">Toutes les catégories</option>
        {categories.map((c) => <option key={c.id} value={c['@id']}>{c.label}</option>)}
      </select>
    </>
  );

  const actions = (
    <div className="acts-h">
      <Link className="btn big" to={inventaire}>Faire un inventaire</Link>
      {gerant ? <button type="button" className="btn pri big" disabled={lectureSeule} onClick={() => setNouveau(true)}><Icon name="plus" />Nouveau produit</button> : null}
    </div>
  );

  if (gerant && onglet === 'mvt') {
    return (
      <ListPage<Mouvement & { siteProduct: string }>
        titre="Produits"
        sousTitre={`Stock plein et casiers vides de ${me?.activeSite?.name ?? ''}`}
        action={actions}
        stats={<Tabs value={onglet} onChange={setOnglet} items={[['stock', 'État du stock'], ['mvt', 'Mouvements']]} />}
        toolbar={filtres}
        colonnes={[
          { titre: 'Date', rendu: (m) => dateHeure(m.occurredAt) },
          { titre: 'Type', rendu: (m) => TYPES_MOUVEMENT[m.type] ?? m.type },
          { titre: 'Libellé', rendu: (m) => m.label ?? '—' },
          { titre: 'Produit', rendu: (m) => m.productName },
          { titre: 'Pleins', num: true, rendu: (m) => <Delta n={m.deltaFull} /> },
          { titre: 'Vides', num: true, rendu: (m) => <Delta n={m.deltaEmpty} /> },
          { titre: 'Par', rendu: (m) => m.userName ?? 'Système' },
        ]}
        lignes={mouvements}
        chargement={mvtsCharge}
        vide="Aucun mouvement ne correspond."
      />
    );
  }

  return (
    <>
      <ListPage<SiteProduct>
        titre="Produits"
        sousTitre={gerant ? `Stock plein et casiers vides de ${me?.activeSite?.name ?? ''}` : `Catalogue de ${me?.activeSite?.name ?? ''}`}
        action={actions}
        stats={gerant ? <>
          <Tabs value={onglet} onChange={setOnglet} items={[['stock', 'État du stock'], ['mvt', 'Mouvements']]} />
          <StatCards actif={filtre} onChange={(k) => setFiltre(k as EtatStock)} items={([['tous', 'Tous'], ['ok', 'Stock suffisant'], ['bas', 'Stock bas'], ['rupture', 'Rupture']] as [EtatStock, string][])
            .map(([key, label]) => ({ key, label, count: groupe(key).length, value: <>{somme(groupe(key), (p) => p.fullCrates ?? 0)} <small>casiers</small></> }))} />
        </> : <div className="banner info">Les quantités en stock ne sont pas affichées pour le magasinier : il compte à l’aveugle lors des achats et des inventaires.</div>}
        toolbar={filtres}
        colonnes={gerant ? [
          { titre: 'Produit', rendu: (p) => <><span className="main-t">{p.name}</span><span className="sub-t">{p.format ?? ''}</span></> },
          { titre: 'Catégorie', rendu: (p) => p.categoryLabel },
          { titre: 'Pleins', num: true, rendu: (p) => <b>{p.fullCrates ?? 0}</b> },
          { titre: 'Vides', num: true, rendu: (p) => (p.deposit ? p.emptyCrates ?? 0 : '—') },
          { titre: 'Seuil', num: true, rendu: (p) => p.alertThreshold ?? 0 },
          { titre: 'Prix d’achat', num: true, rendu: (p) => fcfa(p.purchasePrice) },
          { titre: 'Prix de vente', num: true, rendu: (p) => fcfa(p.salePrice) },
          { titre: 'Statut', rendu: (p) => { const [l, t] = LIBELLES_ETAT[etatProduit(p)]; return <span className={`badge ${t}`}>{l}</span>; } },
        ] : [
          { titre: 'Produit', rendu: (p) => <><span className="main-t">{p.name}</span><span className="sub-t">{p.format ?? ''}</span></> },
          { titre: 'Catégorie', rendu: (p) => p.categoryLabel },
          { titre: 'Format', rendu: (p) => (p.format ?? '').split(' · ')[1] ?? '' },
          { titre: 'Casier consigné', rendu: (p) => (p.deposit ? 'Oui' : 'Non') },
        ]}
        lignes={liste}
        onLigne={gerant ? ouvrir : undefined}
        chargement={isPending}
        erreur={error}
        vide="Aucun produit ne correspond."
        pied={gerant && liste.length ? (
          <tr>
            <td colSpan={2}>{liste.length} produit(s)</td>
            <td className="num">{somme(liste, (p) => p.fullCrates ?? 0)}</td>
            <td className="num">{somme(liste, (p) => (p.deposit ? p.emptyCrates ?? 0 : 0))}</td>
            <td colSpan={4}>Valeur d’achat : {fcfa(somme(liste, (p) => (p.fullCrates ?? 0) * (p.purchasePrice ?? 0)))}</td>
          </tr>
        ) : undefined}
      />
      <Drawer titre={detail ? `${detail.name} · ${(detail.format ?? '').split(' · ')[0]}` : 'Produit'} open={!!detail} onClose={() => setDetail(null)} footer={detail ? <>
        <button type="button" className="btn" onClick={() => setDetail(null)}>Annuler</button>
        <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => enregistrer(detail)}>Enregistrer</AsyncButton>
      </> : undefined}>
        {detail ? <>
          <div className="rows">
            <div className="row"><span>Format</span><b>{detail.format ?? '—'}</b></div>
            <div className="row"><span>Catégorie</span><b>{detail.categoryLabel}</b></div>
            <div className="row"><span>Casiers pleins</span><b>{detail.fullCrates ?? 0}</b></div>
            <div className="row"><span>Casiers vides</span><b>{detail.deposit ? detail.emptyCrates ?? 0 : 'Non consigné'}</b></div>
          </div>
          <div className="grid2">
            <div className="field"><label htmlFor="d-pa">Prix d’achat</label><input className="input" id="d-pa" inputMode="numeric" value={form.achat} onChange={(e) => setForm({ ...form, achat: e.target.value.replace(/\D/g, '') })} /></div>
            <div className="field"><label htmlFor="d-pv">Prix de vente</label><input className="input" id="d-pv" inputMode="numeric" value={form.vente} onChange={(e) => setForm({ ...form, vente: e.target.value.replace(/\D/g, '') })} /></div>
          </div>
          <div className="field"><label htmlFor="d-se">Seuil d’alerte (casiers)</label><input className="input" id="d-se" inputMode="numeric" value={form.seuil} onChange={(e) => setForm({ ...form, seuil: e.target.value.replace(/\D/g, '') })} /><span className="hint">Une alerte part quand le stock passe sous ce nombre.</span></div>
          <div className="banner info">Les nouveaux prix s’appliquent aux prochaines ventes et aux prochains achats de ce site.</div>
        </> : null}
      </Drawer>
      {gerant ? (
        <NewProductDrawer
          open={nouveau}
          onClose={() => setNouveau(false)}
          categories={(cats?.member ?? []).filter((c) => c.active).map((c) => ({ id: c.id, label: c.label }))}
          enLigne={online}
          onCreer={async (p) => {
            await api('/api/site_products', { method: 'POST', body: {
              newProduct: { name: p.name, format: p.format, category: p.categoryId ? `/api/categories/${p.categoryId}` : null, newCategory: p.newCategory, deposit: p.deposit },
              salePrice: p.salePrice,
              purchasePrice: p.purchasePrice,
            } });
            toast(`${p.name} ajouté au catalogue du site.`);
            await qc.invalidateQueries({ queryKey: ['produits-site'] });
          }}
        />
      ) : null}
    </>
  );
}
