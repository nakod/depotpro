import { describe, expect, it } from 'vitest';
import type { CashSession } from '@/api/types';
import { etatComptage, peutCloturer } from './MaCaisse';
import { debutDuJour, etatCaisse, totauxCaisses } from '@/pages/gerant/Caisses';

describe('Ma caisse', () => {
  it('compte juste, il manque, il y a en trop', () => {
    expect(etatComptage('', 1000)).toBeNull();
    expect(etatComptage('1000', 1000)).toMatchObject({ libelle: 'Compte juste', ecart: 0 });
    expect(etatComptage('900', 1000)).toMatchObject({ libelle: 'Il manque', ecart: -100 });
    expect(etatComptage('1100', 1000)).toMatchObject({ libelle: 'Il y a en trop', ecart: 100 });
  });

  it('clôture : explication de 5 caractères dès qu’il y a un écart', () => {
    expect(peutCloturer('', 1000, '')).toBe(false);
    expect(peutCloturer('1000', 1000, '')).toBe(true);
    expect(peutCloturer('900', 1000, 'oui')).toBe(false);
    expect(peutCloturer('900', 1000, 'Monnaie rendue')).toBe(true);
    expect(peutCloturer('0', 0, '')).toBe(true);
  });
});

describe('Caisses du gérant', () => {
  const s = (extra: Partial<CashSession>) => ({ openingFloat: 50000, expectedCash: 80000, expectedMtn: 1000, expectedMoov: 2000, totalCredit: 5000, discrepancy: null, status: 'open', closedAt: null, ...extra }) as CashSession;

  it('totaux hors fond de caisse et écarts', () => {
    const t = totauxCaisses([s({}), s({ discrepancy: -2500, status: 'closed' })]);
    expect(t).toEqual({ especes: 60000, mobile: 6000, credit: 10000, ecarts: -2500, avecEcart: 1 });
  });

  it('état de la caisse', () => {
    expect(etatCaisse(s({}))[0]).toBe('Ouverte');
    expect(etatCaisse(s({ status: 'closed', closedAt: '2026-12-06T17:30:00' }))[0]).toMatch(/^Clôturée à /);
  });

  it('début du jour', () => {
    expect(new Date(debutDuJour(new Date(2026, 11, 6, 15, 0))).getHours()).toBe(0);
  });
});
