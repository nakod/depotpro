import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NewProductDrawer } from './NewProductDrawer';

describe('NewProductDrawer', () => {
  it('valide les champs dans l’ordre et crée le produit', async () => {
    const onCreer = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<NewProductDrawer open onClose={onClose} categories={[{ id: 'bieres', label: 'Bières' }]} prefill="Flag" onCreer={onCreer} />);

    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Le format est obligatoire.');

    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl · casier 12' } });
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: '__nouvelle' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Donnez un nom à la nouvelle catégorie.');

    fireEvent.change(screen.getByLabelText('Nom de la nouvelle catégorie'), { target: { value: 'Spiritueux' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    expect(screen.getByRole('alert').textContent).toContain('Les deux prix sont obligatoires.');

    fireEvent.change(screen.getByLabelText('Prix d’achat'), { target: { value: '5000' } });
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

  it('refuse la création hors ligne', () => {
    render(<NewProductDrawer open onClose={() => undefined} categories={[]} enLigne={false} onCreer={vi.fn()} />);
    expect(screen.getByText('Connectez-vous pour ajouter un produit.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /Créer et ajouter/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
