import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HBars } from './HBars';

describe('HBars', () => {
  it('affiche les libellés, les montants et la part de chaque ligne', () => {
    const { container } = render(<HBars ariaLabel="Modes de paiement" items={[{ label: 'Espèces', value: 7500 }, { label: 'MTN MoMo', value: 2500 }]} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Modes de paiement');
    const barres = container.querySelectorAll('.hb');
    expect(barres).toHaveLength(2);
    expect(barres[0]!.textContent).toContain('Espèces');
    expect(barres[0]!.textContent).toContain('75 %');
    expect(barres[1]!.querySelector('.hb-t i')).toBeTruthy();
  });
});
