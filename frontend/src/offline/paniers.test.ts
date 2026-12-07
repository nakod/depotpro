import { describe, expect, it } from 'vitest';
import { MAX_ATTENTE, prochainLibelle, refusMiseEnAttente, resumeJournal, sans, stockInsuffisant } from './paniers';

const p = (id: string, label: string) => ({ id, label, clientId: '', panier: {}, returned: 0, crateMode: 'pay_deposit' as const, n: 1, total: 1000, at: '', by: '' });

describe('paniers en attente', () => {
  it('nom : le client choisi, sinon « Client N » après les existants', () => {
    expect(prochainLibelle([], 'Maquis La Paillote')).toBe('Maquis La Paillote');
    expect(prochainLibelle([])).toBe('Client 1');
    expect(prochainLibelle([p('a', 'Client 1'), p('b', 'Maquis X'), p('c', 'Client 3')])).toBe('Client 4');
  });

  it('refuse un panier vide et au-delà de la limite', () => {
    expect(refusMiseEnAttente([], 0)).toMatch(/vide/);
    expect(refusMiseEnAttente(new Array(MAX_ATTENTE).fill(0), 2)).toMatch(/Déjà 5/);
    expect(refusMiseEnAttente([1], 2)).toBeNull();
  });

  it('retire un panier par son identifiant', () => {
    expect(sans([p('a', 'A'), p('b', 'B')], 'a').map((x) => x.id)).toEqual(['b']);
  });

  it('revérifie le stock à la reprise', () => {
    const stock = (id: string) => ({ bft: { nom: 'Beaufort', plein: 3 }, cst: { nom: 'Castel', plein: null } } as Record<string, { nom: string; plein: number | null }>)[id];
    expect(stockInsuffisant({ bft: 5, cst: 99, inconnu: 1 }, stock)).toEqual(['Beaufort']);
    expect(stockInsuffisant({ bft: 3 }, stock)).toEqual([]);
  });

  it('résume les paniers supprimés sans vente (suppression et clôture)', () => {
    const e = (type: 'attente' | 'reprise' | 'supprime' | 'cloture', total: number) => ({ id: type + total, at: '', type, by: 'x', label: 'x', n: 1, total });
    expect(resumeJournal([e('attente', 100), e('supprime', 22400), e('cloture', 5000), e('reprise', 7)])).toEqual({ supprimes: 2, montant: 27400 });
  });
});
