import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AmountInput } from './AmountInput';

function Champ() {
  const [valeur, setValeur] = useState('12000');
  return <AmountInput label="Montant" value={valeur} onChange={setValeur} />;
}

describe('AmountInput', () => {
  it('affiche les milliers et remonte les chiffres saisis', () => {
    const onChange = vi.fn();
    render(<AmountInput label="Montant" value="7500" onChange={onChange} />);
    const input = screen.getByLabelText('Montant') as HTMLInputElement;
    expect(input.value).toBe('7 500');
    fireEvent.change(input, { target: { value: '12 000' } });
    expect(onChange).toHaveBeenCalledWith('12000');
  });

  it('conserve la position du curseur en ajoutant des chiffres au milieu', async () => {
    render(<Champ />);
    const input = screen.getByLabelText('Montant') as HTMLInputElement;
    expect(input.value).toBe('12 000');

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, '132 000');
      input.setSelectionRange(2, 2);
    });
    fireEvent.input(input);

    await waitFor(() => expect(input.value).toBe('132 000'));
    expect(input.selectionStart).toBe(2);
  });

  it('vide le champ avec le bouton ✕', () => {
    const onChange = vi.fn();
    render(<AmountInput label="Montant" value="500" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Effacer le montant' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
});
