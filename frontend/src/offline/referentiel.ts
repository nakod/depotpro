import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { apiAll } from '@/api/http';
import type { Categorie, Customer, Supplier, SiteProduct } from '@/api/types';
import { queryClient } from './queryClient';

/**
 * Référentiel téléchargé pour travailler hors ligne (modèle qoutur
 * useOfflineSync) : complet la première fois, puis DIFFÉRENTIEL par
 * updated[after] ; les fiches supprimées (supprimeLe) sont retirées.
 */
type Ressource = 'produits' | 'categories' | 'clients' | 'fournisseurs';

interface Cache<T> {
  items: T[];
  synchroLe: string | null;
}

export const CHEMINS: Record<Ressource, string> = {
  produits: '/api/site_products',
  categories: '/api/categories',
  clients: '/api/customers',
  fournisseurs: '/api/suppliers',
};

/** Fusionne les changements reçus dans la liste locale. */
export function fusionner<T extends { id: string; deletedAt?: string | null }>(locale: T[], changements: T[]): T[] {
  const parId = new Map(locale.map((i) => [i.id, i]));
  for (const c of changements) {
    if (c.deletedAt) parId.delete(c.id);
    else parId.set(c.id, c);
  }
  return [...parId.values()];
}

export async function chargerReferentiel<T extends { id: string; deletedAt?: string | null }>(resource: Ressource): Promise<Cache<T>> {
  const actuel = queryClient.getQueryData<Cache<T>>(['ref', resource]);
  const debut = new Date(Date.now() - 2000).toISOString();
  if (actuel?.synchroLe) {
    const changements = await apiAll<T>(CHEMINS[resource], { 'updated[after]': actuel.synchroLe });
    return { items: fusionner(actuel.items, changements), synchroLe: debut };
  }
  const tout = await apiAll<T>(CHEMINS[resource]);
  return { items: tout.filter((i) => !i.deletedAt), synchroLe: debut };
}

function useRef<T extends { id: string; deletedAt?: string | null }>(resource: Ressource, enabled = true) {
  const q = useQuery({ queryKey: ['ref', resource], queryFn: () => chargerReferentiel<T>(resource), enabled, staleTime: 5 * 60_000 });
  return { ...q, items: q.data?.items ?? [] };
}

export const useProduits = (enabled = true) => useRef<SiteProduct>('produits', enabled);
export const useCategories = (enabled = true) => useRef<Categorie>('categories', enabled);
export const useClients = (enabled = true) => useRef<Customer>('clients', enabled);
export const useFournisseurs = (enabled = true) => useRef<Supplier>('fournisseurs', enabled);

/** Recharge le référentiel (après une vente : stocks et soldes). */
export async function rafraichirReferentiel(ressources: Ressource[] = ['produits', 'categories', 'clients']): Promise<void> {
  await Promise.all(ressources.map((r) => queryClient.invalidateQueries({ queryKey: ['ref', r] })));
}

export const SYNCHRO_KEY = 'dp.synchroLe';

/**
 * Préchargement du référentiel à la connexion puis toutes les 15 minutes en ligne.
 */
export function useOfflineSync(active: boolean, ressources: Ressource[]): { synchroLe: string | null } {
  const qc = useQueryClient();
  const [synchroLe, setSynchroLe] = useState<string | null>(() => localStorage.getItem(SYNCHRO_KEY));
  useEffect(() => {
    if (!active) return undefined;
    const tour = async () => {
      if (!navigator.onLine) return;
      try {
        await Promise.all(ressources.map((r) => qc.fetchQuery({ queryKey: ['ref', r], queryFn: () => chargerReferentiel(r), staleTime: 0 })));
        const now = new Date().toISOString();
        localStorage.setItem(SYNCHRO_KEY, now);
        setSynchroLe(now);
      } catch {
        // Réseau instable : prochain tour.
      }
    };
    void tour();
    const t = window.setInterval(tour, 15 * 60_000);
    window.addEventListener('online', tour);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('online', tour);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, ressources.join(',')]);

  return { synchroLe };
}
