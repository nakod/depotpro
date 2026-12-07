import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PaniersAttenteDrawer } from './PaniersAttenteDrawer';

const panier = (id: string, label: string) => ({ id, label, clientId: '', panier: { a: 2 }, returned: 0, crateMode: 'pay_deposit' as const, n: 2, total: 14400, at: '2026-12-07T10:41:00.000Z', by: 'Arnaud K.' });

describe('PaniersAttenteDrawer', () => {
  it('liste les paniers et permet de reprendre', () => {
    const onReprendre = vi.fn();
    render(<PaniersAttenteDrawer open onClose={() => undefined} liste={[panier('a', 'Client 1'), panier('b', 'Maquis X')]} onReprendre={onReprendre} onSupprimer={vi.fn()} />);
    expect(screen.getByText('Client 1')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Reprendre/ })[1]!);
    expect(onReprendre).toHaveBeenCalledWith('b');
  });

  it('la suppression demande une confirmation (deux clics)', () => {
    const onSupprimer = vi.fn();
    render(<PaniersAttenteDrawer open onClose={() => undefined} liste={[panier('a', 'Client 1')]} onReprendre={vi.fn()} onSupprimer={onSupprimer} />);
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le panier Client 1' }));
    expect(onSupprimer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le panier Client 1' }));
    expect(onSupprimer).toHaveBeenCalledWith('a');
  });

  it('état vide', () => {
    render(<PaniersAttenteDrawer open onClose={() => undefined} liste={[]} onReprendre={vi.fn()} onSupprimer={vi.fn()} />);
    expect(screen.getByText('Aucun panier en attente.')).toBeTruthy();
  });
});
