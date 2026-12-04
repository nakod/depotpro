/**
 * Jetons gardés dans le navigateur (modèle auto-moto session.ts + qoutur
 * tokenStore.ts) :
 *  - jeton (1 h) et jeton de rafraîchissement (30 j) en localStorage, en
 *    mémoire si le stockage est indisponible ;
 *  - jeton d'impersonation en sessionStorage, prioritaire, sans
 *    rafraîchissement, jamais gardé pour le hors-ligne.
 */
const TOKEN = 'dp.token';
const REFRESH = 'dp.refresh';
const IMP = 'dp.imp';

function read(store: Storage | undefined, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(store: Storage | undefined, key: string, value: string | null): void {
  try {
    if (value === null) store?.removeItem(key);
    else store?.setItem(key, value);
  } catch {
    // Navigation privée : la session dure le temps de l'onglet.
  }
}

const local = typeof localStorage !== 'undefined' ? localStorage : undefined;
const sess = typeof sessionStorage !== 'undefined' ? sessionStorage : undefined;

let memoryToken: string | null = read(local, TOKEN);
let memoryRefresh: string | null = read(local, REFRESH);

export interface ImpersonationLocale {
  id: string;
  token: string;
  target: string;
  role: string;
  entry: boolean;
}

export interface Claims {
  username?: string;
  company?: string | null;
  site?: string | null;
  roles?: string[];
  device?: string | null;
  impersonator?: string;
  imp_session?: string;
  exp?: number;
}

export function decodeJwt(token: string | null): Claims | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1]!;
    const json = decodeURIComponent(
      atob(part.replace(/-/g, '+').replace(/_/g, '/'))
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
    return JSON.parse(json) as Claims;
  } catch {
    return null;
  }
}

export const session = {
  /** Jeton actif : impersonation si en cours, sinon le jeton normal. */
  token: (): string | null => session.impersonation()?.token ?? memoryToken,
  baseToken: (): string | null => memoryToken,
  refreshToken: (): string | null => (session.impersonation() ? null : memoryRefresh),
  save(token: string, refreshToken: string): void {
    memoryToken = token;
    memoryRefresh = refreshToken;
    write(local, TOKEN, token);
    write(local, REFRESH, refreshToken);
  },
  clear(): void {
    memoryToken = null;
    memoryRefresh = null;
    write(local, TOKEN, null);
    write(local, REFRESH, null);
    write(sess, IMP, null);
  },
  claims: (): Claims | null => decodeJwt(session.token()),
  depotFromToken: (): string | null => session.claims()?.site ?? null,

  impersonation(): ImpersonationLocale | null {
    const raw = read(sess, IMP);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ImpersonationLocale;
    } catch {
      return null;
    }
  },
  saveImpersonation(imp: ImpersonationLocale): void {
    write(sess, IMP, JSON.stringify(imp));
  },
  clearImpersonation(): void {
    write(sess, IMP, null);
  },
  isImpersonating: (): boolean => session.impersonation() !== null,
};
