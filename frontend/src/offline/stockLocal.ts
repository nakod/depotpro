import type { OperationLocale } from './queue';
import { idDe } from '@/lib/uuid';

/**
 * Stock local = dernier stock serveur + opérations locales non envoyées
 * (../docs/schema-base-de-donnees.md §4) : la vendeuse ne vend pas « à l'aveugle » hors ligne.
 */
export function deltasEnAttente(ops: OperationLocale[]): Map<string, { fullCrates: number; emptyCrates: number }> {
  const d = new Map<string, { fullCrates: number; emptyCrates: number }>();
  const ajouter = (product: unknown, fullCrates: number, emptyCrates: number) => {
    const id = idDe(String(product ?? ''));
    if (!id) return;
    const cur = d.get(id) ?? { fullCrates: 0, emptyCrates: 0 };
    d.set(id, { fullCrates: cur.fullCrates + fullCrates, emptyCrates: cur.emptyCrates + emptyCrates });
  };
  for (const op of ops) {
    if (op.status !== 'attente') continue;
    if (op.type === 'sale.create') {
      const lines = (op.payload.lines as { product?: string; siteProduct?: string; quantity: number; returnedEmpty?: number }[]) ?? [];
      lines.forEach((l) => ajouter(l.siteProduct ?? l.product, -l.quantity, l.returnedEmpty ?? 0));
    } else if (op.type === 'breakage.declare') {
      ajouter(op.payload.siteProduct ?? op.payload.product, -Number(op.payload.fullCrates ?? 0), -Number(op.payload.emptyCrates ?? 0));
    } else if (op.type === 'crate_return.create' && (op.payload.siteProduct || op.payload.product)) {
      ajouter(op.payload.siteProduct ?? op.payload.product, 0, Number(op.payload.crates ?? 0));
    }
  }
  return d;
}

export function appliquerDeltas<T extends { id: string; fullCrates?: number | null; emptyCrates?: number | null }>(produits: T[], ops: OperationLocale[]): T[] {
  const d = deltasEnAttente(ops);
  if (d.size === 0) return produits;
  return produits.map((p) => {
    const delta = d.get(p.id);
    return delta ? { ...p, fullCrates: (p.fullCrates ?? 0) + delta.fullCrates, emptyCrates: (p.emptyCrates ?? 0) + delta.emptyCrates } : p;
  });
}
