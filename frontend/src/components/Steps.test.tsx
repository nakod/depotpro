import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Steps } from './Steps';

describe('Steps', () => {
  it('marque l’étape courante et les précédentes', () => {
    const { container } = render(<Steps etapes={['Produits', 'Paiement', 'Terminé']} etape={2} />);
    const items = container.querySelectorAll('.steps li');
    expect(items).toHaveLength(3);
    expect(items[0]!.className).toBe('ok');
    expect(items[0]!.textContent).toContain('✓');
    expect(items[1]!.className).toBe('on');
    expect(items[1]!.getAttribute('aria-current')).toBe('step');
    expect(screen.getByText('Paiement')).toBeTruthy();
  });
});
