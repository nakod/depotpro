import { fcfa } from '@/lib/format';
import { AmountInput } from './AmountInput';
import { Icon } from '@/theme/icons';

export type VariantePaiement = 'vente' | 'achat';

export interface ModePaiementUi {
  key: string;
  label: string;
  lettre: string;
  fond: string;
  couleur: string;
  sousTitre?: string;
}

export const MODES_VENTE: ModePaiementUi[] = [
  { key: 'cash', label: 'Espèces', lettre: 'F', fond: '#E3F3EC', couleur: '#0F7B5F', sousTitre: 'Montant reçu' },
  { key: 'mtn_momo', label: 'MTN MoMo', lettre: 'M', fond: '#FEF6D8', couleur: '#8A6100' },
  { key: 'moov_money', label: 'Moov Money', lettre: 'M', fond: '#E7F0FA', couleur: '#1D5FA8' },
  { key: 'credit', label: 'À crédit', lettre: 'C', fond: '#FBF0DF', couleur: '#9A5800' },
];

export const MODES_ACHAT: ModePaiementUi[] = [
  { key: 'cash', label: 'Espèces', lettre: 'F', fond: '#E3F3EC', couleur: '#0F7B5F', sousTitre: 'Montant payé' },
  { key: 'mtn_momo', label: 'MTN MoMo', lettre: 'M', fond: '#FEF6D8', couleur: '#8A6100' },
  { key: 'moov_money', label: 'Moov Money', lettre: 'M', fond: '#E7F0FA', couleur: '#1D5FA8' },
  { key: 'bank_transfer', label: 'Virement', lettre: 'V', fond: '#E7F0FA', couleur: '#1D5FA8' },
];

export interface CreditVente {
  comptoir: boolean;
  doit: number;
  plafond: number;
  peutDepasser: boolean;
  motif: string;
  onMotif?: (motif: string) => void;
  /** Paramètres du site : plafond non bloquant (le gérant est seulement alerté). */
  nonBloquant?: boolean;
}

const nombre = (v: string | undefined): number => parseInt(String(v ?? '').replace(/\D/g, ''), 10) || 0;

/** État du paiement, calculé identiquement pour l'affichage et la validation. */
export function etatPaiement({
  variante,
  total,
  montants,
  references = {},
  credit,
}: {
  variante: VariantePaiement;
  total: number;
  montants: Record<string, string>;
  references?: Record<string, string>;
  credit?: CreditVente;
}) {
  const modes = variante === 'vente' ? MODES_VENTE : MODES_ACHAT;
  const paye = modes.reduce((somme, m) => somme + nombre(montants[m.key]), 0);
  const especes = nombre(montants.cash);
  const horsEspeces = paye - especes;
  const reste = Math.max(0, total - paye);
  const creditMontant = variante === 'vente' ? nombre(montants.credit) : 0;
  const refsManquantes = variante === 'vente'
    ? modes.filter((m) => (m.key === 'mtn_momo' || m.key === 'moov_money') && nombre(montants[m.key]) > 0 && String(references[m.key] ?? '').trim().length < 4)
    : [];
  let creditAccepte = true;
  if (variante === 'vente' && creditMontant > 0) {
    if (!credit || credit.comptoir) creditAccepte = false;
    else if (credit.doit + creditMontant > credit.plafond) {
      creditAccepte = !!credit.nonBloquant || (credit.peutDepasser && credit.motif.trim().length >= 5);
    }
  }
  const trop = variante === 'vente' ? horsEspeces > total : paye > total;
  const monnaie = variante === 'vente' ? Math.max(0, paye - total) : 0;
  let libelle: string;
  let valeur: number;
  if (variante === 'vente') {
    if (trop) { libelle = 'Trop saisi hors espèces'; valeur = horsEspeces - total; }
    else if (reste > 0) { libelle = paye ? 'Reste à payer' : 'À répartir'; valeur = reste; }
    else if (monnaie > 0) { libelle = 'Monnaie à rendre'; valeur = monnaie; }
    else { libelle = 'Compte juste'; valeur = 0; }
  } else if (paye === 0) {
    libelle = 'Rien payé : tout reste dû';
    valeur = total;
  } else if (trop) {
    libelle = 'Trop saisi';
    valeur = paye - total;
  } else if (reste > 0) {
    libelle = 'Reste dû au fournisseur';
    valeur = reste;
  } else {
    libelle = 'Tout est payé';
    valeur = 0;
  }
  const valide = variante === 'vente'
    ? reste === 0 && !trop && refsManquantes.length === 0 && creditAccepte
    : !trop;
  return { modes, paye, especes, horsEspeces, reste, monnaie, trop, creditMontant, refsManquantes, creditAccepte, libelle, valeur, negatif: trop || reste > 0, valide };
}

/**
 * Paiement sur une seule page (vente et achat) : une ligne par mode, toujours
 * affichée. Vente : tout doit être réparti, seules les espèces peuvent
 * dépasser (monnaie). Achat : ce qui n'est pas payé reste dû au fournisseur.
 */
export function PaymentRows({
  variante,
  total,
  montants,
  onMontant,
  references = {},
  onReference,
  fournisseur,
  detteFournisseur = 0,
  credit,
  acceptes,
}: {
  variante: VariantePaiement;
  total: number;
  montants: Record<string, string>;
  onMontant: (mode: string, montant: number) => void;
  references?: Record<string, string>;
  onReference?: (mode: string, reference: string) => void;
  fournisseur?: string;
  detteFournisseur?: number;
  credit?: CreditVente;
  /** Modes acceptés par le site (Paramètres) ; tous si absent. Les espèces restent toujours. */
  acceptes?: string[];
}) {
  const etat = etatPaiement({ variante, total, montants, references, credit });
  const vente = variante === 'vente';
  const base = Math.max(0, total - etat.horsEspeces);
  const pas = base < 20000 ? 1000 : 5000;
  const rapides = base > 0
    ? Array.from(
        new Set(
          [base, Math.ceil(base / pas) * pas, Math.ceil(base / 10000) * 10000, Math.ceil(base / 10000) * 10000 + 10000, Math.ceil(base / 50000) * 50000].filter(
            (n) => n > 0,
          ),
        ),
      ).slice(0, 4)
    : [];

  return (
    <>
      <div className="pay-amount">
        <span>{vente ? 'À payer' : `À régler à ${fournisseur ?? 'au fournisseur'}`}</span>
        <b>{fcfa(total)}</b>
      </div>
      <section className="box">
        <div className="box-t">
          <b>{vente ? 'Comment le client paie-t-il ?' : 'Comment payez-vous le fournisseur ?'}</b>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            {vente ? 'Remplissez une ligne, ou plusieurs si le client partage' : 'Remplissez une ligne, ou plusieurs. Le reste sera dû au fournisseur.'}
          </span>
        </div>
        <div className="pay-rows">
          {etat.modes.filter((m) => !acceptes || m.key === 'cash' || acceptes.includes(m.key)).map((mode) => {
            const montant = nombre(montants[mode.key]);
            const desactive = vente && mode.key === 'credit' && (!credit || credit.comptoir);
            return (
              <div key={mode.key} className={`pay-row${montant ? ' on' : ''}${desactive ? ' off' : ''}`}>
                <label className="nm" htmlFor={`pay-${mode.key}`}>
                  <i style={{ background: mode.fond, color: mode.couleur }}>{mode.lettre}</i>
                  <span>
                    {mode.label}
                    {desactive ? <small>Choisissez d'abord un client</small> : mode.sousTitre ? <small>{mode.sousTitre}</small> : null}
                  </span>
                </label>
                <AmountInput
                  id={`pay-${mode.key}`}
                  label={mode.label}
                  value={montants[mode.key] ?? ''}
                  disabled={desactive}
                  onChange={(v) => onMontant(mode.key, parseInt(v || '0', 10) || 0)}
                />
                <button
                  type="button"
                  className="btn sm"
                  data-rest=""
                  disabled={desactive || etat.reste === 0}
                  title="Mettre dans cette ligne ce qui reste à payer"
                  onClick={() => onMontant(mode.key, montant + etat.reste)}
                >
                  Le reste
                </button>
                {vente && mode.key === 'cash' && !desactive && rapides.length ? (
                  <div className="more quick">
                    {rapides.map((n, i) => (
                      <button key={n} type="button" onClick={() => onMontant('cash', n)}>
                        {i === 0 ? `Montant exact · ${fcfa(n)}` : fcfa(n)}
                      </button>
                    ))}
                  </div>
                ) : null}
                {vente && (mode.key === 'mtn_momo' || mode.key === 'moov_money') && montant > 0 ? (
                  <div className="more field">
                    <label htmlFor={`ref-${mode.key}`}>Référence de la transaction {mode.label}</label>
                    <input
                      id={`ref-${mode.key}`}
                      className="input"
                      autoComplete="off"
                      value={references[mode.key] ?? ''}
                      onChange={(e) => onReference?.(mode.key, e.target.value)}
                      placeholder="Ex. 2512041834221"
                    />
                    <span className="hint">Obligatoire (4 caractères minimum). Rapprochée automatiquement avec l’opérateur.</span>
                  </div>
                ) : null}
                {vente && mode.key === 'credit' && montant > 0 && credit ? (
                  <div className="more">
                    <div className="rows">
                      <div className="row"><span>Doit déjà</span><b>{fcfa(credit.doit)}</b></div>
                      <div className="row"><span>Après cette vente</span><b>{fcfa(credit.doit + montant)}</b></div>
                      <div className="row"><span>Plafond autorisé</span><b>{fcfa(credit.plafond)}</b></div>
                    </div>
                    {credit.doit + montant > credit.plafond ? (
                      credit.peutDepasser ? (
                        <>
                          <div className="banner warn">
                            <Icon name="alert" />
                            <span>Plafond dépassé de {fcfa(credit.doit + montant - credit.plafond)}. En tant que gérant, vous pouvez l'accepter avec un motif.</span>
                          </div>
                          <div className="field">
                            <label htmlFor="pay-motif">Motif du dépassement</label>
                            <input id="pay-motif" className="input" placeholder="Obligatoire (5 caractères minimum)" value={credit.motif} onChange={(e) => credit.onMotif?.(e.target.value)} />
                          </div>
                        </>
                      ) : (
                        <div className="banner err">
                          <Icon name="alert" />
                          <span>Plafond dépassé de {fcfa(credit.doit + montant - credit.plafond)}. Seul le gérant peut accepter cette vente à crédit.</span>
                        </div>
                      )
                    ) : null}
                  </div>
                ) : null}
                {!vente && (mode.key === 'mtn_momo' || mode.key === 'moov_money') && montant > 0 ? (
                  <div className="more field">
                    <label htmlFor={`ref-${mode.key}`}>Référence de la transaction {mode.label}</label>
                    <input id={`ref-${mode.key}`} className="input" autoComplete="off" value={references[mode.key] ?? ''} onChange={(e) => onReference?.(mode.key, e.target.value)} placeholder="Facultative" />
                  </div>
                ) : null}
                {!vente && mode.key === 'bank_transfer' && montant > 0 ? (
                  <div className="more field">
                    <label htmlFor="ref-bank_transfer">Référence du virement</label>
                    <input id="ref-bank_transfer" className="input" autoComplete="off" value={references.bank_transfer ?? ''} onChange={(e) => onReference?.('bank_transfer', e.target.value)} placeholder="Facultative" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className={`change${etat.negatif ? ' neg' : ''}`} id="change">
          <span>{etat.libelle}</span>
          <b>{fcfa(etat.valeur)}</b>
        </div>
        {!vente && etat.reste > 0 ? (
          <div className="banner warn">
            <Icon name="info" />
            <span>
              {fcfa(etat.reste)} s'ajoutent à ce que vous devez à {fournisseur ?? 'ce fournisseur'} ({fcfa(detteFournisseur + etat.reste)} au total).
            </span>
          </div>
        ) : null}
      </section>
    </>
  );
}
