import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChart } from './BarChart';

describe('BarChart', () => {
  it('rend une barre par point, la plus récente foncée, avec toutes les valeurs', () => {
    const { container } = render(<BarChart ariaLabel="Ventes des 7 derniers jours" donnees={[{ label: 'Lun.', value: 1000 }, { label: 'Mar.', value: 2500 }, { label: 'Mer.', value: 1500 }]} />);
    const barres = container.querySelectorAll('.bar');
    expect(barres).toHaveLength(3);
    expect(barres[2]!.className).toContain('last');
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Mar. 2 500');
    expect(container.querySelectorAll('.bar .bl')[1]!.textContent).toBe('Mar.');
  });
});
