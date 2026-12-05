import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NewProductDrawer } from './NewProductDrawer';

describe('NewProductDrawer', () => {
  it("valide les champs dans l'ordre en partant d'un nom vide", async () => {
    const onCreer = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<NewProductDrawer open onClose={onClose} categories={[{ id: 'bieres', label: 'Bières' }]} onCreer={onCreer} />);

    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Le nom est obligatoire.');

    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Flag' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Le format est obligatoire.');

    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl · casier 12' } });
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '__nouvelle' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Donnez un nom à la nouvelle catégorie.');

    fireEvent.change(screen.getByLabelText('Nom de la nouvelle catégorie'), { target: { value: 'Spiritueux' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Les deux prix sont obligatoires.');

    fireEvent.change(screen.getByLabelText("Prix d'achat"), { target: { value: '5000' } });
    fireEvent.change(screen.getByLabelText('Prix de vente'), { target: { value: '6500' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));

    await waitFor(() => expect(onCreer).toHaveBeenCalled());
    expect(onCreer.mock.calls[0]![0]).toEqual({
      name: 'Flag',
      format: '65 cl · casier 12',
      categoryId: null,
      newCategory: 'Spiritueux',
      purchasePrice: 5000,
      salePrice: 6500,
      deposit: true,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('met le focus sur Format si le nom est pré-rempli', async () => {
    render(<NewProductDrawer open onClose={() => undefined} categories={[]} prefill="Flag" onCreer={vi.fn()} />);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Format *')));
  });

  it('ne vide pas les champs quand le parent s’affiche de nouveau', () => {
    function Parent() {
      const [, setRafraichir] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setRafraichir((n) => n + 1)}>Rafraîchir</button>
          <NewProductDrawer open onClose={() => undefined} categories={[{ id: 'bieres', label: 'Bières' }]} onCreer={vi.fn()} />
        </>
      );
    }
    render(<Parent />);
    const format = screen.getByLabelText('Format *');
    fireEvent.change(format, { target: { value: '65 cl · casier 12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rafraîchir' }));
    expect((screen.getByLabelText('Format *') as HTMLInputElement).value).toBe('65 cl · casier 12');
  });

  it('affiche le doublon 409 renvoyé par le serveur dans le bandeau', async () => {
    const onCreer = vi.fn().mockRejectedValue(new Error('Ce produit est déjà dans le catalogue : Flag 65 cl.'));
    render(<NewProductDrawer open onClose={() => undefined} categories={[{ id: 'bieres', label: 'Bières' }]} prefill="Flag" onCreer={onCreer} />);
    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl' } });
    fireEvent.change(screen.getByLabelText("Prix d'achat"), { target: { value: '5000' } });
    fireEvent.change(screen.getByLabelText('Prix de vente'), { target: { value: '6500' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Ce produit est déjà dans le catalogue'));
  });

  it('refuse la création hors ligne', () => {
    render(<NewProductDrawer open onClose={() => undefined} categories={[]} enLigne={false} onCreer={vi.fn()} />);
    expect(screen.getByText('Connectez-vous pour ajouter un produit.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Créer et ajouter/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
