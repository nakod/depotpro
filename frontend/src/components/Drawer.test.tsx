import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Drawer } from './Drawer';

describe('Drawer', () => {
  it('s’ouvre, expose un dialogue et se ferme par Échap', () => {
    const onClose = vi.fn();
    render(
      <Drawer titre="Détail" open onClose={onClose} footer={<button type="button">Valider</button>}>
        <p>Contenu</p>
      </Drawer>,
    );
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('heading', { name: 'Détail' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('ne rend rien quand il est fermé', () => {
    const { container } = render(
      <Drawer titre="Détail" open={false} onClose={() => undefined}>
        <p>Contenu</p>
      </Drawer>,
    );
    expect(container.querySelector('.drawer')).toBeNull();
  });
});
