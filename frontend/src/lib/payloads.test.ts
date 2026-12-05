import { describe, expect, it } from 'vitest';
import { lignesVentePayload } from '@/pages/vente/Vente';
import { lignesReceptionPayload } from '@/pages/magasin/Reception';
import { lignesInventairePayload } from '@/pages/magasin/Inventaire';
import { payloadCasse } from '@/pages/magasin/Casse';

describe('corps envoyés avec siteProduct', () => {
  it('vente', () => {
    const lignes = lignesVentePayload([
      { product: { id: 'sp1', '@id': '/api/site_products/sp1', name: 'Castel', salePrice: 7500 } as never, quantity: 2 },
    ]);
    expect(lignes[0]).toEqual({ siteProduct: '/api/site_products/sp1', quantity: 2, unitPrice: 7500 });
    expect(lignes[0]).not.toHaveProperty('product');
  });

  it('réception', () => {
    const lignes = lignesReceptionPayload([{ id: 'sp1', q: 4 }], [{ id: 'sp1', '@id': '/api/site_products/sp1' }]);
    expect(lignes[0]).toEqual({ siteProduct: '/api/site_products/sp1', quantity: 4 });
    expect(lignes[0]).not.toHaveProperty('product');
  });

  it('inventaire', () => {
    const lignes = lignesInventairePayload(
      [{ id: 'sp1', '@id': '/api/site_products/sp1', deposit: true }],
      { sp1: { fullCrates: '10', emptyCrates: '3' } },
    );
    expect(lignes[0]).toEqual({ siteProduct: '/api/site_products/sp1', quantity: 10, emptyCrates: 3 });
    expect(lignes[0]).not.toHaveProperty('product');
  });

  it('casse', () => {
    const corps = payloadCasse('/api/site_products/sp1', 2, 1, 'Chute', 'op-1', '2026-12-05T09:00:00+01:00');
    expect(corps).toEqual({ id: 'op-1', siteProduct: '/api/site_products/sp1', fullCrates: 2, emptyCrates: 1, reason: 'Chute', occurredAt: '2026-12-05T09:00:00+01:00' });
    expect(corps).not.toHaveProperty('product');
  });
});
