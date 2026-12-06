import { api, deviceId } from '@/api/http';
import { session } from '@/api/session';
import { uuidv7 } from '@/lib/uuid';
import { ecrire, lire } from './db';

/**
 * File d'envoi (modèle auto-moto queue.ts, adapté : IndexedDB et envoi par
 * lot à POST /api/sync). Chaque opération porte son identifiant (UUID) :
 * un renvoi après coupure ne crée pas de doublon côté serveur.
 * Jamais utilisée sous une identité empruntée (impersonation).
 */
export type TypeOperation =
  | 'sale.create'
  | 'payment.create'
  | 'breakage.declare'
  | 'receipt.count'
  | 'purchase.create'
  | 'stock_count.count'
  | 'stock_count.recount'
  | 'cash.open'
  | 'cash.close'
  | 'customer.create'
  | 'crate_return.create';

export interface OperationLocale {
  id: string;
  type: TypeOperation;
  payload: Record<string, unknown>;
  occurredAt: string;
  /** Compte qui a fait l'opération (téléphone) : envoyée avec sa session. */
  compte: string;
  status: 'attente' | 'rejected' | 'conflict';
  message?: string | null;
}

const CLE = 'file_envoi';
type Ecouteur = (ops: OperationLocale[]) => void;
const ecouteurs = new Set<Ecouteur>();
let memoire: OperationLocale[] | null = null;

export async function operations(): Promise<OperationLocale[]> {
  memoire ??= (await lire<OperationLocale[]>(CLE)) ?? [];
  return memoire;
}

async function enregistrer(ops: OperationLocale[]): Promise<void> {
  memoire = ops;
  await ecrire(CLE, ops);
  ecouteurs.forEach((e) => e(ops));
}

export function ecouter(e: Ecouteur): () => void {
  ecouteurs.add(e);
  void operations().then(e);
  return () => {
    ecouteurs.delete(e);
  };
}

export async function enqueue(type: TypeOperation, payload: Record<string, unknown>, id = uuidv7()): Promise<OperationLocale> {
  if (session.isImpersonating()) {
    throw new Error("Aucune opération hors ligne pendant une session d'assistance.");
  }
  const op: OperationLocale = {
    id,
    type,
    payload,
    occurredAt: new Date().toISOString(),
    compte: session.claims()?.username ?? '',
    status: 'attente',
  };
  await enregistrer([...(await operations()), op]);
  return op;
}

export async function enAttente(): Promise<OperationLocale[]> {
  return (await operations()).filter((o) => o.status === 'attente');
}

export async function retirer(id: string): Promise<void> {
  await enregistrer((await operations()).filter((o) => o.id !== id));
}

let envoiEnCours: Promise<{ appliquees: number; rejetees: number }> | null = null;

export interface ResultatSync {
  id: string;
  status: 'applied' | 'rejected' | 'conflict';
  message: string | null;
  duplicate?: boolean;
}

/**
 * Envoie les opérations en attente du compte connecté, dans l'ordre, par lots
 * de 100. Les opérations appliquées sont retirées ; les rejetées restent
 * affichées. Un seul envoi à la fois.
 */
export function flushQueue(): Promise<{ appliquees: number; rejetees: number }> {
  if (envoiEnCours) return envoiEnCours;
  envoiEnCours = (async () => {
    const compte = session.claims()?.username;
    if (!compte || session.isImpersonating() || !navigator.onLine) return { appliquees: 0, rejetees: 0 };
    let appliquees = 0;
    let rejetees = 0;
    const aEnvoyer = (await operations()).filter((o) => o.status === 'attente' && o.compte === compte);
    for (let i = 0; i < aEnvoyer.length; i += 100) {
      const lot = aEnvoyer.slice(i, i + 100);
      const reponse = await api<{ results: ResultatSync[] }>('/api/sync', {
        method: 'POST',
        body: { device: deviceId() ?? undefined, operations: lot.map((o) => ({ id: o.id, type: o.type, payload: o.payload, occurredAt: o.occurredAt })) },
      });
      const parId = new Map(reponse.results.map((r) => [r.id, r]));
      const suivantes: OperationLocale[] = [];
      for (const op of await operations()) {
        const r = parId.get(op.id);
        if (!r) {
          suivantes.push(op);
        } else if (r.status === 'applied') {
          appliquees += 1;
        } else {
          rejetees += 1;
          suivantes.push({ ...op, status: r.status, message: r.message });
        }
      }
      await enregistrer(suivantes);
    }
    return { appliquees, rejetees };
  })().finally(() => {
    envoiEnCours = null;
  });

  return envoiEnCours;
}

/** Pour les tests. */
export async function reinitialiser(): Promise<void> {
  memoire = null;
  await enregistrer([]);
}
