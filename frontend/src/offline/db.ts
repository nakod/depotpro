import { createStore, del, get, set, keys } from 'idb-keyval';

/**
 * Magasins IndexedDB de la PWA (../docs/schema-base-de-donnees.md §4) :
 *  - file_envoi : opérations faites hors ligne, dans l'ordre ;
 *  - brouillons : ticket ou inventaire en cours (survivent à la fermeture) ;
 *  - appareil : utilisateurs de l'appareil (empreintes de code) ;
 * Le référentiel (produits, clients, stock) est dans le cache persistant de
 * TanStack Query (offline/queryClient.ts).
 */
const store = typeof indexedDB !== 'undefined' ? createStore('depotpro', 'donnees') : undefined;

export async function lire<T>(cle: string): Promise<T | undefined> {
  if (!store) return undefined;
  try {
    return await get<T>(cle, store);
  } catch {
    return undefined;
  }
}

export async function ecrire<T>(cle: string, value: T): Promise<void> {
  if (!store) return;
  await set(cle, value, store);
}

export async function effacer(cle: string): Promise<void> {
  if (!store) return;
  await del(cle, store);
}

export async function cles(): Promise<string[]> {
  if (!store) return [];
  return (await keys(store)).map(String);
}

/** Brouillon (ticket, inventaire, réception) propre à un compte. */
export function cleBrouillon(name: string, compte: string): string {
  return `brouillon:${compte}:${name}`;
}
