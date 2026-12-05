import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@/api/http', () => ({ apiAll: vi.fn() }));

import { apiAll } from '@/api/http';
import { queryClient } from './queryClient';
import { chargerReferentiel, CHEMINS } from './referentiel';

const apiAllMock = vi.mocked(apiAll);

describe('référentiel hors ligne', () => {
  beforeEach(() => {
    queryClient.clear();
    apiAllMock.mockReset();
  });

  it('lit le catalogue du site et les catégories aux bons chemins', async () => {
    expect(CHEMINS.produits).toBe('/api/site_products');
    expect(CHEMINS.categories).toBe('/api/categories');
    apiAllMock.mockResolvedValue([]);
    await chargerReferentiel('produits');
    expect(apiAllMock).toHaveBeenCalledWith('/api/site_products');
    await chargerReferentiel('categories');
    expect(apiAllMock).toHaveBeenCalledWith('/api/categories');
  });

  it('utilise updated[after] pour la synchro différentielle', async () => {
    queryClient.setQueryData(['ref', 'produits'], {
      items: [{ id: 'sp1', name: 'Castel' }],
      synchroLe: '2026-12-01T10:00:00.000Z',
    });
    apiAllMock.mockResolvedValue([{ id: 'sp2', name: 'Flag' }]);
    const cache = await chargerReferentiel<{ id: string; name: string }>('produits');
    expect(apiAllMock).toHaveBeenCalledWith('/api/site_products', { 'updated[after]': '2026-12-01T10:00:00.000Z' });
    expect(cache.items.map((i) => i.id).sort()).toEqual(['sp1', 'sp2']);
  });
});
