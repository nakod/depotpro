import { describe, expect, it } from 'vitest';
import { ANCIENNES_ROUTES, MENU_GERANT, navigationPour, premierePage, redirectionsDe } from './navigation';

describe('menu par profil (point 12)', () => {
  it('caissier : Ventes (avec Clients), Ma caisse ; profil Mon compte', () => {
    const menu = navigationPour('seller', true);
    expect(menu.principal.map((n) => n.label)).toEqual(['Ventes', 'Ma caisse']);
    expect(menu.principal[0]!.enfants!.map((n) => n.label)).toEqual(['Ventes', 'Clients']);
    expect(menu.profil.map((n) => n.label)).toEqual(['Mon compte']);
    expect(menu.principal.some((n) => 'section' in n)).toBe(false);
  });

  it('magasinier : Produits, Achats, Inventaire, Casse', () => {
    expect(navigationPour('storekeeper', true).principal.map((n) => n.label)).toEqual(['Produits', 'Achats', 'Inventaire', 'Casse']);
  });

  it('gérant : sept entrées du travail courant, trois avec sous-menu et les réglages dans le profil', () => {
    const menu = navigationPour('manager', true);
    expect(menu.principal.map((n) => n.label)).toEqual(['Accueil', 'Ventes', 'Achats', 'Produits', 'Inventaire', 'Caisses', 'Rapports']);
    expect(menu.principal.filter((n) => n.enfants).map((n) => `${n.label}: ${n.enfants!.map((e) => e.label).join(' + ')}`)).toEqual(['Ventes: Ventes + Clients', 'Achats: Achats + Fournisseurs', 'Produits: Produits + Catégories']);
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

  it('chaque ancienne route redirige vers la bonne cible', () => {
    const cible = (espace: string, path: string) => ANCIENNES_ROUTES.find((r) => r.espace === espace && r.path === path)?.to;
    expect(cible('/gerant', 'vente')).toBe('/gerant/ventes/nouvelle');
    expect(cible('/gerant', 'reception')).toBe('/gerant/achats/nouveau');
    expect(cible('/gerant', 'stocks')).toBe('/gerant/produits');
    expect(cible('/gerant', 'validations')).toBe('/gerant/achats?statut=a_valider');
    expect(cible('/gerant', 'caisse')).toBe('/gerant/caisses');
    expect(cible('/gerant', 'ma-caisse')).toBe('/gerant/caisses');
    expect(cible('/gerant', 'alertes')).toBe('/gerant');
    expect(cible('/magasin', 'reception')).toBe('/magasin/achats/nouveau');
    expect(cible('/proprietaire', 'validations')).toBe('/gerant/achats?statut=a_valider');
    expect(cible('/proprietaire', 'alertes')).toBe('/proprietaire');
    expect(cible('/direction', 'validations')).toBe('/gerant/achats?statut=a_valider');
    expect(cible('/direction', 'alertes')).toBe('/direction');
    expect(cible('/admin', 'produits')).toBe('/admin/catalogue');
    expect(redirectionsDe('/gerant')).toHaveLength(7);
    expect(redirectionsDe('/magasin')).toHaveLength(1);
  });
});
