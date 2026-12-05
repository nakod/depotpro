import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Drawer } from './Drawer';

function Contenu() {
  return (
    <>
      <input aria-label="Champ du corps" />
      <button type="button">Action</button>
    </>
  );
}

describe('Drawer', () => {
  it('met le focus sur le premier champ du corps, pas sur la croix', async () => {
    render(
      <Drawer titre="Détail" open onClose={() => undefined}>
        <Contenu />
      </Drawer>,
    );
    const champ = screen.getByLabelText('Champ du corps');
    await waitFor(() => expect(document.activeElement).toBe(champ));
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Fermer' }));
  });

  it('un nouvel affichage du parent ne déplace pas le focus', async () => {
    const { rerender } = render(
      <Drawer titre="Détail" open onClose={() => undefined}>
        <Contenu />
      </Drawer>,
    );
    const champ = screen.getByLabelText('Champ du corps');
    await waitFor(() => expect(document.activeElement).toBe(champ));
    rerender(
      <Drawer titre="Détail" open onClose={() => undefined}>
        <Contenu />
      </Drawer>,
    );
    expect(document.activeElement).toBe(champ);
  });

  it('se ferme par Échap', async () => {
    const onClose = vi.fn();
    render(
      <Drawer titre="Détail" open onClose={onClose}>
        <Contenu />
      </Drawer>,
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Champ du corps')));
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
