import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { ecrire, lire } = vi.hoisted(() => ({
  ecrire: vi.fn(async (_cle: string, _valeur: unknown) => undefined),
  lire: vi.fn(async () => ({
    panier: { 'sp-1': 1 },
    clientId: '',
    returned: 0,
    crateMode: 'pay_deposit',
    pay: {},
    refs: {},
  })),
}));

vi.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ me: { phone: '+22997000002', fullName: 'Test Gérant', activeSite: { name: 'Dépôt', crateDeposit: 3600 } } }),
}));
vi.mock('@/components/Toast', () => ({ useToast: () => vi.fn() }));
vi.mock('@/offline/db', () => ({
  cleBrouillon: () => 'cle-test',
  lire,
  ecrire,
  effacer: vi.fn(async () => undefined),
}));
vi.mock('@/offline/queue', () => ({ enqueue: vi.fn(async () => undefined) }));
vi.mock('@/offline/referentiel', () => ({ rafraichirReferentiel: vi.fn(async () => undefined) }));
vi.mock('@/offline/useOnline', () => ({ useOnline: () => true }));
vi.mock('@/api/http', () => ({
  api: vi.fn(async (path: string) => {
    if (path === '/api/site_products') return { member: [{ id: 'sp-1', '@id': '/api/site_products/sp-1', name: 'Castel', salePrice: 7200, purchasePrice: 6450, fullCrates: 10, alertThreshold: 2 }] };
    if (path === '/api/categories') return { member: [] };
    if (path === '/api/customers') return { member: [] };
    if (path === '/api/cash_sessions/current') return { openingFloat: 0, status: 'open' };
    return {};
  }),
  upload: vi.fn(),
  ouvrirPdf: vi.fn(),
}));

import { NouvelleVente } from './NouvelleVente';

describe('NouvelleVente — brouillon', () => {
  beforeEach(() => {
    ecrire.mockClear();
    lire.mockClear();
  });

  it('reprend le brouillon puis l’écrit encore après un changement', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { findByLabelText } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <NouvelleVente liste="/vente" profil="manager" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(lire).toHaveBeenCalled());
    const tuile = await findByLabelText(/Ajouter Castel/);
    fireEvent.click(tuile);
    await waitFor(() => expect(ecrire).toHaveBeenCalled());
    const dernier = ecrire.mock.calls.at(-1)![1] as { panier: Record<string, number> };
    expect(dernier.panier['sp-1']).toBe(2);
  });
});
