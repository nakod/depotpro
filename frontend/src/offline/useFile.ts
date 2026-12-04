import { useEffect, useState } from 'react';
import { ecouter, flushQueue, type OperationLocale } from './queue';
import { useOnline } from './useOnline';

/**
 * File d'envoi vue par les écrans : opérations en attente / rejetées,
 * envoi au retour du réseau, à l'ouverture et toutes les minutes.
 */
export function useFile(active: boolean): { ops: OperationLocale[]; envoyer: () => Promise<void>; dernierEnvoi: string | null } {
  const [ops, setOps] = useState<OperationLocale[]>([]);
  const [dernierEnvoi, setDernierEnvoi] = useState<string | null>(null);
  const online = useOnline();

  useEffect(() => ecouter(setOps), []);

  const envoyer = async () => {
    try {
      await flushQueue();
      setDernierEnvoi(new Date().toISOString());
    } catch {
      // Nouvelle tentative au prochain tour.
    }
  };

  useEffect(() => {
    if (!active || !online) return undefined;
    void envoyer();
    const t = window.setInterval(() => void envoyer(), 60_000);
    return () => window.clearInterval(t);
  }, [active, online]);

  return { ops, envoyer, dernierEnvoi };
}
