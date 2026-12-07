import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Categorie, Hydra, SiteProduct } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { useToast } from '@/components/Toast';
import { nb } from '@/lib/format';
import { Icon } from '@/theme/icons';

/**
 * Catégories (maquette categories.html) : familles de produits, nombre de
 * produits et casiers en stock du site, produits de chaque catégorie, création
 * par le gérant. Le renommage et le masquage restent à l'équipe DépôtPro
 * (le serveur refuse le PATCH aux autres rôles).
 */
export function categorieDuProduit(p: { category?: string | null }): string {
  return (p.category ?? '').split('/').pop() ?? '';
}

export function nomExiste(categories: Pick<Categorie, 'label'>[], nom: string): boolean {
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  return categories.some((c) => n(c.label) === n(nom));
}

export function Categories() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Categorie | null>(null);
  const [nouveau, setNouveau] = useState(false);
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  const { data, isPending, error } = useQuery({ queryKey: ['categories'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200 } }) });
  const { data: produits } = useQuery({ queryKey: ['produits-par-categorie'], queryFn: () => api<Hydra<SiteProduct>>('/api/site_products', { query: { itemsPerPage: 500 } }).then((r) => r.member) });
  const toutes = data?.member ?? [];
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const liste = toutes.filter((c) => !q || n(c.label).includes(n(q)));
  const dans = (c: Categorie) => (produits ?? []).filter((p) => categorieDuProduit(p) === c.id);
  const stock = (c: Categorie) => dans(c).reduce((a, p) => a + (p.fullCrates ?? 0), 0);
  const bas = (c: Categorie) => dans(c).filter((p) => p.fullCrates != null && p.alertThreshold != null && p.fullCrates <= p.alertThreshold).length;

  const creer = async () => {
    const label = nom.trim();
    if (label.length < 2) return setErreur('Le nom est obligatoire.');
    if (nomExiste(toutes, label)) return setErreur('Cette catégorie existe déjà.');
    try {
      await api('/api/categories', { method: 'POST', body: { label } });
      toast(`Catégorie « ${label} » créée.`);
      setNouveau(false);
      await qc.invalidateQueries({ queryKey: ['categories'] });
      await qc.invalidateQueries({ queryKey: ['categories-achat'] });
      await qc.invalidateQueries({ queryKey: ['categories-vente'] });
    } catch (e) {
      setErreur(e instanceof ApiError && e.violations.length ? e.violations.map((v) => v.message).join(' ') : messageErreur(e));
    }
  };

  return (
    <>
      <ListPage<Categorie>
        titre="Catégories"
        sousTitre={`Les familles de produits de ${me?.activeSite?.name ?? 'votre site'}`}
        action={<button type="button" className="btn pri big" disabled={lectureSeule} onClick={() => { setNom(''); setErreur(null); setNouveau(true); }}><Icon name="plus" />Nouvelle catégorie</button>}
        toolbar={<div className="search"><Icon name="search" /><input className="input" aria-label="Rechercher" placeholder="Nom de la catégorie" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        colonnes={[
          { titre: 'Catégorie', rendu: (c) => <><span className="main-t">{c.label}</span>{bas(c) ? <span className="sub-t">{bas(c)} produit(s) sous le seuil</span> : null}</> },
          { titre: 'Produits', num: true, rendu: (c) => dans(c).length },
          { titre: 'Casiers en stock', num: true, rendu: (c) => nb(stock(c)) },
          { titre: 'État', rendu: (c) => (c.active ? <span className="badge t-green">Active</span> : <span className="badge t-grey">Masquée</span>) },
        ]}
        lignes={liste}
        onLigne={setDetail}
        chargement={isPending}
        erreur={error}
        vide="Aucune catégorie ne correspond."
      />
      <Drawer titre={detail?.label ?? 'Catégorie'} open={!!detail} onClose={() => setDetail(null)} footer={<button type="button" className="btn" onClick={() => setDetail(null)}>Fermer</button>}>
        {detail ? (
          <>
            <div className="rows">
              <div className="row"><span>État</span><b>{detail.active ? 'Proposée à la vente et à l’achat' : 'Masquée'}</b></div>
              <div className="row"><span>Produits</span><b>{dans(detail).length}</b></div>
              <div className="row total"><span>Casiers en stock</span><b>{nb(stock(detail))}</b></div>
            </div>
            <div className="box">
              <div className="box-t"><b>Produits de cette catégorie</b></div>
              {dans(detail).length ? (
                <div className="rows">{dans(detail).map((p) => <div className="row" key={p.id}><span>{p.name}{p.format ? ` · ${p.format.split(' · ')[0]}` : ''}</span><b>{nb(p.fullCrates ?? 0)} casiers</b></div>)}</div>
              ) : <p className="nores" style={{ padding: 10 }}>Aucun produit.</p>}
            </div>
            <div className="banner info"><Icon name="info" /><span>Le nom et l’état d’une catégorie sont modifiés par l’équipe DépôtPro.</span></div>
          </>
        ) : null}
      </Drawer>
      <Drawer titre="Nouvelle catégorie" open={nouveau} onClose={() => setNouveau(false)} footer={<>
        <button type="button" className="btn" onClick={() => setNouveau(false)}>Annuler</button>
        <AsyncButton type="button" className="btn pri" onClick={creer}><Icon name="check" />Créer</AsyncButton>
      </>}>
        <div className="field"><label htmlFor="c-nom">Nom de la catégorie *</label><input className="input" id="c-nom" placeholder="Ex. Boissons chaudes" value={nom} onChange={(e) => { setNom(e.target.value); setErreur(null); }} /></div>
        {erreur ? <div className="banner err" role="alert">{erreur}</div> : null}
      </Drawer>
    </>
  );
}
