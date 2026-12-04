import type { IconName } from '@/theme/icons';
import type { Profil } from '@/auth/roles';

/**
 * Menu de chaque espace (modèle auto-moto navigation.ts). `lot` : entrée d'un
 * lot non livré → « bientôt disponible » (ComingSoonPage).
 */
export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  section?: string;
  lot?: number;
}

export const NAVIGATION: Record<Profil, NavItem[]> = {
  seller: [
    { to: '/vente', label: 'Nouvelle vente', icon: 'cart', section: 'Opérations' },
    { to: '/vente/caisse', label: 'Ma caisse', icon: 'wallet' },
    { to: '/vente/clients', label: 'Soldes clients', icon: 'users' },
    { to: '/vente/compte', label: 'Mon compte', icon: 'lock', section: 'Compte' },
  ],
  storekeeper: [
    { to: '/magasin', label: 'Stock', icon: 'crate', section: 'Magasin' },
    { to: '/magasin/reception', label: 'Réception', icon: 'truck' },
    { to: '/magasin/inventaire', label: 'Inventaire', icon: 'scale' },
    { to: '/magasin/casse', label: 'Casse', icon: 'alert' },
    { to: '/magasin/compte', label: 'Mon compte', icon: 'lock', section: 'Compte' },
  ],
  manager: [
    { to: '/gerant', label: 'Tableau de bord', icon: 'grid', section: 'Opérations' },
    { to: '/gerant/vente', label: 'Nouvelle vente', icon: 'cart' },
    { to: '/gerant/stocks', label: 'Stocks & emballages', icon: 'crate' },
    { to: '/gerant/reception', label: 'Approvisionnement', icon: 'truck' },
    { to: '/gerant/inventaire', label: 'Inventaire', icon: 'scale' },
    { to: '/gerant/validations', label: 'Validations', icon: 'check' },
    { to: '/gerant/clients', label: 'Clients & crédits', icon: 'users', section: 'Gestion' },
    { to: '/gerant/caisse', label: 'Caisse', icon: 'wallet' },
    { to: '/gerant/alertes', label: 'Alertes', icon: 'alert' },
    { to: '/gerant/rapports', label: 'Rapports', icon: 'chart' },
    { to: '/gerant/utilisateurs', label: 'Utilisateurs', icon: 'users', section: 'Réglages' },
    { to: '/gerant/appareils', label: 'Appareils', icon: 'phone' },
    { to: '/gerant/parametres', label: 'Paramètres', icon: 'gear' },
    { to: '/gerant/compte', label: 'Mon compte', icon: 'lock' },
  ],
  owner: [
    { to: '/proprietaire', label: 'Tableau de bord', icon: 'grid', section: 'Pilotage' },
    { to: '/proprietaire/rapports', label: 'Rapports', icon: 'chart' },
    { to: '/proprietaire/validations', label: 'Validations', icon: 'check' },
    { to: '/proprietaire/alertes', label: 'Alertes', icon: 'alert' },
    { to: '/proprietaire/gestion', label: 'Opérations du site', icon: 'box' },
    { to: '/proprietaire/compagnie', label: 'Ma compagnie', icon: 'gear', section: 'Contrôle' },
    { to: '/proprietaire/parametres', label: 'Paramètres du site', icon: 'gear' },
    { to: '/proprietaire/utilisateurs', label: 'Utilisateurs', icon: 'users' },
    { to: '/proprietaire/interventions', label: 'Interventions support', icon: 'send' },
    { to: '/proprietaire/audit', label: "Journal d'audit", icon: 'clock' },
    { to: '/proprietaire/compte', label: 'Mon compte', icon: 'lock' },
  ],
  director: [
    { to: '/direction', label: 'Tableau de bord', icon: 'grid', section: 'Pilotage' },
    { to: '/direction/rapports', label: 'Rapports', icon: 'chart' },
    { to: '/direction/validations', label: 'Validations', icon: 'check' },
    { to: '/direction/alertes', label: 'Alertes', icon: 'alert' },
    { to: '/direction/gestion', label: 'Opérations du site', icon: 'box' },
    { to: '/direction/parametres', label: 'Paramètres du site', icon: 'gear', section: 'Contrôle' },
    { to: '/direction/utilisateurs', label: 'Utilisateurs', icon: 'users' },
    { to: '/direction/audit', label: "Journal d'audit", icon: 'clock' },
    { to: '/direction/compte', label: 'Mon compte', icon: 'lock' },
  ],
  support: [
    { to: '/support', label: 'Recherche', icon: 'search', section: 'Assistance' },
    { to: '/support/historique', label: 'Mes interventions', icon: 'clock' },
    { to: '/support/compte', label: 'Mon compte', icon: 'lock', section: 'Compte' },
  ],
  admin: [
    { to: '/admin', label: 'Compagnies', icon: 'box', section: 'Plateforme' },
    { to: '/admin/appareils', label: 'Appareils', icon: 'phone' },
    { to: '/admin/synchro', label: 'Synchronisation', icon: 'send' },
    { to: '/admin/comptes', label: 'Comptes plateforme', icon: 'users', section: 'Équipe' },
    { to: '/admin/catalogue', label: 'Catalogue commun', icon: 'crate' },
    { to: '/admin/pays', label: 'Pays et indicatifs', icon: 'phone' },
    { to: '/admin/impersonations', label: 'Impersonations', icon: 'lock' },
    { to: '/admin/audit', label: "Journal d'audit", icon: 'clock' },
    { to: '/admin/compte', label: 'Mon compte', icon: 'lock' },
  ],
};
