import { describe, expect, it } from 'vitest';
import { MENU_GERANT, navigationPour, premierePage } from './navigation';

describe('menu par profil (point 12)', () => {
  it('caissier : Ventes, Ma caisse, Clients ; profil Mon compte', () => {
    const menu = navigationPour('seller', true);
    expect(menu.principal.map((n) => n.label)).toEqual(['Ventes', 'Ma caisse', 'Clients']);
    expect(menu.profil.map((n) => n.label)).toEqual(['Mon compte']);
    expect(menu.principal.some((n) => 'section' in n)).toBe(false);
  });

  it('magasinier : Produits, Achats, Inventaire, Casse', () => {
    expect(navigationPour('storekeeper', true).principal.map((n) => n.label)).toEqual(['Produits', 'Achats', 'Inventaire', 'Casse']);
  });

  it('gérant : huit entrées du travail courant et les réglages dans le profil', () => {
    const menu = navigationPour('manager', true);
    expect(menu.principal.map((n) => n.label)).toEqual(['Accueil', 'Ventes', 'Achats', 'Produits', 'Inventaire', 'Clients', 'Caisses', 'Rapports']);
    expect(menu.profil.map((n) => n.label)).toEqual(['Mon compte', 'Utilisateurs', 'Appareils', 'Paramètres']);
    expect(menu.principal.find((n) => n.label === 'Achats')?.badge).toBe('achats');
    expect(menu.principal.find((n) => n.label === 'Inventaire')?.badge).toBe('inventaires');
  });

  it('propriétaire : deux entrées en vue « Tous les sites », le menu du gérant dans un site', () => {
    const tous = navigationPour('owner', false);
    expect(tous.principal.map((n) => n.label)).toEqual(['Accueil', 'Rapports']);
    expect(tous.profil.map((n) => n.label)).toEqual(['Mon compte', 'Utilisateurs', 'Appareils', 'Paramètres', 'Ma compagnie', 'Aide du support', 'Historique']);
    expect(navigationPour('owner', true).principal).toEqual(MENU_GERANT);
  });

  it('directeur : Historique dans le profil, pas Ma compagnie', () => {
    const menu = navigationPour('director', false);
    expect(menu.profil.map((n) => n.label)).toContain('Historique');
    expect(menu.profil.map((n) => n.label)).not.toContain('Ma compagnie');
  });

  it('équipe DépôtPro et support', () => {
    expect(navigationPour('admin', true).principal.map((n) => n.label)).toEqual(['Compagnies', 'Produits', 'Appareils', 'Synchro']);
    expect(navigationPour('admin', true).profil.map((n) => n.label)).toEqual(['Mon compte', 'Comptes', 'Pays', 'Interventions', 'Historique']);
    expect(navigationPour('support', true).principal.map((n) => n.label)).toEqual(['Recherche', 'Interventions']);
  });

  it('première page du menu', () => {
    expect(premierePage('seller', true).to).toBe('/vente');
    expect(premierePage('owner', false).to).toBe('/proprietaire');
    expect(premierePage('manager', true).to).toBe('/gerant');
  });
});
