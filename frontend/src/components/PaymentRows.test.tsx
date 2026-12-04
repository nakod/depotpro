import { fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { etatPaiement, PaymentRows } from './PaymentRows';

function Vente() {
  const [montants, setMontants] = useState<Record<string, string>>({});
  const [references, setReferences] = useState<Record<string, string>>({});
  return (
    <PaymentRows
      variante="vente"
      total={10000}
      montants={montants}
      onMontant={(mode, montant) => setMontants((m) => ({ ...m, [mode]: String(montant) }))}
      references={references}
      onReference={(mode, ref) => setReferences((r) => ({ ...r, [mode]: ref }))}
      credit={{ comptoir: false, doit: 0, plafond: 50000, peutDepasser: false, motif: '' }}
    />
  );
}

function Achat() {
  const [montants, setMontants] = useState<Record<string, string>>({});
  return (
    <PaymentRows
      variante="achat"
      total={10000}
      fournisseur="Brasserie du Littoral"
      detteFournisseur={5000}
      montants={montants}
      onMontant={(mode, montant) => setMontants((m) => ({ ...m, [mode]: String(montant) }))}
    />
  );
}

describe('PaymentRows', () => {
  it('vente : à répartir, compte juste, monnaie à rendre', () => {
    const { container } = render(<Vente />);
    expect(container.querySelector('#change')!.textContent).toContain('À répartir');
    const especes = container.querySelector('#pay-cash') as HTMLInputElement;
    fireEvent.change(especes, { target: { value: '10000' } });
    expect(container.querySelector('#change')!.textContent).toContain('Compte juste');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '12000' } });
    expect(container.querySelector('#change')!.textContent).toContain('Monnaie à rendre');
    expect(container.querySelector('#change')!.textContent).toContain('2 000 FCFA');
  });

  it('achat : reste dû, trop saisi et bandeau de dette', () => {
    const { container } = render(<Achat />);
    expect(container.querySelector('#change')!.textContent).toContain('Rien payé : tout reste dû');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '4000' } });
    expect(container.querySelector('#change')!.textContent).toContain('Reste dû au fournisseur');
    expect(container.textContent).toContain('6 000 FCFA s’ajoutent');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '12000' } });
    expect(container.querySelector('#change')!.textContent).toContain('Trop saisi');
  });

  it('exige les références MoMo et respecte le plafond de crédit', () => {
    const sansRef = etatPaiement({ variante: 'vente', total: 10000, montants: { mtn_momo: '10000' }, references: {}, credit: { comptoir: false, doit: 0, plafond: 50000, peutDepasser: false, motif: '' } });
    expect(sansRef.refsManquantes).toHaveLength(1);
    expect(sansRef.valide).toBe(false);
    const avecRef = etatPaiement({ variante: 'vente', total: 10000, montants: { mtn_momo: '10000' }, references: { mtn_momo: '1234' }, credit: { comptoir: false, doit: 0, plafond: 50000, peutDepasser: false, motif: '' } });
    expect(avecRef.valide).toBe(true);

    const depasse = etatPaiement({ variante: 'vente', total: 10000, montants: { credit: '2000' }, credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: true, motif: '' } });
    expect(depasse.creditAccepte).toBe(false);
    const motif = etatPaiement({ variante: 'vente', total: 10000, montants: { credit: '2000' }, credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: true, motif: 'accord patron' } });
    expect(motif.creditAccepte).toBe(true);
  });

  it('vente : la ligne crédit est désactivée pour le client comptoir', () => {
    const onChange = vi.fn();
    render(
      <PaymentRows
        variante="vente"
        total={5000}
        montants={{}}
        onMontant={onChange}
        credit={{ comptoir: true, doit: 0, plafond: 0, peutDepasser: false, motif: '' }}
      />,
    );
    const credit = document.querySelector('#pay-credit') as HTMLInputElement;
    expect(credit.disabled).toBe(true);
  });
});
