import { describe, expect, it } from 'vitest';
import type { ReglagesSite } from '@/api/types';
import { basculer, verifierParametres } from './Parametres';

const settings: ReglagesSite = { ifu: null, openingTime: null, closingTime: null, paymentMethods: ['cash'], defaultFloat: 0, blockOverLimit: true };

describe('Paramètres', () => {
  it('nom obligatoire : retour sur l’onglet Site', () => {
    expect(verifierParametres({ name: '  ', settings })).toEqual(['site', 'Le nom du site est obligatoire.']);
    expect(verifierParametres({ name: 'Dépôt', settings })).toBeNull();
  });

  it('ouverture et fermeture vont ensemble', () => {
    expect(verifierParametres({ name: 'Dépôt', settings: { ...settings, openingTime: '07:00' } })?.[0]).toBe('site');
    expect(verifierParametres({ name: 'Dépôt', settings: { ...settings, openingTime: '07:00', closingTime: '21:00' } })).toBeNull();
  });

  it('cocher et décocher un mode', () => {
    expect(basculer(['cash'], 'credit', true)).toEqual(['cash', 'credit']);
    expect(basculer(['cash', 'credit'], 'credit', false)).toEqual(['cash']);
    expect(basculer(['cash'], 'cash', true)).toEqual(['cash']);
  });
});
