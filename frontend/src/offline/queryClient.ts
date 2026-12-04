import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { createStore, del, get, set } from 'idb-keyval';
import { session } from '@/api/session';
import { ApiError } from '@/api/errors';

/** Durée de conservation des données sur l'appareil (consultation hors ligne). */
export const OFFLINE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const CACHE_KEY = 'depotpro-query-cache';
const cacheStore = typeof indexedDB !== 'undefined' ? createStore('depotpro-cache', 'requetes') : undefined;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Pas de nouvelle tentative sur une erreur 4xx (modèle auto-moto).
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
      // Jamais retirées de la mémoire en cours de session (modèle qoutur).
      gcTime: Infinity,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'always',
    },
  },
});

const basePersister = createAsyncStoragePersister({
  storage: cacheStore
    ? { getItem: (k) => get(k, cacheStore), setItem: (k, v) => set(k, v, cacheStore), removeItem: (k) => del(k, cacheStore) }
    : undefined,
  key: CACHE_KEY,
  throttleTime: 1000,
});

/**
 * Identité du cache (modèle qoutur cacheIdentity) : compte, compagnie et site actifs.
 * Un cache enregistré sous une autre identité est ignoré au lancement. En
 * impersonation, le préfixe imp: empêche toute relecture ultérieure.
 */
export function cacheIdentity(): string {
  const claims = session.claims();
  // « en| » : format anglais de l'API ; un cache plus ancien est ignoré.
  return `${session.isImpersonating() ? 'imp:' : ''}en|${claims?.username ?? ''}|${claims?.company ?? ''}|${claims?.site ?? ''}`;
}

export const queryPersister: typeof basePersister = {
  ...basePersister,
  // IndexedDB indisponible ou bloqué (navigation privée) : on n'attend pas plus de
  // 3 secondes, l'application démarre sans cache plutôt que de rester bloquée.
  restoreClient: () =>
    Promise.race([
      Promise.resolve()
        .then(() => basePersister.restoreClient())
        .catch(() => undefined),
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 3000)),
    ]),
  persistClient: async (client) => {
    // Aucune persistance pendant une impersonation (README § Impersonation).
    if (session.isImpersonating()) return;
    return basePersister.persistClient({ ...client, buster: cacheIdentity() });
  },
};

/** Vide le cache en mémoire ET sur l'appareil (déconnexion, changement de compte). */
export function clearLocalCache(): void {
  queryClient.clear();
  if (cacheStore) void del(CACHE_KEY, cacheStore);
}
