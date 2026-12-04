import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AmountInput } from './AmountInput';

describe('AmountInput', () => {
  it('affiche les milliers et remonte les chiffres saisis', () => {
    const onChange = vi.fn();
    render(<AmountInput label="Montant" value="7500" onChange={onChange} />);
    const input = screen.getByLabelText('Montant') as HTMLInputElement;
    expect(input.value).toBe('7 500');
    fireEvent.change(input, { target: { value: '12 000' } });
    expect(onChange).toHaveBeenCalledWith('12000');
  });

  it('vide le champ avec le bouton ✕', () => {
    const onChange = vi.fn();
    render(<AmountInput label="Montant" value="500" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Effacer le montant' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
});
