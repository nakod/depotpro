import { cleBrouillon, ecrire, lire } from './db';

/**
 * Paniers de vente mis en attente (point 26) : plusieurs paniers gardés sur
 * l'appareil pendant qu'on sert un autre client, par compte. Ils ne réservent
 * pas le stock. Un journal (mise en attente, reprise, suppression sans vente,
 * suppression à la clôture) garde la trace pour le gérant.
 */
export const MAX_ATTENTE = 5;

export interface PanierAttente {
  id: string;
  /** Nom du client, sinon « Client 1 », « Client 2 »… */
  label: string;
  clientId: string;
  panier: Record<string, number>;
  returned: number;
  crateMode: 'pay_deposit' | 'on_account';
  n: number;
  total: number;
  at: string;
  by: string;
}

export type TypeEvenementPanier = 'attente' | 'reprise' | 'supprime' | 'cloture';

export interface EvenementPanier {
  id: string;
  at: string;
  type: TypeEvenementPanier;
  by: string;
  label: string;
  n: number;
  total: number;
}

export const LIBELLES_EVENEMENT: Record<TypeEvenementPanier, [string, string]> = {
  attente: ['Mis en attente', 't-amber'],
  reprise: ['Repris', 't-green'],
  supprime: ['Supprimé sans vente', 't-red'],
  cloture: ['Supprimé à la clôture', 't-red'],
};

/** Nom d'un nouveau panier : le client choisi, sinon le plus petit « Client N » libre après les existants. */
export function prochainLibelle(liste: Pick<PanierAttente, 'label'>[], nomClient?: string | null): string {
  if (nomClient) return nomClient;
  let max = 0;
  for (const p of liste) {
    const m = /^Client (\d+)$/.exec(p.label);
    if (m) max = Math.max(max, parseInt(m[1]!, 10));
  }
  return `Client ${max + 1}`;
}

/** Message d'erreur si on ne peut pas mettre le panier de côté, sinon null. */
export function refusMiseEnAttente(liste: unknown[], nbLignes: number): string | null {
  if (nbLignes === 0) return 'Le panier est vide.';
  if (liste.length >= MAX_ATTENTE) return `Déjà ${MAX_ATTENTE} paniers en attente : reprenez ou supprimez-en un avant d’en mettre un autre de côté.`;
  return null;
}

export const sans = (liste: PanierAttente[], id: string): PanierAttente[] => liste.filter((p) => p.id !== id);

/** Produits dont la quantité du panier dépasse le stock actuel (revérification à la reprise). */
export function stockInsuffisant(panier: Record<string, number>, stock: (id: string) => { nom: string; plein: number | null } | undefined): string[] {
  const noms: string[] = [];
  for (const [id, quantite] of Object.entries(panier)) {
    const p = stock(id);
    if (p && p.plein !== null && quantite > p.plein) noms.push(p.nom);
  }
  return noms;
}

export function resumeJournal(journal: EvenementPanier[]): { supprimes: number; montant: number } {
  const s = journal.filter((e) => e.type === 'supprime' || e.type === 'cloture');
  return { supprimes: s.length, montant: s.reduce((a, e) => a + e.total, 0) };
}

const cleAttente = (compte: string) => cleBrouillon('vente-attente', compte);
const CLE_JOURNAL = 'paniers:journal';

export async function listerAttente(compte: string): Promise<PanierAttente[]> {
  return (await lire<PanierAttente[]>(cleAttente(compte))) ?? [];
}

export async function ecrireAttente(compte: string, liste: PanierAttente[]): Promise<void> {
  await ecrire(cleAttente(compte), liste);
}

export async function lireJournal(): Promise<EvenementPanier[]> {
  return (await lire<EvenementPanier[]>(CLE_JOURNAL)) ?? [];
}

export async function consigner(e: Omit<EvenementPanier, 'id' | 'at'>): Promise<void> {
  const journal = await lireJournal();
  journal.unshift({ ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() });
  await ecrire(CLE_JOURNAL, journal.slice(0, 200));
}

/** Clôture de caisse : les paniers restants sont supprimés et consignés. */
export async function viderALaCloture(compte: string, par: string): Promise<number> {
  const liste = await listerAttente(compte);
  for (const p of liste) await consigner({ type: 'cloture', by: par, label: p.label, n: p.n, total: p.total });
  if (liste.length) await ecrireAttente(compte, []);
  return liste.length;
}
