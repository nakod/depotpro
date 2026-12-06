import { describe, expect, it } from 'vitest';
import { libelleGraphique, partsModes, pointsGraphique, tauxMarge } from './Rapports';

describe('Rapports', () => {
  it('graphique selon la période', () => {
    expect(libelleGraphique('day')).toBe('Ventes par heure');
    expect(pointsGraphique('week', [{ label: '2026-12-05', revenue: 1 }, { label: '2026-12-06', revenue: 2 }])).toEqual([['Sam', 1], ['Auj.', 2]]);
    expect(pointsGraphique('month', [{ label: 'Sem. 1', revenue: 3 }])).toEqual([['Sem. 1', 3]]);
  });

  it('modes de paiement : part et pourcentage, crédit = « À crédit »', () => {
    const p = partsModes({ cash: 750, credit: 250, mtn_momo: 0 });
    expect(p.map((x) => x[0])).toEqual(['Espèces', 'À crédit']);
    expect(p[0][2]).toMatch(/· 75 %$/);
  });

  it('taux de marge', () => {
    expect(tauxMarge(1000, 150)).toBe(15);
    expect(tauxMarge(0, 0)).toBe(0);
  });
});
