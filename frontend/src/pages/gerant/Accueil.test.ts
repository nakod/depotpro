import { describe, expect, it } from 'vitest';
import { aTraiter, sept } from './Accueil';

describe('Accueil du gérant', () => {
  it('À traiter : achats, inventaires, stocks bas, clients hors plafond', () => {
    const l = aTraiter({
      receiptsToValidate: 2,
      stockCountsToValidate: 0,
      lowStock: [{ product: 'Castel', format: '65 cl · 12', site: null, fullCrates: 0, threshold: 10 }, { product: 'Flag', format: null, site: null, fullCrates: 4, threshold: 10 }],
      customersOverLimit: [{ id: '1', name: 'Le Palmier', balance: 120000, creditLimit: 100000 }],
    });
    expect(l.map((t) => t.titre)).toEqual(['2 achat(s) à valider', 'Castel 65 cl : rupture', 'Flag : stock bas', 'Le Palmier : plafond dépassé']);
    expect(l[1].lien).toBe('/gerant/produits?f=rupture');
    expect(aTraiter({ receiptsToValidate: 0, stockCountsToValidate: 0, lowStock: [], customersOverLimit: [] })).toEqual([]);
  });

  it('7 jours : le dernier est « Auj. »', () => {
    const j = sept([{ date: '2026-12-05', revenue: 1 }, { date: '2026-12-06', revenue: 2 }]);
    expect(j).toEqual([['Sam', 1], ['Auj.', 2]]);
  });
});
