import { describe, expect, it } from 'vitest';
import type { PurchaseReceipt } from '@/api/types';
import { MESSAGE_ACHATS_A_VALIDER, achatDansFiltre, compterAchats } from './Achats';

const achat = (p: Partial<PurchaseReceipt>): PurchaseReceipt => ({
  id: 'a', number: 'R-1', status: 'counted', totalCountedCrates: 5, totalAmount: 1000, lines: [],
  occurredAt: new Date().toISOString(), supplier: null,
  ...p,
} as PurchaseReceipt);

describe('Achats — cartes, statuts et totaux', () => {
  const achats = [
    achat({ id: '1', status: 'counted', totalAmount: 64500, totalCountedCrates: 10 }),
    achat({ id: '2', status: 'validated', totalAmount: 30000, totalCountedCrates: 5 }),
    achat({ id: '3', status: 'validated', totalAmount: 20000, totalCountedCrates: 4, lines: [{ siteProduct: 'sp', countedQuantity: 4, invoicedQuantity: 5, discrepancy: -1 }] as PurchaseReceipt['lines'] }),
  ];

  it('sépare à valider, validés et écarts', () => {
    expect(achats.filter((a) => achatDansFiltre(a, 'a_valider'))).toHaveLength(1);
    expect(achats.filter((a) => achatDansFiltre(a, 'valides'))).toHaveLength(1);
    expect(achats.filter((a) => achatDansFiltre(a, 'ecart'))).toHaveLength(1);
    expect(compterAchats(achats, 'a_valider')).toEqual({ n: 1, total: 64500, crates: 10 });
  });

  it('affiche le message dédié quand rien n’est à valider', () => {
    expect(MESSAGE_ACHATS_A_VALIDER).toBe('Rien à valider. Tout est à jour.');
  });
});
