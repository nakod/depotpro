import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductTiles, type ProduitTuile } from './ProductTiles';

const produits: ProduitTuile[] = [
  { id: '1', name: 'Castel', format: '65 cl · casier 12', salePrice: 7200, fullCrates: 38, alertThreshold: 100, color: '#FBF0DF', textColor: '#9A5800', abbreviation: 'CS' },
  { id: '2', name: 'Eau minérale', format: '1,5 L', salePrice: 2700, fullCrates: 200, alertThreshold: 80 },
];

describe('ProductTiles', () => {
  it('ajoute un casier et signale le stock bas', () => {
    const onAjouter = vi.fn();
    const { container } = render(<ProductTiles produits={produits} quantites={{ '1': 2 }} onAjouter={onAjouter} />);
    const tuiles = container.querySelectorAll('.tile');
    expect(tuiles[0]!.querySelector('.q')!.textContent).toBe('2');
    expect(tuiles[0]!.textContent).toContain('Stock bas : 38');
    expect(tuiles[0]!.textContent).toContain('7 200 FCFA');
    fireEvent.click(tuiles[1]!);
    expect(onAjouter).toHaveBeenCalledWith(produits[1]);
  });

  it('propose de créer le produit cherché quand la grille est vide', () => {
    const onCreer = vi.fn();
    render(<ProductTiles produits={[]} quantites={{}} onAjouter={() => undefined} requete="Flag" onCreer={onCreer} />);
    fireEvent.click(screen.getByRole('button', { name: /Créer le produit/ }));
    expect(onCreer).toHaveBeenCalledWith('Flag');
  });

  it('affiche un prix personnalisé (achat) sans changer le prix de vente', () => {
    render(<ProductTiles produits={produits} quantites={{}} onAjouter={() => undefined} prix={(p) => (p.id === '1' ? 6500 : undefined)} />);
    expect(screen.getByText('6 500 FCFA')).toBeTruthy();
    expect(screen.getByText('2 700 FCFA')).toBeTruthy();
  });

  it('masque les prix quand demandé', () => {
    render(<ProductTiles produits={produits} quantites={{}} onAjouter={() => undefined} prixVisible={false} />);
    expect(screen.queryByText('7 200 FCFA')).toBeNull();
  });
});
