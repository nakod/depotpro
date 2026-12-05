import { describe, expect, it } from 'vitest';
import { appliquerDeltas, deltasEnAttente } from './stockLocal';
import type { OperationLocale } from './queue';

describe('stockLocal', () => {
  it('accepte une fiche sans fullCrates (caissier) et applique les deltas', () => {
    const ops = [
      { id: 'o1', type: 'sale.create', status: 'attente', payload: { lines: [{ siteProduct: '/api/site_products/sp1', quantity: 2, returnedEmpty: 1 }] } },
    ] as unknown as OperationLocale[];
    const produits: { id: string; name: string; fullCrates?: number; emptyCrates?: number }[] = [{ id: 'sp1', name: 'Castel' }];
    const resultat = appliquerDeltas(produits, ops);
    expect(resultat[0]!.fullCrates).toBe(-2);
    expect(resultat[0]!.emptyCrates).toBe(1);
    expect(deltasEnAttente(ops).get('sp1')).toEqual({ fullCrates: -2, emptyCrates: 1 });
  });

  it('lit encore l’ancien champ product', () => {
    const ops = [
      { id: 'o1', type: 'breakage.declare', status: 'attente', payload: { product: '/api/products/p1', fullCrates: 1 } },
    ] as unknown as OperationLocale[];
    expect(deltasEnAttente(ops).get('p1')).toEqual({ fullCrates: -1, emptyCrates: 0 });
  });
});
