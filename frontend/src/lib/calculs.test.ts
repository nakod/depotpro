import { describe, expect, it } from 'vitest';
import { dansLePlafond, cashDiscrepancy, modesAutorises, numeroTicket, totauxVente, discrepancyValue } from './calculs';
import { fcfa, normaliserTelephone } from './format';
import { uuidv7 } from './uuid';

const maquette = [
  { produitId: 'bft65', quantity: 10, unitPrice: 7800, deposit: true },
  { produitId: 'coc30', quantity: 5, unitPrice: 6000, deposit: true },
];

describe('vente de la maquette (10 Beaufort + 5 Coca, 12 vides rendus)', () => {
  it('payer la consigne : 108 000 + 3 × 3 600 = 118 800', () => {
    const t = totauxVente(maquette, 12, 'pay_deposit', 3600);
    expect(t.subtotal).toBe(108000);
    expect(t.depositedCrates).toBe(15);
    expect(t.manquants).toBe(3);
    expect(t.depositAmount).toBe(10800);
    expect(t.total).toBe(118800);
    expect(fcfa(t.total)).toBe('118 800 FCFA');
  });

  it('au compte : total sans consigne, 3 casiers dus', () => {
    const t = totauxVente(maquette, 12, 'on_account', 3600);
    expect(t.total).toBe(108000);
    expect(t.cratesOnAccount).toBe(3);
  });

  it("l'eau en pack n'est pas consignée", () => {
    const t = totauxVente([{ produitId: 'water', quantity: 10, unitPrice: 2700, deposit: false }], 0, 'pay_deposit', 3600);
    expect(t.depositedCrates).toBe(0);
    expect(t.total).toBe(27000);
  });

  it('crédit et « au compte » interdits au client comptoir', () => {
    expect(modesAutorises(true)).toEqual({ credit: false, onAccount: false });
    expect(modesAutorises(false)).toEqual({ credit: true, onAccount: true });
  });

  it('plafond de crédit', () => {
    expect(dansLePlafond(700000, 800000, 100000)).toBe(true);
    expect(dansLePlafond(700000, 800000, 100001)).toBe(false);
  });
});

describe('caisse, inventaire, numérotation', () => {
  it('écart de caisse', () => {
    expect(cashDiscrepancy(642300, 642300).status).toBe('juste');
    expect(cashDiscrepancy(640000, 642300)).toEqual({ discrepancy: -2300, status: 'manquant' });
    expect(cashDiscrepancy(650000, 642300).status).toBe('excedent');
  });

  it("valeur d'un écart d'inventaire (Castel −3 au prix d'achat 6 450)", () => {
    expect(discrepancyValue(-3, 0, 6450, 3600)).toBe(-19350);
    expect(discrepancyValue(0, -2, 13000, 3600)).toBe(-7200);
  });

  it('numéro de ticket et UUID v7', () => {
    expect(numeroTicket('C1', 231)).toBe('C1-000231');
    const a = uuidv7();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('téléphone au format local', () => {
    expect(normaliserTelephone('97 00 00 03')).toBe('+22997000003');
    expect(normaliserTelephone('+229 01 97 00 00 01')).toBe('+2290197000001');
    expect(normaliserTelephone('a@b.bj')).toBe('a@b.bj');
  });
});
