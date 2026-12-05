/**
 * Hiérarchie des rôles : miroir EXACT de role_hierarchy dans
 * backend/config/packages/security.yaml (README § Hiérarchie Symfony).
 * Les rôles plateforme n'héritent pas des rôles métier.
 */
export const HIERARCHIE: Record<string, string[]> = {
  ROLE_SUPER_ADMIN: ['ROLE_USER'],
  ROLE_IMPERSONATOR: ['ROLE_ALLOWED_TO_SWITCH', 'ROLE_USER'],
  ROLE_OWNER: ['ROLE_DIRECTOR'],
  ROLE_DIRECTOR: ['ROLE_MANAGER'],
  ROLE_MANAGER: ['ROLE_SELLER', 'ROLE_STOREKEEPER'],
  ROLE_SELLER: ['ROLE_USER'],
  ROLE_STOREKEEPER: ['ROLE_USER'],
};

/** Rôles atteignables (le rôle et tous ceux dont il hérite). */
export function rolesAtteignables(roles: string[]): Set<string> {
  const out = new Set<string>();
  const pile = [...roles];
  while (pile.length) {
    const r = pile.pop()!;
    if (out.has(r)) continue;
    out.add(r);
    pile.push(...(HIERARCHIE[r] ?? []));
  }
  return out;
}

export function hasRole(roles: string[] | undefined, role: string): boolean {
  return rolesAtteignables(roles ?? []).has(role);
}

export type Profil = 'admin' | 'support' | 'owner' | 'director' | 'manager' | 'seller' | 'storekeeper';

/** Rôle principal, dans l'ordre de priorité. */
export function profileOf(roles: string[] | undefined): Profil | null {
  const r = roles ?? [];
  if (r.includes('ROLE_SUPER_ADMIN')) return 'admin';
  if (r.includes('ROLE_IMPERSONATOR')) return 'support';
  if (r.includes('ROLE_OWNER')) return 'owner';
  if (r.includes('ROLE_DIRECTOR')) return 'director';
  if (r.includes('ROLE_MANAGER')) return 'manager';
  if (r.includes('ROLE_SELLER')) return 'seller';
  if (r.includes('ROLE_STOREKEEPER')) return 'storekeeper';
  return null;
}

/** Espace (route) de chaque profil : README § Rôles et espaces. */
export const ESPACES: Record<Profil, string> = {
  admin: '/admin',
  support: '/support',
  owner: '/proprietaire',
  director: '/direction',
  manager: '/gerant',
  seller: '/vente',
  storekeeper: '/magasin',
};

export const LIBELLES: Record<Profil, string> = {
  admin: 'Super-admin',
  support: 'Support',
  owner: 'Propriétaire',
  director: 'Directeur',
  manager: 'Gérant',
  seller: 'Caissier',
  storekeeper: 'Magasinier',
};

/** Rôle de compagnie (OWNER, DIRECTOR) : accès à « Tous les sites ». */
export function aRoleCompagnie(roles: string[] | undefined): boolean {
  return hasRole(roles, 'ROLE_DIRECTOR');
}

/** Page de connexion de l'équipe DépôtPro (Super-admin, Support) : mot de passe. */
export const CONNEXION_PLATEFORME = '/admin/connexion';

/** Page de connexion selon l'espace demandé (plateforme ou dépôt). */
export function connexionPour(chemin: string): string {
  return chemin.startsWith('/admin') || chemin.startsWith('/support') ? CONNEXION_PLATEFORME : '/connexion';
}

export function espaceDe(roles: string[] | undefined): string {
  const p = profileOf(roles);
  return p ? ESPACES[p] : '/connexion';
}
