import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoryChips } from './CategoryChips';

const categories = [
  { key: 'biere', label: 'Bières', count: 2 },
  { key: 'eau', label: 'Eau', count: 1 },
];

describe('CategoryChips', () => {
  it('choisit une catégorie et garde « Tous » à part', () => {
    const onChange = vi.fn();
    render(<CategoryChips categories={categories} value="__toutes" onChange={onChange} allCount={3} />);
    const biere = screen.getByRole('button', { name: 'Bières' });
    fireEvent.click(biere);
    expect(onChange).toHaveBeenCalledWith('biere');
    expect(screen.getByRole('button', { name: 'Tous' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('ouvre la liste complète quand la ligne déborde', async () => {
    const { container } = render(<CategoryChips categories={categories} value="biere" onChange={() => undefined} allCount={3} />);
    const ligne = container.querySelector('.chips')!;
    Object.defineProperty(ligne, 'scrollWidth', { configurable: true, value: 500 });
    Object.defineProperty(ligne, 'clientWidth', { configurable: true, value: 100 });
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Voir toutes les catégories' }).hasAttribute('hidden')).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Voir toutes les catégories' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Tous les produits')).toBeTruthy();
    expect(screen.getByText('2 produits')).toBeTruthy();
  });
});
