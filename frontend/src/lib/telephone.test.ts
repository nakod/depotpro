import { describe, expect, it } from 'vitest';
import { afficherTelephone, composer, decomposer, erreurTelephone, PAYS_REFERENCE } from './telephone';

const country = (iso: string) => PAYS_REFERENCE.find((p) => p.iso === iso)!;

describe('téléphone multi-pays', () => {
  it("compose le numéro international sans que l'utilisateur tape l'indicatif", () => {
    expect(composer(country('BJ'), '97 00 00 05')).toBe('+22997000005');
    expect(composer(country('BJ'), '01 97 00 00 05')).toBe('+2290197000005');
    expect(composer(country('TG'), '90.11.22.33')).toBe('+22890112233');
    expect(composer(country('FR'), '06 12 34 56 78')).toBe('+33612345678');
    expect(composer(country('BJ'), '229 97 00 00 05')).toBe('+22997000005');
    expect(composer(country('BJ'), '')).toBe('');
  });

  it('vérifie la longueur selon le pays', () => {
    expect(erreurTelephone(country('BJ'), '97000005')).toBeNull();
    expect(erreurTelephone(country('BJ'), '0197000005')).toBeNull();
    expect(erreurTelephone(country('BJ'), '970000051')).toMatch(/8 ou 10 chiffres/);
    expect(erreurTelephone(country('CI'), '07000000')).toMatch(/10 chiffres/);
  });

  it('retrouve le pays et affiche le numéro', () => {
    const r = decomposer('+22890112233', PAYS_REFERENCE);
    expect(r.country?.iso).toBe('TG');
    expect(r.national).toBe('90112233');
    expect(afficherTelephone('+2290197000005')).toBe('+229 01 97 00 00 05');
    expect(afficherTelephone('+99912345')).toBe('+99912345');
  });
});
