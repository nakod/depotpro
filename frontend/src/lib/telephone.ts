/**
 * Numéros multi-pays (miroir de backend App\Service\TelephoneService) :
 * l'utilisateur choisit le pays (indicatif) puis saisit son numéro national ;
 * l'application envoie le format international E.164 (+2290197000000).
 */
export interface Country {
  '@id'?: string;
  id?: string;
  iso: string;
  name: string;
  /** Sans « + » : 229. */
  dialCode: string;
  /** Nombres de chiffres admis pour le numéro national. */
  lengths: number[];
  example: string | null;
  currency: string;
  active: boolean;
  sortOrder: number;
}

/**
 * Copie de dp_pays (migration Version20261202210435) : l'écran de connexion
 * fonctionne au premier lancement même sans réseau. La liste de l'API la remplace.
 */
export const PAYS_REFERENCE: Country[] = [
  ['BJ', 'Bénin', '229', [8, 10], '01 97 00 00 00', 'XOF', 1],
  ['TG', 'Togo', '228', [8], '90 00 00 00', 'XOF', 2],
  ['CI', "Côte d'Ivoire", '225', [10], '07 00 00 00 00', 'XOF', 3],
  ['BF', 'Burkina Faso', '226', [8], '70 00 00 00', 'XOF', 4],
  ['NE', 'Niger', '227', [8], '90 00 00 00', 'XOF', 5],
  ['ML', 'Mali', '223', [8], '70 00 00 00', 'XOF', 6],
  ['SN', 'Sénégal', '221', [9], '77 000 00 00', 'XOF', 7],
  ['GN', 'Guinée', '224', [9], '620 00 00 00', 'GNF', 8],
  ['NG', 'Nigeria', '234', [10], '803 000 0000', 'NGN', 9],
  ['GH', 'Ghana', '233', [9], '24 000 0000', 'GHS', 10],
  ['CM', 'Cameroun', '237', [9], '6 70 00 00 00', 'XAF', 11],
  ['FR', 'France', '33', [9], '6 12 34 56 78', 'EUR', 20],
].map(([iso, name, dialCode, lengths, example, currency, sortOrder]) => ({
  iso, name, dialCode, lengths, example, currency, sortOrder, active: true,
}) as Country);

export const PAYS_PAR_DEFAUT = 'BJ';

/** Drapeau emoji à partir du code ISO (BJ → 🇧🇯). */
export function drapeau(iso: string): string {
  return iso.toUpperCase().replace(/./g, (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Chiffres du numéro national ; le 0 de préfixe national est retiré quand il est en trop (France : 06… → 6…). */
export function chiffresNationaux(country: Country, saisie: string): string {
  let n = saisie.replace(/\D/g, '');
  // Indicatif recopié par l'utilisateur dans le champ (229 97…) : on l'enlève.
  if (n.startsWith(country.dialCode) && !country.lengths.includes(n.length)) n = n.slice(country.dialCode.length);
  const max = Math.max(...country.lengths);
  if (n.length === max + 1 && n.startsWith('0')) n = n.slice(1);
  return n;
}

/** Numéro international E.164, ou '' si rien n'est saisi. */
export function composer(country: Country, saisie: string): string {
  const n = chiffresNationaux(country, saisie);
  return n ? `+${country.dialCode}${n}` : '';
}

/** Pays (indicatif le plus long) et numéro national d'un numéro international. */
export function decomposer(e164: string, liste: Country[]): { country: Country | null; national: string } {
  const chiffres = e164.replace(/\D/g, '');
  let country: Country | null = null;
  for (const p of liste) {
    if (chiffres.startsWith(p.dialCode) && (!country || p.dialCode.length > country.dialCode.length)) country = p;
  }
  return { country, national: country ? chiffres.slice(country.dialCode.length) : chiffres };
}

/** Message d'erreur si le numéro national ne convient pas au pays, sinon null. */
export function erreurTelephone(country: Country, saisie: string): string | null {
  const n = chiffresNationaux(country, saisie);
  if (!n) return 'Saisissez le numéro de téléphone.';
  if (!country.lengths.includes(n.length)) return `${country.name} : ${country.lengths.join(' ou ')} chiffres attendus après +${country.dialCode}.`;
  return null;
}

/** Affichage lisible : +229 01 97 00 00 00. */
export function afficherTelephone(e164: string | null | undefined, liste: Country[] = PAYS_REFERENCE): string {
  if (!e164) return '';
  const { country, national } = decomposer(e164, liste);
  if (!country) return e164;
  return `+${country.dialCode} ${national.replace(/(\d{2})(?=\d)/g, '$1 ')}`;
}
