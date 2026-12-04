import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PasswordInput } from './PasswordInput';

describe('PasswordInput (point 4)', () => {
  it('masque par défaut, bascule avec l’œil et se remasque à l’envoi', () => {
    const onChange = vi.fn();
    const { container } = render(
      <form>
        <PasswordInput id="code" nature="code" value="" onChange={onChange} />
      </form>,
    );
    const input = container.querySelector('input')!;
    expect(input.type).toBe('password');

    const oeil = screen.getByRole('button', { name: 'Afficher le code' });
    expect(oeil.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(oeil);
    expect(input.type).toBe('text');
    const masquer = screen.getByRole('button', { name: 'Masquer le code' });
    expect(masquer.getAttribute('aria-pressed')).toBe('true');

    fireEvent.submit(container.querySelector('form')!);
    expect(input.type).toBe('password');

    fireEvent.change(input, { target: { value: '1234' } });
    expect(onChange).toHaveBeenCalledWith('1234');
  });
});
