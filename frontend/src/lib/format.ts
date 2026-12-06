/** Montants en FCFA entiers, nombres et dates au format français. */
export function nb(n: number | null | undefined): string {
  return Math.round(n ?? 0).toLocaleString('fr-FR').replace(/[  ]/g, ' ');
}

export function fcfa(n: number | null | undefined): string {
  return `${nb(n)} FCFA`;
}

export function signe(n: number): string {
  return n > 0 ? `+${nb(n)}` : n < 0 ? `−${nb(Math.abs(n))}` : '0';
}

export function date(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function dateHeure(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function time(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Initiales d'un nom (« Grâce Adjovi » → « GA »). */
export function initiales(name: string | null | undefined): string {
  return (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
}

/** Téléphone saisi au format local (« 97 00 00 00 ») → international (+22997000000). */
export function normaliserTelephone(saisie: string): string {
  if (saisie.includes('@')) return saisie.trim().toLowerCase();
  let t = saisie.replace(/[\s.\-()]/g, '');
  if (t.startsWith('00')) t = `+${t.slice(2)}`;
  if (t.startsWith('+')) return t;
  if (/^\d{8,10}$/.test(t)) return `+229${t}`;
  return t;
}

export const MODES_PAIEMENT: Record<string, string> = {
  cash: 'Espèces',
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  credit: 'Crédit',
  bank_transfer: 'Virement',
};

export const CLASSE_MODE: Record<string, string> = {
  cash: 't-green',
  mtn_momo: 't-amber',
  moov_money: 't-blue',
  credit: 't-red',
  bank_transfer: 't-blue',
};

export const MOTIFS_ECART: Record<string, string> = {
  breakage: 'Casse',
  loss_theft: 'Perte / vol',
  input_error: 'Erreur de saisie',
  gift: 'Dégustation / offert',
  unexplained: 'Non justifié',
};

export const TYPES_CLIENT: Record<string, string> = {
  maquis: 'Maquis',
  bar: 'Bar',
  hotel: 'Hôtel',
  refreshment_stand: 'Buvette',
  shop: 'Boutique',
  events: 'Événementiel',
  individual: 'Particulier',
  other: 'Autre',
};

export const CATEGORIES: Record<string, string> = {
  beer: 'Bière',
  soft_drink: 'Sans alcool',
  soda: 'Sucrerie',
  water: 'Eau',
};
