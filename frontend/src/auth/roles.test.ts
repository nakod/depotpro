import { describe, expect, it } from 'vitest';
import { espaceDe, hasRole, profileOf } from './roles';

describe('hiérarchie des rôles (miroir de security.yaml)', () => {
  it('le propriétaire hérite du gérant, du vendeur et du magasinier', () => {
    expect(hasRole(['ROLE_OWNER'], 'ROLE_MANAGER')).toBe(true);
    expect(hasRole(['ROLE_OWNER'], 'ROLE_SELLER')).toBe(true);
    expect(hasRole(['ROLE_OWNER'], 'ROLE_STOREKEEPER')).toBe(true);
  });

  it("le super-admin n'hérite NI du support NI des rôles dépôt", () => {
    expect(hasRole(['ROLE_SUPER_ADMIN'], 'ROLE_IMPERSONATOR')).toBe(false); // seul le Support se connecte « en tant que »
    expect(hasRole(['ROLE_SUPER_ADMIN'], 'ROLE_ALLOWED_TO_SWITCH')).toBe(false);
    expect(hasRole(['ROLE_SUPER_ADMIN'], 'ROLE_MANAGER')).toBe(false);
    expect(hasRole(['ROLE_SUPER_ADMIN'], 'ROLE_SELLER')).toBe(false);
  });

  it("un vendeur n'est ni magasinier ni gérant", () => {
    expect(hasRole(['ROLE_SELLER'], 'ROLE_STOREKEEPER')).toBe(false);
    expect(hasRole(['ROLE_SELLER'], 'ROLE_MANAGER')).toBe(false);
  });

  it('espace du rôle principal', () => {
    expect(espaceDe(['ROLE_USER', 'ROLE_SUPER_ADMIN'])).toBe('/admin');
    expect(espaceDe(['ROLE_IMPERSONATOR'])).toBe('/support');
    expect(espaceDe(['ROLE_OWNER'])).toBe('/proprietaire');
    expect(espaceDe(['ROLE_MANAGER'])).toBe('/gerant');
    expect(espaceDe(['ROLE_SELLER'])).toBe('/vente');
    expect(espaceDe(['ROLE_STOREKEEPER'])).toBe('/magasin');
    expect(espaceDe([])).toBe('/connexion');
    expect(profileOf(['ROLE_SELLER', 'ROLE_MANAGER'])).toBe('manager');
  });
});
