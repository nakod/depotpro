import { describe, expect, it } from 'vitest';
import { chiffres, erreurCode, estTropSimple, genererCode } from './code';

describe('code d’accès', () => {
  it('exige 4 chiffres pour un compte dépôt, 8 caractères pour la plateforme', () => {
    expect(erreurCode(false, '4826')).toBeNull();
    expect(erreurCode(false, '482')).not.toBeNull();
    expect(erreurCode(false, '48a6')).not.toBeNull();
    expect(erreurCode(true, '4826')).not.toBeNull();
    expect(erreurCode(true, 'motdepasse')).toBeNull();
  });

  it('refuse les codes trop simples quand l’utilisateur les choisit', () => {
    for (const c of ['0000', '1111', '1234', '6789', '9876', '3210']) expect(estTropSimple(c)).toBe(true);
    for (const c of ['1357', '4826', '2580', '1243']) expect(estTropSimple(c)).toBe(false);
    expect(erreurCode(false, '1234', true)).not.toBeNull();
    expect(erreurCode(false, '1234')).toBeNull();
  });

  it('génère un code provisoire valide et filtre la saisie', () => {
    for (let i = 0; i < 50; i += 1) expect(erreurCode(false, genererCode(), true)).toBeNull();
    expect(chiffres('12 a3-45')).toBe('1234');
  });
});
