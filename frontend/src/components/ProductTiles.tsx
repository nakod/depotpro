import type { ReactNode } from 'react';
import { fcfa } from '@/lib/format';

export interface ProduitTuile {
  id: string;
  name: string;
  format?: string | null;
  category?: string | null;
  salePrice?: number | null;
  purchasePrice?: number | null;
  fullCrates?: number | null;
  alertThreshold?: number | null;
  deposit?: boolean;
  color?: string | null;
  textColor?: string | null;
  abbreviation?: string | null;
}

/**
 * Grille de produits : un appui = +1 casier, pastille de quantité, prix (masqué
 * au magasinier), « Stock bas : N » en rouge (vente), état vide avec bouton de
 * création du produit cherché.
 */
export function ProductTiles({
  produits,
  quantites,
  onAjouter,
  prixVisible = true,
  prix,
  requete = '',
  onCreer,
}: {
  produits: ProduitTuile[];
  quantites: Record<string, number>;
  onAjouter: (produit: ProduitTuile) => void;
  prixVisible?: boolean;
  /** Prix affiché sur la tuile (par défaut le prix de vente). */
  prix?: (produit: ProduitTuile) => number | null | undefined;
  requete?: string;
  onCreer?: (texte: string) => void;
}) {
  if (produits.length === 0) {
    return (
      <div className="empty" style={{ gridColumn: '1/-1' }}>
        <p style={{ margin: 0 }}>Aucun produit ne correspond à « {requete} ».</p>
        {onCreer ? (
          <button type="button" className="btn pri" style={{ marginTop: 12 }} onClick={() => onCreer(requete)}>
            + Créer le produit « {requete} »
          </button>
        ) : (
          <p style={{ margin: '8px 0 0' }}>Demandez au gérant de l'ajouter au catalogue.</p>
        )}
      </div>
    );
  }
  return (
    <div className="tiles">
      {produits.map((p) => {
        const n = quantites[p.id] ?? 0;
        const bas = p.fullCrates !== null && p.fullCrates !== undefined && p.alertThreshold !== null && p.alertThreshold !== undefined ? p.fullCrates <= p.alertThreshold : false;
        const affichePrix = prix ? (prix(p) ?? p.salePrice) : p.salePrice;
        return (
          <button
            key={p.id}
            type="button"
            className={`tile${n ? ' in' : ''}`}
            aria-label={`Ajouter ${p.name}${p.format ? ` ${p.format}` : ''}${n ? `, ${n} déjà ajoutés` : ''}`}
            onClick={() => onAjouter(p)}
          >
            {n ? <span className="q">{n}</span> : null}
            <span className="dot" style={{ background: p.color ?? '#E3F3EC', color: p.textColor ?? '#0F7B5F' }} aria-hidden="true">
              {p.abbreviation ?? p.name.slice(0, 2).toUpperCase()}
            </span>
            <b>{p.name}</b>
            {p.format ? <span>{p.format}</span> : null}
            {bas ? <span className="low">Stock bas : {p.fullCrates}</span> : null}
            {prixVisible && affichePrix !== null && affichePrix !== undefined ? <strong>{fcfa(affichePrix)}</strong> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Sous-titre libre d'une tuile (ex. stock) — même classe que la maquette. */
export function TuileSousTitre({ children }: { children: ReactNode }) {
  return <span>{children}</span>;
}
