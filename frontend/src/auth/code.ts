/**
 * Code d'accès (miroir de backend App\Service\CodeAccesService) :
 *  - compte dépôt : code à 4 chiffres, qui sert aussi au déverrouillage hors ligne ;
 *  - compte plateforme (Super-admin, Support) : mot de passe de 8 caractères minimum.
 * L'API reste juge ; ces fonctions servent à guider la saisie.
 */
export const LONGUEUR_CODE = 4;
export const LONGUEUR_MOT_DE_PASSE = 8;

/**
 * Code provisoire par défaut d'un compte de dépôt (création, réinitialisation) :
 * le compte choisit le sien à la première connexion. Miroir de
 * AccessCodeService::CODE_PROVISOIRE (serveur).
 */
export const CODE_PROVISOIRE = '2508';

/** 4 chiffres identiques ou suite (0123, 9876…) : refusés comme code personnel. */
export function estTropSimple(code: string): boolean {
  const pas = Array.from({ length: code.length - 1 }, (_, i) => Number(code[i + 1]) - Number(code[i]));
  return new Set(pas).size === 1 && [-1, 0, 1].includes(pas[0]!);
}

/** Message d'erreur si le secret ne convient pas, sinon null. */
export function erreurCode(platform: boolean, secret: string, choisi = false): string | null {
  if (platform) return secret.length < LONGUEUR_MOT_DE_PASSE ? 'Le mot de passe doit faire au moins 8 caractères.' : null;
  if (!/^\d{4}$/.test(secret)) return 'Le code doit comporter exactement 4 chiffres.';
  if (choisi && estTropSimple(secret)) return 'Code trop facile à deviner (ex. 0000, 1234) : choisissez-en un autre.';
  return null;
}

/** Code provisoire tiré au hasard (l'administrateur peut aussi le saisir). */
export function genererCode(): string {
  const n = new Uint16Array(1);
  let code = '';
  do {
    crypto.getRandomValues(n);
    code = String(n[0]! % 10_000).padStart(LONGUEUR_CODE, '0');
  } while (estTropSimple(code));
  return code;
}

/** Ne garde que les chiffres, 4 au plus. */
export function chiffres(value: string): string {
  return value.replace(/\D/g, '').slice(0, LONGUEUR_CODE);
}
