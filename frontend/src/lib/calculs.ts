/**
 * Calculs de la vente et de l'inventaire, identiques à ceux de l'API
 * (App\Service\VenteService, InventaireService) : la PWA affiche, l'API décide.
 */
export interface LigneTicket {
  produitId: string;
  quantity: number;
  unitPrice: number;
  deposit: boolean;
}

export type CrateMode = 'pay_deposit' | 'on_account';

export interface TotauxVente {
  subtotal: number;
  depositedCrates: number;
  returnedEmpty: number;
  manquants: number;
  depositAmount: number;
  cratesOnAccount: number;
  total: number;
}

export function totauxVente(lines: LigneTicket[], returnedEmpty: number, mode: CrateMode, crateDeposit: number): TotauxVente {
  const subtotal = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const depositedCrates = lines.reduce((s, l) => s + (l.deposit ? l.quantity : 0), 0);
  const returned = Math.max(0, Math.floor(returnedEmpty || 0));
  const manquants = Math.max(0, depositedCrates - returned);
  const depositAmount = mode === 'pay_deposit' ? manquants * crateDeposit : 0;

  return {
    subtotal,
    depositedCrates,
    returnedEmpty: returned,
    manquants,
    depositAmount,
    cratesOnAccount: mode === 'on_account' ? manquants : 0,
    total: subtotal + depositAmount,
  };
}

/** Le crédit et « au compte » sont interdits au client comptoir. */
export function modesAutorises(clientComptoir: boolean): { credit: boolean; onAccount: boolean } {
  return { credit: !clientComptoir, onAccount: !clientComptoir };
}

/** Le crédit tient-il dans le plafond ? */
export function dansLePlafond(solde: number, plafond: number, credit: number): boolean {
  return solde + credit <= plafond;
}

/** Écart de caisse : compté − attendu. */
export function cashDiscrepancy(counted: number, attendu: number): { discrepancy: number; status: 'juste' | 'manquant' | 'excedent' } {
  const discrepancy = counted - attendu;

  return { discrepancy, status: discrepancy === 0 ? 'juste' : discrepancy < 0 ? 'manquant' : 'excedent' };
}

/** Valeur d'un écart d'inventaire : pleins × prix d'achat + vides × consigne. */
export function discrepancyValue(discrepancyFull: number, discrepancyEmpty: number, purchasePrice: number, deposit: number): number {
  return discrepancyFull * purchasePrice + discrepancyEmpty * deposit;
}

/** Numéro de ticket tiré sur l'appareil : C1-000231. */
export function numeroTicket(prefixe: string, compteur: number): string {
  return `${prefixe}-${String(compteur).padStart(6, '0')}`;
}
