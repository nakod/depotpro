import { describe, expect, it } from 'vitest';
import type { Customer, SiteProduct } from '@/api/types';
import { corpsVente, paiementsSaisis, peutContinuerVente } from './NouvelleVente';

const produit = { id: 'sp-1', '@id': '/api/site_products/sp-1', name: 'Castel', salePrice: 7200 } as unknown as SiteProduct;
const client = { '@id': '/api/customers/c-1', id: 'c-1', name: 'Bon Coin' } as unknown as Customer;

const brouillon = {
  panier: { 'sp-1': 2 },
  clientId: 'c-1',
  returned: 1,
  crateMode: 'pay_deposit' as const,
  pay: { cash: '5000', mtn_momo: '0', credit: '2000' },
  refs: { mtn_momo: '', credit: '' },
};

describe('NouvelleVente — corps et validation', () => {
  it('envoie les siteProduct et un paiement par mode non nul', () => {
    const body = corpsVente({ id: 'uuid-vente', client, lignes: [{ produit, quantity: 2 }], d: brouillon, gerant: false, motif: '' });
    expect(body.lines).toEqual([{ siteProduct: '/api/site_products/sp-1', quantity: 2 }]);
    expect(body.payments).toEqual([
      { mode: 'cash', amount: 5000, externalReference: undefined },
      { mode: 'credit', amount: 2000, externalReference: undefined },
    ]);
    expect(body.customer).toBe('/api/customers/c-1');
    expect(body.exceedLimit).toBe(false);
  });

  it('ne garde que les paiements strictement positifs', () => {
    expect(paiementsSaisis({ cash: '0', mtn_momo: '1000' }, { mtn_momo: 'MP1' })).toEqual([
      { mode: 'mtn_momo', amount: 1000, externalReference: 'MP1' },
    ]);
  });

  it('bloque Continuer sans produit ou sans caisse ouverte', () => {
    expect(peutContinuerVente(0, true)).toBe(false);
    expect(peutContinuerVente(2, false)).toBe(false);
    expect(peutContinuerVente(2, true)).toBe(true);
  });
});
