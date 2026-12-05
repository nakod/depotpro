import { describe, expect, it } from 'vitest';
import type { SiteProduct, Supplier } from '@/api/types';
import { corpsAchat, lignesAchat, peutValiderAchat } from './NouvelAchat';

const produit = { id: 'sp-1', '@id': '/api/site_products/sp-1', name: 'Castel', purchasePrice: 6450 } as unknown as SiteProduct;
const fournisseur = { id: 'f-1', '@id': '/api/suppliers/f-1', name: 'SOBEBRA' } as unknown as Supplier;
const lignes = [{ produit, quantity: 10 }];

describe('NouvelAchat — corps et validation', () => {
  it('magasinier : ni prix d’achat ni règlement', () => {
    const body = corpsAchat({
      id: 'uuid-achat',
      fournisseur,
      bon: 'BL-1',
      vides: 8,
      document: null,
      lignes,
      gerant: false,
      prix: () => 9999,
      montants: { cash: '1000' },
      refs: {},
    });
    expect(body.lines).toEqual([{ siteProduct: '/api/site_products/sp-1', quantity: 10 }]);
    expect(body).not.toHaveProperty('payments');
  });

  it('gérant : prix d’achat et un paiement par mode', () => {
    const body = corpsAchat({
      id: 'uuid-achat',
      fournisseur,
      bon: 'BL-1',
      vides: 8,
      document: '/api/media/1',
      lignes,
      gerant: true,
      prix: () => 6500,
      montants: { cash: '30000', mtn_momo: '35000', moov_money: '0' },
      refs: { mtn_momo: 'MOMO-1' },
    });
    expect(body.lines).toEqual([{ siteProduct: '/api/site_products/sp-1', quantity: 10, purchasePrice: 6500 }]);
    expect(body.payments).toEqual([
      { mode: 'cash', amount: 30000, externalReference: undefined },
      { mode: 'mtn_momo', amount: 35000, externalReference: 'MOMO-1' },
    ]);
  });

  it('exige un fournisseur et au moins une ligne', () => {
    expect(peutValiderAchat(0, 'f-1')).toBe(false);
    expect(peutValiderAchat(2, '')).toBe(false);
    expect(peutValiderAchat(2, 'f-1')).toBe(true);
  });

  it('applique le prix fourni (et non le prix de vente) aux lignes gérant', () => {
    const lignesGerant = lignesAchat(lignes, true, () => 6500);
    expect(lignesGerant[0]!.purchasePrice).toBe(6500);
    expect(lignesAchat(lignes, false, () => 6500)[0]).not.toHaveProperty('purchasePrice');
  });
});
