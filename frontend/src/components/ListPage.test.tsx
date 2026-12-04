import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListPage } from './ListPage';

interface Ligne {
  numero: string;
  client: string;
}

const colonnes = [
  { titre: 'Ticket', rendu: (l: Ligne) => l.numero },
  { titre: 'Client', rendu: (l: Ligne) => l.client },
];

describe('ListPage', () => {
  it('active une ligne au clic et à la touche Entrée', () => {
    const onLigne = vi.fn();
    const { container } = render(<ListPage<Ligne> titre="Ventes" colonnes={colonnes} lignes={[{ numero: 'C1-1', client: 'Maquis' }, { numero: 'C1-2', client: 'Bar' }]} onLigne={onLigne} />);
    expect(screen.getByRole('heading', { name: 'Ventes' })).toBeTruthy();
    const lignes = container.querySelectorAll('tbody tr');
    fireEvent.click(lignes[0]!);
    expect(onLigne).toHaveBeenCalledWith({ numero: 'C1-1', client: 'Maquis' });
    fireEvent.keyDown(lignes[1]!, { key: 'Enter' });
    expect(onLigne).toHaveBeenCalledWith({ numero: 'C1-2', client: 'Bar' });
  });

  it('affiche l’état vide', () => {
    render(<ListPage<Ligne> titre="Ventes" colonnes={colonnes} lignes={[]} vide="Aucune vente." />);
    expect(screen.getByText('Aucune vente.')).toBeTruthy();
  });
});
