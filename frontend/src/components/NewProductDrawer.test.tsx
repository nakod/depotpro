import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NewProductDrawer } from './NewProductDrawer';

/** Tape une catégorie inconnue, clique « Ajouter une catégorie », valide le panneau. */
function ajouterCategorie(nom: string) {
  const champ = screen.getByRole('combobox', { name: 'Catégorie' });
  fireEvent.change(champ, { target: { value: nom } });
  fireEvent.mouseDown(screen.getByText(`Ajouter une catégorie « ${nom} »`));
  fireEvent.click(screen.getByRole('button', { name: /^Créer$/ }));
}

/** Clique « Créer et ajouter » et attend la fin de l'envoi (le bouton ignore un 2e clic pendant ce temps). */
async function cliquerCreer() {
  const bouton = screen.getByRole('button', { name: /Créer et ajouter/ });
  fireEvent.click(bouton);
  await waitFor(() => expect(bouton.getAttribute('aria-busy')).toBeNull());
}

describe('NewProductDrawer', () => {
  it("valide les champs dans l'ordre en partant d'un nom vide", async () => {
    const onCreer = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<NewProductDrawer open onClose={onClose} categories={[{ id: 'bieres', label: 'Bières' }]} onCreer={onCreer} />);

    await cliquerCreer();
    expect(screen.getByRole('alert').textContent).toContain('Le nom est obligatoire.');

    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Flag' } });
    await cliquerCreer();
    expect(screen.getByRole('alert').textContent).toContain('Le format est obligatoire.');

    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl · casier 12' } });
    await cliquerCreer();
    expect(screen.getByRole('alert').textContent).toContain('Choisissez la catégorie, ou ajoutez-la.');

    ajouterCategorie('Spiritueux');
    await cliquerCreer();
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

  it('catégorie introuvable : le panneau Nouvelle catégorie s’ouvre, Annuler ramène au produit sans rien perdre', () => {
    render(<NewProductDrawer open onClose={() => undefined} categories={[{ id: 'bieres', label: 'Bières' }]} onCreer={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nom *'), { target: { value: 'Flag' } });
    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl' } });
    fireEvent.change(screen.getByLabelText("Prix d'achat"), { target: { value: '5000' } });

    fireEvent.change(screen.getByRole('combobox', { name: 'Catégorie' }), { target: { value: 'Thé' } });
    fireEvent.mouseDown(screen.getByText('Ajouter une catégorie « Thé »'));
    expect(screen.getByText('Nouvelle catégorie')).toBeTruthy();
    expect((screen.getByLabelText('Nom de la catégorie *') as HTMLInputElement).value).toBe('Thé');
    expect(screen.queryByLabelText('Nom *')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getByText('Nouveau produit')).toBeTruthy();
    expect((screen.getByLabelText('Nom *') as HTMLInputElement).value).toBe('Flag');
    expect((screen.getByLabelText('Format *') as HTMLInputElement).value).toBe('65 cl');
    expect((screen.getByLabelText("Prix d'achat") as HTMLInputElement).value).toBe('5 000');
    expect(screen.getByRole('combobox', { name: 'Catégorie' })).toBeTruthy();
  });

  it('une catégorie qui existe déjà est refusée dans le panneau', () => {
    render(<NewProductDrawer open onClose={() => undefined} categories={[{ id: 'bieres', label: 'Bières' }]} onCreer={vi.fn()} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Catégorie' }), { target: { value: 'zz' } });
    fireEvent.mouseDown(screen.getByText('Ajouter une catégorie « zz »'));
    fireEvent.change(screen.getByLabelText('Nom de la catégorie *'), { target: { value: ' bieres ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Créer$/ }));
    expect(screen.getByRole('alert').textContent).toContain('existe déjà');
  });

  it('choisit une catégorie existante dans la liste complète ouverte au clic', async () => {
    const onCreer = vi.fn().mockResolvedValue(undefined);
    render(<NewProductDrawer open onClose={() => undefined} categories={[{ id: 'bieres', label: 'Bières' }, { id: 'eau', label: 'Eau' }]} prefill="Flag" onCreer={onCreer} />);
    fireEvent.change(screen.getByLabelText('Format *'), { target: { value: '65 cl' } });
    fireEvent.click(screen.getByRole('combobox', { name: 'Catégorie' }));
    fireEvent.mouseDown(screen.getByRole('option', { name: /Eau/ }));
    expect(screen.getByText('Changer')).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Prix d'achat"), { target: { value: '5000' } });
    fireEvent.change(screen.getByLabelText('Prix de vente'), { target: { value: '6500' } });
    fireEvent.click(screen.getByRole('button', { name: /Créer et ajouter/ }));
    await waitFor(() => expect(onCreer).toHaveBeenCalled());
    expect(onCreer.mock.calls[0]![0]).toMatchObject({ categoryId: 'eau', newCategory: null });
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
    fireEvent.click(screen.getByRole('combobox', { name: 'Catégorie' }));
    fireEvent.mouseDown(screen.getByRole('option', { name: /Bières/ }));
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
