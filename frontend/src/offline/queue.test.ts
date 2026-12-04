import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { session } from '@/api/session';
import { enqueue, flushQueue, operations, reinitialiser } from './queue';
import { appliquerDeltas } from './stockLocal';
import { fusionner } from './referentiel';
import { cacheIdentity } from './queryClient';

function jwt(payload: Record<string, unknown>): string {
  const b = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b({ alg: 'none' })}.${b(payload)}.sig`;
}

describe("file d'envoi hors ligne", () => {
  beforeEach(async () => {
    session.clear();
    session.save(jwt({ username: '+22997000003', site: 'd1' }), 'r');
    await reinitialiser();
  });
  afterEach(() => vi.restoreAllMocks());

  it("une opération envoyée deux fois n'est retirée qu'une fois", async () => {
    const op = await enqueue('sale.create', { lines: [] });
    let envois = 0;
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      envois += 1;
      const body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ results: body.operations.map((o: { id: string }) => ({ id: o.id, status: 'applied', message: null, duplicate: envois > 1 })) }), { status: 200 });
    }));
    // Deux envois simultanés (retour du réseau + minuterie) : un seul appel réseau.
    const [a, b] = await Promise.all([flushQueue(), flushQueue()]);
    expect(a.appliquees).toBe(1);
    expect(b.appliquees).toBe(1);
    expect(envois).toBe(1);
    expect(await operations()).toEqual([]);
    // Renvoi : plus rien à envoyer.
    expect((await flushQueue()).appliquees).toBe(0);
    expect(op.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('les opérations rejetées restent affichées, les appliquées sont retirées', async () => {
    const ok = await enqueue('sale.create', { lines: [] });
    const ko = await enqueue('breakage.declare', { product: '/api/products/p1', fullCrates: 1 });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ results: [
      { id: ok.id, status: 'applied', message: null },
      { id: ko.id, status: 'rejected', message: 'Votre rôle ne permet pas cette opération.' },
    ] }), { status: 200 })));
    await flushQueue();
    const restantes = await operations();
    expect(restantes).toHaveLength(1);
    expect(restantes[0]).toMatchObject({ id: ko.id, status: 'rejected' });
  });

  it("aucune opération n'est mise en file sous une identité empruntée", async () => {
    session.saveImpersonation({ id: 's', token: jwt({ username: '+22997000003', impersonator: 'x' }), target: 'G', role: 'ROLE_SELLER', entry: true });
    await expect(enqueue('sale.create', {})).rejects.toThrow();
    session.clearImpersonation();
  });

  it('stock local = stock serveur + opérations en attente', async () => {
    await enqueue('sale.create', { lines: [{ product: '/api/products/p1', quantity: 10, returnedEmpty: 6 }] });
    await enqueue('breakage.declare', { product: '/api/products/p1', fullCrates: 1, emptyCrates: 0 });
    const res = appliquerDeltas([{ id: 'p1', fullCrates: 412, emptyCrates: 96 }, { id: 'p2', fullCrates: 5, emptyCrates: 0 }], await operations());
    expect(res).toEqual([{ id: 'p1', fullCrates: 401, emptyCrates: 102 }, { id: 'p2', fullCrates: 5, emptyCrates: 0 }]);
  });
});

describe('référentiel et cache', () => {
  it('fusion différentielle : mises à jour et suppressions', () => {
    const local = [{ id: 'a', name: 'A', deletedAt: null }, { id: 'b', name: 'B', deletedAt: null }];
    const res = fusionner(local, [{ id: 'a', name: 'A2', deletedAt: null }, { id: 'b', name: 'B', deletedAt: '2026-12-01' }, { id: 'c', name: 'C', deletedAt: null }]);
    expect(res.map((x) => x.name).sort()).toEqual(['A2', 'C']);
  });

  it("un cache d'un autre compte n'a pas la même identité (et l'impersonation est préfixée)", () => {
    session.clear();
    session.save(jwt({ username: '+22997000003', site: 'd1' }), 'r');
    const vendeuse = cacheIdentity();
    session.save(jwt({ username: '+22997000004', site: 'd1' }), 'r');
    expect(cacheIdentity()).not.toBe(vendeuse);
    session.save(jwt({ username: '+22997000001', site: 'd2' }), 'r');
    const proprioD2 = cacheIdentity();
    session.save(jwt({ username: '+22997000001', site: 'd1' }), 'r');
    expect(cacheIdentity()).not.toBe(proprioD2);
    session.saveImpersonation({ id: 's', token: jwt({ username: '+22997000003', site: 'd1' }), target: 'G', role: 'ROLE_SELLER', entry: false });
    expect(cacheIdentity().startsWith('imp:')).toBe(true);
    session.clearImpersonation();
  });
});
