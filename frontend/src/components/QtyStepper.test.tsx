import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QtyStepper } from './QtyStepper';

describe('QtyStepper', () => {
  it('ajoute, retire et accepte la saisie directe (0 compris)', () => {
    const onChange = vi.fn();
    render(<QtyStepper value={2} onChange={onChange} label="Castel" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un Castel' }));
    expect(onChange).toHaveBeenCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Retirer un Castel' }));
    expect(onChange).toHaveBeenCalledWith(1);
    fireEvent.change(screen.getByLabelText('Quantité Castel'), { target: { value: '0' } });
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
