import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, refreshSession } from './http';
import { session } from './session';

function jwt(payload: Record<string, unknown>): string {
  const b = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b({ alg: 'none' })}.${b(payload)}.sig`;
}

describe('client HTTP', () => {
  beforeEach(() => {
    session.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renouvelle le jeton UNE SEULE FOIS même si plusieurs requêtes reçoivent 401', async () => {
    session.save('oldSecret', 'refresh-1');
    let refreshCalls = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/api/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        return new Response(JSON.stringify({ token: 'newSecret', refresh_token: 'refresh-2' }), { status: 200 });
      }
      const auth = new Headers(init?.headers).get('Authorization');
      return auth === 'Bearer newSecret' ? new Response(JSON.stringify({ ok: true }), { status: 200 }) : new Response('{}', { status: 401 });
    }));

    const res = await Promise.all([api('/api/a'), api('/api/b'), api('/api/c')]);
    expect(res).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
    expect(session.token()).toBe('newSecret');
    expect(session.refreshToken()).toBe('refresh-2');
  });

  it('erreur problem+json convertie en ApiError avec violations', async () => {
    session.save('t', 'r');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail: 'plainPassword: Le code doit comporter exactement 4 chiffres.', violations: [{ propertyPath: 'plainPassword', message: 'Le code doit comporter exactement 4 chiffres.' }] }), { status: 422 })));
    await expect(api('/api/users/x', { method: 'PATCH', body: {} })).rejects.toMatchObject({ status: 422, violations: [{ propertyPath: 'plainPassword' }] });
  });

  it('réseau absent : message en français', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(api('/api/me')).rejects.toMatchObject({ status: 0, message: 'Pas de connexion au serveur. Vérifiez votre réseau.' });
  });

  it("le jeton d'impersonation est prioritaire et jamais renouvelé", async () => {
    session.save('base', 'refresh');
    session.saveImpersonation({ id: 's1', token: jwt({ username: '+229', impersonator: 'support' }), target: 'Grâce', role: 'ROLE_SELLER', entry: false });
    expect(session.token()).not.toBe('base');
    expect(session.refreshToken()).toBeNull();
    expect(await refreshSession()).toBe(false);
    session.clearImpersonation();
    expect(session.token()).toBe('base');
  });
});
