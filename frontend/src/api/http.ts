import { ApiError } from './errors';
import { session } from './session';
import type { AuthResponse } from './types';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

type Listener = () => void;
const logoutListeners = new Set<Listener>();

/** Prévenu quand la session ne peut plus être renouvelée (retour à la connexion). */
export function onSessionExpired(listener: Listener): () => void {
  logoutListeners.add(listener);
  return () => {
    logoutListeners.delete(listener);
  };
}

let refreshing: Promise<boolean> | null = null;

/**
 * Renouvelle le jeton UNE SEULE FOIS, même si plusieurs requêtes reçoivent un
 * 401 en même temps (le jeton de rafraîchissement est à usage unique).
 * Avec `depot` : changement de dépôt actif.
 */
/**
 * Renouvelle le jeton. `company` / `site` changent le contexte actif : site
 * vide avec une compagnie = vue « Tous les sites » (OWNER, DIRECTOR).
 */
export function refreshSession(extra?: { company?: string; site?: string; device?: string | null }): Promise<boolean> {
  const changement = !!(extra?.site || extra?.company);
  if (refreshing && !changement) return refreshing;
  const refreshToken = session.refreshToken();
  if (!refreshToken) return Promise.resolve(false);

  const attempt = (async () => {
    const body: Record<string, unknown> = { refresh_token: refreshToken };
    if (extra?.company) body.company = extra.company;
    if (extra?.site) body.site = extra.site;
    const device = extra?.device ?? deviceId();
    if (device) body.device = device;
    const response = await fetch(`${BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!response?.ok) {
      if (response && changement) throw await ApiError.fromResponse(response);
      if (response) session.clear();
      return false;
    }
    const data = (await response.json()) as AuthResponse;
    session.save(data.token, data.refresh_token);
    return true;
  })();

  refreshing = attempt.finally(() => {
    refreshing = null;
  });

  return refreshing;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /** Corps JSON (merge-patch pour PATCH) ; FormData pour un téléversement. */
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Réponse brute (PDF, CSV) plutôt que JSON. */
  raw?: boolean;
  signal?: AbortSignal;
}

export function apiUrl(path: string, query?: RequestOptions['query']): string {
  const target = path.startsWith('http') ? path : `${BASE}${path.startsWith('/') ? '' : '/'}${path}`;
  if (!query) return target;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${target}${target.includes('?') ? '&' : '?'}${qs}` : target;
}

function headers(options: RequestOptions): Headers {
  const h = new Headers({ Accept: 'application/ld+json' });
  const token = session.token();
  if (token) h.set('Authorization', `Bearer ${token}`);
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    h.set('Content-Type', options.method === 'PATCH' ? 'application/merge-patch+json' : 'application/ld+json');
  }
  return h;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const body = options.body === undefined ? undefined : options.body instanceof FormData ? options.body : JSON.stringify(options.body);
  try {
    return await fetch(apiUrl(path, options.query), { method: options.method ?? 'GET', headers: headers(options), body, signal: options.signal });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'Pas de connexion au serveur. Vérifiez votre réseau.');
  }
}

/**
 * Appel à l'API : jeton, renouvellement automatique sur 401, erreurs
 * problem+json converties en ApiError. Un jeton d'impersonation expiré
 * n'est pas renouvelé : retour à l'espace d'origine.
 */
/**
 * Serveur en maintenance (503) : page autonome maintenance.html, avec retour
 * vers l'écran courant. Les opérations hors ligne restent dans la file.
 */
export function pageMaintenance(chemin = `${location.pathname}${location.search}`): string {
  return `${import.meta.env.BASE_URL}maintenance.html?retour=${encodeURIComponent(chemin)}`;
}

function siMaintenance(response: Response): void {
  if (response.status === 503 && typeof window !== 'undefined' && !location.pathname.endsWith('/maintenance.html')) {
    window.location.assign(pageMaintenance());
  }
}

export async function api<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, options);
  siMaintenance(response);

  if (response.status === 401 && session.isImpersonating()) {
    session.clearImpersonation();
    logoutListeners.forEach((l) => l());
    throw await ApiError.fromResponse(response);
  }
  if (response.status === 401 && session.refreshToken()) {
    if (await refreshSession()) {
      response = await send(path, options);
    }
  }
  if (response.status === 401) {
    session.clear();
    logoutListeners.forEach((listener) => listener());
  }
  if (!response.ok) {
    throw await ApiError.fromResponse(response);
  }
  if (options.raw) {
    return response as unknown as T;
  }
  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/** Toutes les pages d'une collection Hydra (référentiel téléchargé en entier). */
export async function apiAll<T>(path: string, query: RequestOptions['query'] = {}): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  for (;;) {
    const data = await api<{ member: T[]; view?: { next?: string } }>(path, { query: { ...query, itemsPerPage: 200, page } });
    out.push(...data.member);
    if (!data.view?.next || data.member.length === 0) break;
    page += 1;
  }
  return out;
}

/** Identifiant de cet appareil (UUID généré à la première ouverture). */
export function deviceId(): string | null {
  try {
    return localStorage.getItem('dp.device');
  } catch {
    return null;
  }
}

/** Connexion par téléphone (ou email) et code à 4 chiffres (mot de passe pour un compte plateforme). */
/**
 * Connexion. `platform: true` = porte de l'équipe DépôtPro (/admin/connexion) :
 * le serveur refuse un compte qui passe par la mauvaise porte.
 */
export async function login(username: string, password: string, extra: { site?: string; platform?: boolean } = {}): Promise<AuthResponse> {
  const body: Record<string, unknown> = { username, password, ...extra };
  const device = deviceId();
  if (device) body.device = device;
  const response = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new ApiError(0, 'Pas de connexion au serveur. Vérifiez votre réseau.');
  siMaintenance(response);
  if (response.status === 401) {
    const e = await ApiError.fromResponse(response);
    throw new ApiError(401, e.message === 'Session expirée : reconnectez-vous.' ? 'Identifiant ou code incorrect.' : e.message);
  }
  if (!response.ok) throw await ApiError.fromResponse(response);

  const data = (await response.json()) as AuthResponse;
  session.save(data.token, data.refresh_token);

  return data;
}

/** Fichier téléversé (scan du bon de livraison) : renvoie le Media (contentUrl signé). */
export function upload<T>(file: Blob, filename = 'document'): Promise<T> {
  const form = new FormData();
  form.append('file', file, file instanceof File ? file.name : filename);

  return api<T>('/api/medias', { method: 'POST', body: form });
}

/** Ouvre un PDF de l'API (jeton requis) dans un nouvel onglet. */
export async function ouvrirPdf(path: string): Promise<void> {
  const response = await api<Response>(path, { raw: true });
  const blob = await response.blob();
  window.open(URL.createObjectURL(blob), '_blank');
}

/** Télécharge un fichier (CSV). */
export async function telecharger(path: string, query: RequestOptions['query'], name: string): Promise<void> {
  const response = await api<Response>(path, { raw: true, query });
  const blob = await response.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}
