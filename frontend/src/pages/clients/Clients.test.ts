import { describe, expect, it } from 'vitest';
import type { Customer } from '@/api/types';
import { clientExistant, preRemplir } from '@/components/NouveauClientDrawer';
import { clientDansFiltre, etatClient, libelleType, partPlafond, verifierEncaissement } from './Clients';

const c = (moneyBalance: number, creditLimit: number, extra: Partial<Customer> = {}) => ({ moneyBalance, creditLimit, name: 'Le Palmier', phone: '+2290197000001', type: 'maquis', ...extra }) as Customer;

describe('Clients', () => {
  it('état et jauge du plafond', () => {
    expect(etatClient(c(120, 100))[0]).toBe('Plafond dépassé');
    expect(etatClient(c(85, 100))[0]).toBe('Proche du plafond');
    expect(etatClient(c(10, 100))[0]).toBe('À jour');
    expect(etatClient(c(0, 100))[0]).toBe('Ne doit rien');
    expect(partPlafond(c(50, 200))).toBe(25);
    expect(partPlafond(c(50, 0))).toBe(0);
  });

  it('filtres Doivent et Plafond dépassé', () => {
    expect(clientDansFiltre(c(1, 10), 'doivent')).toBe(true);
    expect(clientDansFiltre(c(0, 10), 'doivent')).toBe(false);
    expect(clientDansFiltre(c(11, 10), 'plafond')).toBe(true);
  });

  it('type « Autre » avec sa précision', () => {
    expect(libelleType({ type: 'other', typeDetail: 'Cantine scolaire' })).toBe('Autre (Cantine scolaire)');
    expect(libelleType({ type: 'bar', typeDetail: null })).toBe('Bar');
  });

  it('encaissement : jamais plus que la dette', () => {
    expect(verifierEncaissement(5000, 4000)).toContain('dépasse');
    expect(verifierEncaissement(4000, 4000)).toBeNull();
  });

  it('doublon de téléphone et pré-remplissage', () => {
    expect(clientExistant([c(0, 0)], '+229 01 97 00 00 01')?.name).toBe('Le Palmier');
    expect(clientExistant([c(0, 0)], '+22901')).toBeUndefined();
    expect(preRemplir('Maquis Soleil')).toEqual({ name: 'Maquis Soleil', phone: '' });
    expect(preRemplir('+2290197000002').phone).toBe('+2290197000002');
    expect(preRemplir('01 97 00 00 02').name).toBe('');
  });
});
