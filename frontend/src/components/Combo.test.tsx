import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Combo } from './Combo';

interface Client {
  id: string;
  nom: string;
  tel: string;
}

const clients: Client[] = [
  { id: '1', nom: 'Maquis Le Bon Coin', tel: '+229 01 97 00 00 01' },
  { id: '2', nom: 'Bar La Détente', tel: '+229 01 96 00 00 02' },
];

describe('Combo', () => {
  it('cherche dès 3 caractères et choisit une option', () => {
    const onPick = vi.fn();
    render(
      <Combo<Client>
        label="Client"
        placeholder="Nom ou téléphone"
        items={clients}
        getLabel={(c) => c.nom}
        getSub={(c) => c.tel}
        getPhone={(c) => c.tel}
        onPick={onPick}
      />,
    );
    const champ = screen.getByRole('combobox');
    fireEvent.change(champ, { target: { value: 'maq' } });
    const option = screen.getByRole('option');
    expect(option.textContent).toContain('Maquis Le Bon Coin');
    fireEvent.mouseDown(option);
    expect(onPick).toHaveBeenCalledWith(clients[0]);
  });

  it('propose de créer quand rien ne correspond', () => {
    const onCreate = vi.fn();
    render(
      <Combo<Client>
        label="Client"
        placeholder="Nom ou téléphone"
        items={clients}
        getLabel={(c) => c.nom}
        onPick={() => undefined}
        onCreate={onCreate}
        createLabel={(texte) => `Ajouter le client « ${texte} »`}
      />,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zaza' } });
    const ajouter = screen.getByText('Ajouter le client « zaza »');
    fireEvent.mouseDown(ajouter);
    expect(onCreate).toHaveBeenCalledWith('zaza');
  });

  it('le bouton (+) crée avec le texte tapé', () => {
    const onCreate = vi.fn();
    render(
      <Combo<Client>
        label="Client"
        placeholder="Nom ou téléphone"
        items={clients}
        getLabel={(c) => c.nom}
        onPick={() => undefined}
        onCreate={onCreate}
      />,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Nouveau client' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(onCreate).toHaveBeenCalledWith('Nouveau client');
  });

  it("sans création, affiche l'aide prévue et aucun bouton (+)", () => {
    render(
      <Combo<Client> label="Fournisseur" placeholder="Nom" items={clients} getLabel={(c) => c.nom} onPick={() => undefined} noNew="Demandez au gérant." />,
    );
    expect(screen.queryByRole('button', { name: 'Ajouter' })).toBeNull();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(screen.getByText(/Demandez au gérant/)).toBeTruthy();
  });
});
