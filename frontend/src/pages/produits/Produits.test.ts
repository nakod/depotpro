import { describe, expect, it } from 'vitest';
import type { SiteProduct } from '@/api/types';
import { correspond, dansEtat, etatProduit, TYPES_MOUVEMENT } from './Produits';

const p = (fullCrates: number, alertThreshold: number) => ({ fullCrates, alertThreshold, name: 'Béninoise', format: '65 cl · casier 12', categoryLabel: 'Bières' }) as SiteProduct;

describe('Produits', () => {
  it('état du stock : rupture à 0, bas sous le seuil, sinon suffisant', () => {
    expect(etatProduit(p(0, 10))).toBe('rupture');
    expect(etatProduit(p(9, 10))).toBe('bas');
    expect(etatProduit(p(10, 10))).toBe('ok');
    expect(dansEtat(p(9, 10), 'bas')).toBe(true);
    expect(dansEtat(p(0, 10), 'bas')).toBe(false);
  });

  it('recherche sans accents sur nom, format et catégorie', () => {
    expect(correspond(p(1, 1), 'beninoise')).toBe(true);
    expect(correspond(p(1, 1), 'bieres')).toBe(true);
    expect(correspond(p(1, 1), 'coca')).toBe(false);
  });

  it('types de mouvements de la maquette', () => {
    expect(TYPES_MOUVEMENT.receipt).toBe('Achat');
    expect(TYPES_MOUVEMENT.customer_return).toBe('Retour de vides');
  });
});
