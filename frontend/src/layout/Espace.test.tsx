import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({
    roles: ['ROLE_SELLER'],
    me: { activeSite: { id: 'site-1', name: 'Dépôt Akpakpa' }, sites: [] },
  }),
}));

vi.mock('./AppLayout', () => ({
  AppLayout: ({ children }: { children?: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import { Espace } from './Espace';

describe('Espace', () => {
  it("un caissier sur /gerant voit l'accès refusé et le lien vers Ventes", () => {
    render(
      <MemoryRouter>
        <Espace role="ROLE_MANAGER" profil="manager" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Vous n'avez pas accès à cette page")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Aller à « Ventes »' }).getAttribute('href')).toBe('/vente');
  });
});
