import { describe, expect, it } from 'vitest';
import { fournisseurDansFiltre, verifierReglement } from './Fournisseurs';

describe('Fournisseurs', () => {
  it('filtre « Dû » : seulement les soldes positifs', () => {
    expect(fournisseurDansFiltre({ balance: 5000 }, 'dus')).toBe(true);
    expect(fournisseurDansFiltre({ balance: 0 }, 'dus')).toBe(false);
    expect(fournisseurDansFiltre({ balance: null }, 'dus')).toBe(false);
    expect(fournisseurDansFiltre({ balance: 0 }, 'tous')).toBe(true);
  });
  it('règlement : jamais plus que la dette', () => {
    expect(verifierReglement(0, 1000)).toBeNull();
    expect(verifierReglement(1000, 1000)).toBeNull();
    expect(verifierReglement(1500, 1000)).toMatch(/dépasse/);
  });
});
