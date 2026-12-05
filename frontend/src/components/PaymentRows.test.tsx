import { fireEvent, render, screen } from '@testing-library/react';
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
  it('vente : chaque bandeau de résultat', () => {
    const { container } = render(<Vente />);
    const bandeau = () => container.querySelector('#change')!.textContent;
    expect(bandeau()).toContain('À répartir');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '4000' } });
    expect(bandeau()).toContain('Reste à payer');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '10000' } });
    expect(bandeau()).toContain('Compte juste');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '12000' } });
    expect(bandeau()).toContain('Monnaie à rendre');
    expect(bandeau()).toContain('2 000 FCFA');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '0' } });
    fireEvent.change(container.querySelector('#pay-mtn_momo')!, { target: { value: '12000' } });
    expect(bandeau()).toContain('Trop saisi hors espèces');
  });

  it('achat : chaque bandeau de résultat et trop payé', () => {
    const { container } = render(<Achat />);
    const bandeau = () => container.querySelector('#change')!.textContent;
    expect(bandeau()).toContain('Rien payé : tout reste dû');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '4000' } });
    expect(bandeau()).toContain('Reste dû au fournisseur');
    expect(container.textContent).toContain("6 000 FCFA s'ajoutent");
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '10000' } });
    expect(bandeau()).toContain('Tout est payé');
    fireEvent.change(container.querySelector('#pay-cash')!, { target: { value: '12000' } });
    expect(bandeau()).toContain('Trop saisi');
    expect(etatPaiement({ variante: 'achat', total: 10000, montants: { cash: '12000' } }).valide).toBe(false);
  });

  it('exige les références MoMo en vente', () => {
    const credit = { comptoir: false, doit: 0, plafond: 50000, peutDepasser: false, motif: '' };
    const sansRef = etatPaiement({ variante: 'vente', total: 10000, montants: { mtn_momo: '10000' }, references: {}, credit });
    expect(sansRef.refsManquantes).toHaveLength(1);
    expect(sansRef.valide).toBe(false);
    const refTropCourte = etatPaiement({ variante: 'vente', total: 10000, montants: { mtn_momo: '10000' }, references: { mtn_momo: '123' }, credit });
    expect(refTropCourte.valide).toBe(false);
    const avecRef = etatPaiement({ variante: 'vente', total: 10000, montants: { mtn_momo: '10000' }, references: { mtn_momo: '1234' }, credit });
    expect(avecRef.valide).toBe(true);
  });

  it('désactive « Le reste » quand plus rien ne manque', () => {
    const plein = { variante: 'vente' as const, total: 10000, montants: { cash: '10000' }, onMontant: vi.fn(), credit: { comptoir: true, doit: 0, plafond: 0, peutDepasser: false, motif: '' } };
    const { container, rerender } = render(<PaymentRows {...plein} />);
    expect((container.querySelector('[data-rest]') as HTMLButtonElement).disabled).toBe(true);
    rerender(<PaymentRows {...plein} montants={{ cash: '4000' }} />);
    expect((container.querySelector('[data-rest]') as HTMLButtonElement).disabled).toBe(false);
  });

  it('bloque le crédit au-delà du plafond : caissier bloqué, gérant avec motif de 5 caractères', () => {
    const caissier = etatPaiement({ variante: 'vente', total: 10000, montants: { cash: '8000', credit: '2000' }, credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: false, motif: '' } });
    expect(caissier.creditAccepte).toBe(false);
    expect(caissier.valide).toBe(false);

    const motifCourt = etatPaiement({ variante: 'vente', total: 10000, montants: { cash: '8000', credit: '2000' }, credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: true, motif: 'abcd' } });
    expect(motifCourt.creditAccepte).toBe(false);
    const motifOk = etatPaiement({ variante: 'vente', total: 10000, montants: { cash: '8000', credit: '2000' }, credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: true, motif: 'abcde' } });
    expect(motifOk.creditAccepte).toBe(true);
    expect(motifOk.valide).toBe(true);
  });

  it('affiche le blocage du caissier et le motif du gérant dans le panneau', () => {
    const base = { variante: 'vente' as const, total: 10000, montants: { credit: '2000' }, onMontant: vi.fn(), credit: { comptoir: false, doit: 9000, plafond: 10000, peutDepasser: false, motif: '' } };
    const { unmount } = render(<PaymentRows {...base} />);
    expect(screen.getByText(/Seul le gérant peut accepter cette vente à crédit/)).toBeTruthy();
    unmount();

    render(<PaymentRows {...base} credit={{ ...base.credit, peutDepasser: true }} />);
    expect(screen.getByText(/Plafond dépassé de/)).toBeTruthy();
    expect(screen.getByLabelText('Motif du dépassement')).toBeTruthy();
  });

  it('vente : la ligne crédit est désactivée pour le client comptoir', () => {
    render(
      <PaymentRows
        variante="vente"
        total={5000}
        montants={{}}
        onMontant={vi.fn()}
        credit={{ comptoir: true, doit: 0, plafond: 0, peutDepasser: false, motif: '' }}
      />,
    );
    const credit = document.querySelector('#pay-credit') as HTMLInputElement;
    expect(credit.disabled).toBe(true);
    expect(screen.getByText("Choisissez d'abord un client")).toBeTruthy();
  });
});
