import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { gerantRoutes, magasinRoutes, venteRoutes } from './App';

function nom(route: { element?: React.ReactNode }): string {
  return ((route.element as ReactElement).type as { name?: string }).name ?? '';
}

function route(list: { path?: string; index?: boolean; element?: React.ReactNode }[], chemin: string) {
  return list.find((r) => r.path === chemin);
}

describe('routes des lots 2 à 4', () => {
  it('vente : liste, nouvelle vente, caisse', () => {
    expect(nom(venteRoutes[0]!)).toBe('Ventes');
    expect(nom(route(venteRoutes, 'nouvelle')!)).toBe('NouvelleVente');
    expect(nom(route(venteRoutes, 'caisse')!)).toBe('MaCaisse');
  });

  it('magasin : liste et nouvel achat du magasinier', () => {
    expect(nom(route(magasinRoutes, 'achats')!)).toBe('Achats');
    expect(nom(route(magasinRoutes, 'achats/nouveau')!)).toBe('NouvelAchat');
  });

  it('gérant : liste et nouvel achat du gérant', () => {
    expect(nom(route(gerantRoutes, 'ventes')!)).toBe('Ventes');
    expect(nom(route(gerantRoutes, 'ventes/nouvelle')!)).toBe('NouvelleVente');
    expect(nom(route(gerantRoutes, 'achats')!)).toBe('Achats');
    expect(nom(route(gerantRoutes, 'achats/nouveau')!)).toBe('NouvelAchat');
  });
});
