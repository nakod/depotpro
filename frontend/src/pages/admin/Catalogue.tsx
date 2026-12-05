import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Categorie, Hydra, Product } from '@/api/types';
import { AsyncButton } from '@/components/AsyncButton';
import { DataTable } from '@/components/DataTable';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Head, Modal } from '@/components/ui';

/**
 * Catalogue commun (Super-admin) : marques et formats proposés à toutes les
 * compagnies. Les produits propres à une compagnie s'affichent en lecture
 * seule. Pas de prix ici : chaque site fixe les siens.
 */
export function Catalogue() {
  const qc = useQueryClient();
  const toast = useToast();
  const [edition, setEdition] = useState<Product | 'nouveau' | null>(null);
  const { data: categories } = useQuery({ queryKey: ['categories-admin'], queryFn: () => api<Hydra<Categorie>>('/api/categories', { query: { itemsPerPage: 200 } }) });
  const rafraichir = () => qc.invalidateQueries({ queryKey: ['table', '/api/products'] });

  const basculer = async (p: Product) => {
    try {
      await api(p['@id'], { method: 'PATCH', body: { active: !p.active } });
      toast(`${p.name} ${p.active ? 'désactivé' : 'réactivé'}.`);
      await rafraichir();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Catalogue commun" sousTitre="Marques et formats proposés à toutes les compagnies ; les prix sont fixés par chaque site."
        actions={<button type="button" className="btn pri" onClick={() => setEdition('nouveau')}>Nouveau produit</button>} />
      <section className="card">
        <DataTable<Product>
          path="/api/products"
          recherche="Rechercher un produit"
          colonnes={[
            { titre: 'Produit', tri: 'name', rendu: (p) => <><b>{p.name}</b>{p.abbreviation ? <span className="muted"> · {p.abbreviation}</span> : null}</> },
            { titre: 'Format', rendu: (p) => p.format },
            { titre: 'Catégorie', rendu: (p) => p.categoryLabel ?? '—' },
            { titre: 'Unités / casier', num: true, rendu: (p) => p.unitsPerCrate },
            { titre: 'Consigné', rendu: (p) => (p.deposit ? 'Oui' : 'Non') },
            { titre: 'Portée', rendu: (p) => (p.createdBySite ? <span className="muted">Créé par un site</span> : 'Catalogue commun') },
            { titre: 'État', rendu: (p) => (p.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Désactivé</Badge>) },
            {
              titre: '',
              rendu: (p) => (
                <span style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn sm" onClick={() => setEdition(p)}>Modifier</button>
                  <AsyncButton type="button" className="btn sm" onClick={() => basculer(p)}>{p.active ? 'Désactiver' : 'Réactiver'}</AsyncButton>
                </span>
              ),
            },
          ]}
        />
      </section>
      {edition ? <FicheProduit produit={edition === 'nouveau' ? null : edition} categories={categories?.member ?? []} onClose={() => setEdition(null)} onDone={rafraichir} /> : null}
    </>
  );
}

/** Création ou modification d'un produit du catalogue commun. */
function FicheProduit({ produit, categories, onClose, onDone }: { produit: Product | null; categories: Categorie[]; onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: produit?.name ?? '',
    format: produit?.format ?? '',
    category: produit?.category ?? categories[0]?.['@id'] ?? '',
    unitsPerCrate: produit?.unitsPerCrate ?? 12,
    deposit: produit?.deposit ?? true,
    abbreviation: produit?.abbreviation ?? '',
    barcode: produit?.barcode ?? '',
    color: produit?.color ?? '#E3F3EC',
    textColor: produit?.textColor ?? '#0F7B5F',
  });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState<string | null>(null);

  const ok = async () => {
    setErreurs({});
    setErreur(null);
    const body = { ...f, format: f.format || null, abbreviation: f.abbreviation || null, barcode: f.barcode || null, category: f.category || null };
    try {
      const p = produit
        ? await api<Product>(produit['@id'], { method: 'PATCH', body })
        : await api<Product>('/api/products', { method: 'POST', body });
      toast(produit ? `${p.name} modifié.` : `${p.name} ajouté au catalogue commun.`);
      await onDone();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.violations.length) setErreurs(e.fieldErrors());
      else setErreur(messageErreur(e));
    }
  };

  return (
    <Modal titre={produit ? `Modifier — ${produit.name}` : 'Nouveau produit commun'} onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={!f.name.trim()} onClick={() => ok()}>{produit ? 'Enregistrer' : 'Créer'}</AsyncButton></>}>
      <div className="form">
        <div className="g2">
          <Champ label="Nom (marque)" erreur={erreurs.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
          <Champ label="Format" erreur={erreurs.format}><input className="input" placeholder="65 cl · casier 12" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value })} /></Champ>
          <Champ label="Catégorie"><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{categories.map((c) => <option key={c.id} value={c['@id']}>{c.label}</option>)}</select></Champ>
          <Champ label="Unités par casier" erreur={erreurs.unitsPerCrate}><input className="input" type="number" min={1} value={f.unitsPerCrate} onChange={(e) => setF({ ...f, unitsPerCrate: parseInt(e.target.value, 10) || 1 })} /></Champ>
          <Champ label="Consigné"><select className="input" value={f.deposit ? '1' : '0'} onChange={(e) => setF({ ...f, deposit: e.target.value === '1' })}><option value="1">Oui (casier consigné)</option><option value="0">Non (pack perdu)</option></select></Champ>
          <Champ label="Abréviation (pastille)" erreur={erreurs.abbreviation}><input className="input" maxLength={4} value={f.abbreviation} onChange={(e) => setF({ ...f, abbreviation: e.target.value.toUpperCase() })} /></Champ>
          <Champ label="Code-barres (facultatif)" erreur={erreurs.barcode}><input className="input" value={f.barcode} onChange={(e) => setF({ ...f, barcode: e.target.value })} /></Champ>
          <Champ label="Couleurs de la pastille">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="color" aria-label="Fond" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} />
              <input type="color" aria-label="Texte" value={f.textColor} onChange={(e) => setF({ ...f, textColor: e.target.value })} />
              <span className="badge" style={{ background: f.color, color: f.textColor }}>{f.abbreviation || f.name.slice(0, 3).toUpperCase() || 'ABC'}</span>
            </span>
          </Champ>
        </div>
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>Proposé à toutes les compagnies. Les prix d'achat et de vente sont fixés par chaque site (Paramètres du site → Catalogue & prix).</p>
        {erreur ? <p className="err" role="alert">{erreur}</p> : null}
      </div>
    </Modal>
  );
}
