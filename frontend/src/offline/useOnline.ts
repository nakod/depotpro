import { useSyncExternalStore } from 'react';

function subscribe(cb: () => void): () => void {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

/** État du réseau (modèle qoutur useOnline). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/** Exécute une action réservée au réseau, sinon lève une erreur lisible (modèle qoutur requireOnline). */
export function requireOnline<T>(action: () => T): T {
  if (!navigator.onLine) {
    throw new Error('Action possible uniquement avec du réseau.');
  }
  return action();
}
