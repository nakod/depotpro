import { useQuery } from '@tanstack/react-query';
import { PAYS_REFERENCE, type Country } from '@/lib/telephone';
import { api } from './http';

const CACHE = 'dp.countries';

function enCache(): Country[] | undefined {
  try {
    const brut = localStorage.getItem(CACHE);
    return brut ? (JSON.parse(brut) as Country[]) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Pays actifs et leurs indicatifs (GET /api/pays, public). Gardés sur
 * l'appareil pour l'écran de connexion hors ligne ; à défaut, la copie
 * intégrée PAYS_REFERENCE.
 */
export function usePays(tous = false): Country[] {
  const q = useQuery({
    queryKey: ['country', tous],
    queryFn: async () => {
      const r = await api<{ member: Country[] } | Country[]>('/api/countries', { query: tous ? {} : { active: true } });
      const liste = Array.isArray(r) ? r : r.member;
      if (!tous) {
        try {
          localStorage.setItem(CACHE, JSON.stringify(liste));
        } catch {
          // stockage indisponible : la copie intégrée prend le relais
        }
      }
      return liste;
    },
    staleTime: 60 * 60_000,
    retry: 1,
  });
  return q.data ?? (tous ? [] : (enCache() ?? PAYS_REFERENCE));
}
