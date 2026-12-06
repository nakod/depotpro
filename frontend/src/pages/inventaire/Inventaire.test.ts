import { describe, expect, it } from 'vitest';
import type { SiteProduct, StockCount, StockCountLine } from '@/api/types';
import { completerAZero, corpsInventaire, estCompte, produitsDuPerimetre, saisir } from './NouvelInventaire';
import { etatValidation, inventaireDansFiltre, perimetre, signeUnite, statutInventaire } from './Inventaires';

const p = (id: string, cat: string, deposit = true) => ({ id, '@id': `/api/site_products/${id}`, category: `/api/categories/${cat}`, deposit, name: id }) as unknown as SiteProduct;
const castel = p('castel', 'biere');
const eau = p('eau', 'eau', false);
const ligne = (id: string, ecart: number, extra: Partial<StockCountLine> = {}) => ({ siteProductId: id, discrepancyFull: ecart, discrepancyEmpty: 0, ...extra }) as StockCountLine;

describe('nouvel inventaire', () => {
  it('périmètre partiel par catégorie', () => {
    expect(produitsDuPerimetre([castel, eau], 'partial', ['eau'])).toEqual([eau]);
    expect(produitsDuPerimetre([castel, eau], 'full', [])).toHaveLength(2);
  });

  it('un produit consigné est compté avec ses vides', () => {
    let c = saisir({}, 'castel', 'f', 10);
    expect(estCompte(castel, c)).toBe(false);
    c = saisir(c, 'castel', 'e', 3);
    expect(estCompte(castel, c)).toBe(true);
    expect(estCompte(eau, saisir({}, 'eau', 'f', 0))).toBe(true);
  });

  it('jamais négatif, vide efface la ligne, heure de la saisie gardée', () => {
    const t = new Date('2026-12-06T08:00:00Z');
    const c = saisir({}, 'castel', 'f', -1, t);
    expect(c.castel).toEqual({ f: 0, e: null, h: t.toISOString() });
    expect(saisir(c, 'castel', 'f', null)).toEqual({});
  });

  it('« Il n’y en a pas » met les non comptés à 0', () => {
    const c = completerAZero([castel, eau], saisir({}, 'castel', 'f', 4));
    expect(c.castel).toMatchObject({ f: 4, e: 0 });
    expect(c.eau).toMatchObject({ f: 0, e: null });
  });

  it('corps envoyé : catégories en IRI, lignes comptées avec leur heure', () => {
    const corps = corpsInventaire('id1', { scope: 'partial', cats: ['biere'], zone: 'z1', counts: { castel: { f: 2, e: 1, h: '2026-12-06T08:00:00.000Z' } } },
      [castel, eau], [{ id: 'z1', '@id': '/api/stock_zones/z1', label: 'Cour', sortOrder: 0 }]);
    expect(corps).toMatchObject({ scope: 'partial', categories: ['/api/categories/biere'], zone: '/api/stock_zones/z1' });
    expect(corps.lines).toEqual([{ siteProduct: '/api/site_products/castel', quantity: 2, emptyCrates: 1, countedAt: '2026-12-06T08:00:00.000Z' }]);
  });
});

describe('liste des inventaires', () => {
  const inv = (status: StockCount['status'], withDiscrepancy = false) => ({ status, withDiscrepancy, scope: 'full', categories: [] }) as unknown as StockCount;

  it('filtres et statuts', () => {
    expect(inventaireDansFiltre(inv('counted'), 'a_valider')).toBe(true);
    expect(inventaireDansFiltre(inv('to_recount'), 'a_recompter')).toBe(true);
    expect(inventaireDansFiltre(inv('to_recount'), 'a_valider')).toBe(false);
    expect(statutInventaire(inv('validated', true))).toEqual(['Validé avec écart', 't-red']);
    expect(statutInventaire(inv('validated'))).toEqual(['Validé', 't-green']);
  });

  it('périmètre affiché', () => {
    expect(perimetre({ scope: 'partial', categories: ['b'] }, [{ id: 'b', label: 'Bières' } as never])).toBe('Partiel · Bières');
    expect(perimetre({ scope: 'full', categories: [] }, [])).toBe('Complet');
  });

  it('validation : motif par écart, ou renvoi en recomptage', () => {
    const lignes = [ligne('a', -2), ligne('b', 0), ligne('c', 1)];
    expect(etatValidation(lignes, { a: 'breakage' }, {})).toMatchObject({ renvois: 0, manquants: 1 });
    expect(etatValidation(lignes, { a: 'breakage' }, { c: true })).toMatchObject({ renvois: 1, manquants: 0 });
    expect(signeUnite(-2, 'plein')).toBe('−2 pleins');
    expect(signeUnite(1, 'vide')).toBe('+1 vide');
  });
});
