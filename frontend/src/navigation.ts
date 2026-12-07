import type { IconName } from '@/theme/icons';
import type { Profil } from '@/auth/roles';

/**
 * Menu de chaque espace (point 12 de docs/ameliorations.md) : un mot par entrée,
 * icône, aucune section. Les comptes et réglages passent par le menu profil
 * (point 5). `badge` : compteur d'éléments à valider, masqué à 0.
 */
export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  badge?: 'achats' | 'inventaires';
  /** Sous-menu (un mot, sans icône) : la ligne s'ouvre et se ferme, `to` est sa première page. */
  enfants?: { to: string; label: string }[];
}

export interface MenuProfil {
  principal: NavItem[];
  profil: NavItem[];
}

const COMPTE: Record<Profil, NavItem> = {
  admin: { to: '/admin/compte', label: 'Mon compte', icon: 'lock' },
  support: { to: '/support/compte', label: 'Mon compte', icon: 'lock' },
  owner: { to: '/proprietaire/compte', label: 'Mon compte', icon: 'lock' },
  director: { to: '/direction/compte', label: 'Mon compte', icon: 'lock' },
  manager: { to: '/gerant/compte', label: 'Mon compte', icon: 'lock' },
  seller: { to: '/vente/compte', label: 'Mon compte', icon: 'lock' },
  storekeeper: { to: '/magasin/compte', label: 'Mon compte', icon: 'lock' },
};

const REGLAGES_SITE: Record<'owner' | 'director' | 'manager', NavItem[]> = {
  owner: [
    { to: '/proprietaire/utilisateurs', label: 'Utilisateurs', icon: 'users' },
    { to: '/proprietaire/appareils', label: 'Appareils', icon: 'phone' },
    { to: '/proprietaire/parametres', label: 'Paramètres', icon: 'gear' },
  ],
  director: [
    { to: '/direction/utilisateurs', label: 'Utilisateurs', icon: 'users' },
    { to: '/direction/appareils', label: 'Appareils', icon: 'phone' },
    { to: '/direction/parametres', label: 'Paramètres', icon: 'gear' },
  ],
  manager: [
    { to: '/gerant/utilisateurs', label: 'Utilisateurs', icon: 'users' },
    { to: '/gerant/appareils', label: 'Appareils', icon: 'phone' },
    { to: '/gerant/parametres', label: 'Paramètres', icon: 'gear' },
  ],
};

export const MENU_GERANT: NavItem[] = [
  { to: '/gerant', label: 'Accueil', icon: 'home' },
  { to: '/gerant/ventes', label: 'Ventes', icon: 'cart', enfants: [{ to: '/gerant/ventes', label: 'Ventes' }, { to: '/gerant/clients', label: 'Clients' }] },
  { to: '/gerant/achats', label: 'Achats', icon: 'truck', badge: 'achats', enfants: [{ to: '/gerant/achats', label: 'Achats' }, { to: '/gerant/fournisseurs', label: 'Fournisseurs' }] },
  { to: '/gerant/produits', label: 'Produits', icon: 'crate', enfants: [{ to: '/gerant/produits', label: 'Produits' }, { to: '/gerant/categories', label: 'Catégories' }] },
  { to: '/gerant/inventaire', label: 'Inventaire', icon: 'scale', badge: 'inventaires' },
  { to: '/gerant/caisses', label: 'Caisses', icon: 'wallet' },
  { to: '/gerant/rapports', label: 'Rapports', icon: 'chart' },
];

/** Menus fixes des profils ; le propriétaire / directeur dépend de la vue « Tous les sites ». */
export const NAVIGATION: Record<Exclude<Profil, 'owner' | 'director'>, MenuProfil> = {
  seller: {
    principal: [
      { to: '/vente', label: 'Ventes', icon: 'cart', enfants: [{ to: '/vente', label: 'Ventes' }, { to: '/vente/clients', label: 'Clients' }] },
      { to: '/vente/caisse', label: 'Ma caisse', icon: 'wallet' },
    ],
    profil: [COMPTE.seller],
  },
  storekeeper: {
    principal: [
      { to: '/magasin/produits', label: 'Produits', icon: 'crate' },
      { to: '/magasin/achats', label: 'Achats', icon: 'truck' },
      { to: '/magasin/inventaire', label: 'Inventaire', icon: 'scale' },
      { to: '/magasin/casse', label: 'Casse', icon: 'alert' },
    ],
    profil: [COMPTE.storekeeper],
  },
  manager: {
    principal: MENU_GERANT,
    profil: [COMPTE.manager, ...REGLAGES_SITE.manager],
  },
  support: {
    principal: [
      { to: '/support', label: 'Recherche', icon: 'search' },
      { to: '/support/historique', label: 'Interventions', icon: 'clock' },
    ],
    profil: [COMPTE.support],
  },
  admin: {
    principal: [
      { to: '/admin', label: 'Compagnies', icon: 'box' },
      { to: '/admin/catalogue', label: 'Produits', icon: 'crate' },
      { to: '/admin/appareils', label: 'Appareils', icon: 'phone' },
      { to: '/admin/synchro', label: 'Synchro', icon: 'send' },
    ],
    profil: [
      COMPTE.admin,
      { to: '/admin/comptes', label: 'Comptes', icon: 'users' },
      { to: '/admin/pays', label: 'Pays', icon: 'phone' },
      { to: '/admin/impersonations', label: 'Interventions', icon: 'send' },
      { to: '/admin/audit', label: 'Historique', icon: 'clock' },
    ],
  },
};

/**
 * Menu d'un profil. Propriétaire / directeur : deux entrées en vue « Tous les
 * sites », le menu du gérant une fois entré dans un site.
 */
export function navigationPour(profil: Profil, enSite: boolean): MenuProfil {
  if (profil === 'owner' || profil === 'director') {
    const base = profil === 'owner' ? '/proprietaire' : '/direction';
    const profilMenu: NavItem[] = [COMPTE[profil], ...REGLAGES_SITE[profil]];
    if (profil === 'owner') {
      profilMenu.push(
        { to: `${base}/compagnie`, label: 'Ma compagnie', icon: 'gear' },
        { to: `${base}/interventions`, label: 'Aide du support', icon: 'send' },
      );
    }
    profilMenu.push({ to: `${base}/audit`, label: 'Historique', icon: 'clock' });
    return {
      principal: enSite
        ? MENU_GERANT
        : [
            { to: base, label: 'Accueil', icon: 'home' },
            { to: `${base}/rapports`, label: 'Rapports', icon: 'chart' },
          ],
      profil: profilMenu,
    };
  }
  return NAVIGATION[profil];
}

/** Première page du menu (lien « Aller à … » de l'accès refusé). */
export function premierePage(profil: Profil, enSite = false): NavItem {
  return navigationPour(profil, enSite).principal[0] ?? { to: '/', label: 'Accueil', icon: 'home' };
}

/** Ancienne route d'un espace (favori) et sa cible : jamais de 404. */
export interface AncienneRoute {
  espace: '/gerant' | '/magasin' | '/proprietaire' | '/direction' | '/admin';
  path: string;
  to: string;
}

export const ANCIENNES_ROUTES: AncienneRoute[] = [
  { espace: '/gerant', path: 'vente', to: '/gerant/ventes/nouvelle' },
  { espace: '/gerant', path: 'reception', to: '/gerant/achats/nouveau' },
  { espace: '/gerant', path: 'stocks', to: '/gerant/produits' },
  { espace: '/gerant', path: 'validations', to: '/gerant/achats?statut=a_valider' },
  { espace: '/gerant', path: 'caisse', to: '/gerant/caisses' },
  { espace: '/gerant', path: 'ma-caisse', to: '/gerant/caisses' },
  { espace: '/gerant', path: 'alertes', to: '/gerant' },
  { espace: '/magasin', path: 'reception', to: '/magasin/achats/nouveau' },
  { espace: '/proprietaire', path: 'validations', to: '/gerant/achats?statut=a_valider' },
  { espace: '/proprietaire', path: 'alertes', to: '/proprietaire' },
  { espace: '/direction', path: 'validations', to: '/gerant/achats?statut=a_valider' },
  { espace: '/direction', path: 'alertes', to: '/direction' },
  { espace: '/admin', path: 'produits', to: '/admin/catalogue' },
];

export function redirectionsDe(espace: AncienneRoute['espace']): { path: string; to: string }[] {
  return ANCIENNES_ROUTES.filter((r) => r.espace === espace).map(({ path, to }) => ({ path, to }));
}
