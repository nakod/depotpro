import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoryChips } from './CategoryChips';

const categories = [
  { key: 'biere', label: 'Bières', count: 2 },
  { key: 'eau', label: 'Eau', count: 1 },
];

describe('CategoryChips', () => {
  it('choisit une catégorie, « Tous » porte data-cat="Tous"', () => {
    const onChange = vi.fn();
    render(<CategoryChips categories={categories} value="__toutes" onChange={onChange} allCount={3} />);
    const tous = screen.getByRole('button', { name: 'Tous' });
    expect(tous.getAttribute('data-cat')).toBe('Tous');
    expect(screen.getByRole('button', { name: 'Bières' }).getAttribute('data-cat')).toBe('Bières');
    fireEvent.click(screen.getByRole('button', { name: 'Bières' }));
    expect(onChange).toHaveBeenCalledWith('biere');
    expect(tous.getAttribute('aria-pressed')).toBe('true');
  });

  it('ouvre la liste complète, affiche les compteurs et se ferme au choix', async () => {
    const onChange = vi.fn();
    const { container } = render(<CategoryChips categories={categories} value="biere" onChange={onChange} allCount={3} />);
    const ligne = container.querySelector('.chips')!;
    Object.defineProperty(ligne, 'scrollWidth', { configurable: true, value: 500 });
    Object.defineProperty(ligne, 'clientWidth', { configurable: true, value: 100 });
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Voir toutes les catégories' }).hasAttribute('hidden')).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Voir toutes les catégories' }));

    const panneau = screen.getByRole('dialog');
    expect(within(panneau).getByText('Tous les produits')).toBeTruthy();
    expect(within(panneau).getByText('3 produits')).toBeTruthy();
    expect(within(panneau).getByText('2 produits')).toBeTruthy();
    expect(within(panneau).getByText('1 produit')).toBeTruthy();

    const choix = within(panneau).getByText('Eau').closest('button')!;
    fireEvent.click(choix);
    expect(onChange).toHaveBeenCalledWith('eau');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
