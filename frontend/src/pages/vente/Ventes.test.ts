import { describe, expect, it } from 'vitest';
import type { Sale } from '@/api/types';
import { compteVentes, etatVente, filtrerVentes } from './Ventes';

const vente = (p: Partial<Sale>): Sale => ({ id: 's', number: 'C1-1', customerName: 'Comptoir', sellerName: 'Adjovi', total: 1000, status: 'valid', paymentMethod: 'cash', occurredAt: new Date().toISOString(), ...p } as Sale);

describe('Ventes — cartes, filtres et totaux', () => {
  const ventes = [
    vente({ id: '1', number: 'C1-1', total: 10000 }),
    vente({ id: '2', number: 'C1-2', total: 5000, paymentMethod: 'cash+credit' }),
    vente({ id: '3', number: 'C1-3', total: 9000, status: 'cancelled' }),
  ];

  it('« Toutes » exclut les annulées du montant et du compteur', () => {
    expect(compteVentes(ventes, 'toutes')).toEqual({ n: 2, total: 15000 });
    expect(etatVente(ventes[2]!)).toBe('annulee');
  });

  it('compte les ventes à crédit', () => {
    expect(compteVentes(ventes, 'credit')).toEqual({ n: 1, total: 5000 });
  });

  it('filtre par vendeur, recherche et période', () => {
    const depuis = Date.now() - 60_000;
    expect(filtrerVentes(ventes, { filtre: 'toutes', q: 'C1-2', depuis, vendeur: '' })).toHaveLength(1);
    expect(filtrerVentes(ventes, { filtre: 'toutes', q: '', depuis, vendeur: 'Adjovi' })).toHaveLength(3);
    expect(filtrerVentes(ventes, { filtre: 'toutes', q: '', depuis: Date.now() + 60_000, vendeur: '' })).toHaveLength(0);
  });
});
