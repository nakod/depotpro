import { describe, expect, it } from 'vitest';
import { categorieDuProduit, nomExiste } from './Categories';

describe('Catégories', () => {
  it('identifiant de la catégorie d’un produit (fin de l’IRI)', () => {
    expect(categorieDuProduit({ category: '/api/categories/abc' })).toBe('abc');
    expect(categorieDuProduit({ category: null })).toBe('');
  });
  it('doublon de nom : sans tenir compte des accents ni de la casse', () => {
    expect(nomExiste([{ label: 'Bières' }], ' bieres ')).toBe(true);
    expect(nomExiste([{ label: 'Bières' }], 'Eau')).toBe(false);
  });
});
