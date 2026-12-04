import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StatCards } from './StatCards';

describe('StatCards', () => {
  it('affiche compteurs et valeurs, et filtre au clic', () => {
    const onChange = vi.fn();
    render(
      <StatCards
        actif="toutes"
        onChange={onChange}
        items={[
          { key: 'toutes', label: 'Toutes', count: 4, value: '100 FCFA' },
          { key: 'credit', label: 'À crédit', count: 1, value: '50 FCFA' },
        ]}
      />,
    );
    const boutons = screen.getAllByRole('button');
    expect(boutons[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('100 FCFA')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /À crédit/ }));
    expect(onChange).toHaveBeenCalledWith('credit');
  });
});
