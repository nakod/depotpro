import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, login as apiLogin, onSessionExpired, refreshSession } from '@/api/http';
import { session, type ImpersonationLocale } from '@/api/session';
import type { DepotResume, Me, ImpersonationSession } from '@/api/types';
import { clearLocalCache } from '@/offline/queryClient';
import { identifiantAppareil, telechargerUtilisateurs } from './device';
import { espaceDe, hasRole, profileOf, type Profil } from './roles';

/**
 * Session de l'utilisateur (modèle auto-moto AuthProvider) : charge /api/me,
 * expose me, logout, changerContexte (compagnie / site) ; verrou par code à la réouverture de
 * l'application ; impersonation (jeton prioritaire en sessionStorage).
 */
interface AuthContextValue {
  me: Me | null;
  chargement: boolean;
  connecte: boolean;
  verrouille: boolean;
  profil: Profil | null;
  roles: string[];
  impersonation: ImpersonationLocale | null;
  lectureSeule: boolean;
  hasRole: (role: string) => boolean;
  login: (username: string, password: string, platform?: boolean) => Promise<string>;
  logout: () => void;
  deverrouiller: () => void;
  switchDepot: (depotId: string) => Promise<void>;
  /** Change la compagnie et/ou le site actifs ; site absent = « Tous les sites » (OWNER, DIRECTOR). */
  changerContexte: (ctx: { company?: string; site?: string }) => Promise<void>;
  /** Sites de la compagnie active. */
  sitesActifs: DepotResume[];
  /** Écran « Choisir un site » à afficher après la connexion. */
  choixAFaire: boolean;
  choixFait: () => void;
  demarrerImpersonation: (s: ImpersonationSession) => Promise<void>;
  quitterImpersonation: () => Promise<void>;
  recharger: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEVERROUILLE = 'dp.deverrouille';
/** Posé à la connexion : l'écran « Choisir un site » reste à faire. */
const CHOIX = 'dp.choix';

function lireChoix(): boolean {
  try {
    return sessionStorage.getItem(CHOIX) === '1';
  } catch {
    return false;
  }
}

function ecrireChoix(v: boolean): void {
  try {
    if (v) sessionStorage.setItem(CHOIX, '1');
    else sessionStorage.removeItem(CHOIX);
  } catch {
    // ignore
  }
}

function estDeverrouille(): boolean {
  try {
    return sessionStorage.getItem(DEVERROUILLE) === '1';
  } catch {
    return true;
  }
}

function marquerDeverrouille(v: boolean): void {
  try {
    if (v) sessionStorage.setItem(DEVERROUILLE, '1');
    else sessionStorage.removeItem(DEVERROUILLE);
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setToken] = useState<string | null>(() => session.token());
  const [deverrouille, setDeverrouille] = useState<boolean>(() => estDeverrouille());
  const [imp, setImp] = useState<ImpersonationLocale | null>(() => session.impersonation());
  const [choix, setChoix] = useState<boolean>(() => lireChoix());

  useEffect(() => {
    identifiantAppareil();
  }, []);

  useEffect(
    () =>
      onSessionExpired(() => {
        setImp(session.impersonation());
        setToken(session.token());
        void qc.invalidateQueries({ queryKey: ['me'] });
      }),
    [qc],
  );

  const meQuery = useQuery({
    queryKey: ['me', token],
    queryFn: () => api<Me>('/api/me'),
    enabled: !!token,
    staleTime: 60_000,
  });
  const me = token ? (meQuery.data ?? null) : null;

  // Empreinte du code du compte connecté gardée pour le déverrouillage hors ligne
  // (pas tant que le code est provisoire : l'API refuse tout sauf /me).
  useEffect(() => {
    if (me && !imp && !me.mustChangePassword && navigator.onLine) void telechargerUtilisateurs();
  }, [me?.id, me?.mustChangePassword, imp]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(() => {
    session.clear();
    marquerDeverrouille(false);
    ecrireChoix(false);
    setChoix(false);
    clearLocalCache();
    setImp(null);
    setToken(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const roles = me?.roles ?? session.claims()?.roles ?? [];
    const sitesActifs = (me?.sites ?? []).filter((s) => !s.company || !me?.activeCompany || s.company === me.activeCompany.id);
    // Plusieurs compagnies, ou plusieurs sites sans rôle de compagnie : choix après le code.
    // OWNER / DIRECTOR d'une seule compagnie : directement « Tous les sites ».
    const plusieurs = !!me && !imp && ((me.companies?.length ?? 0) > 1 || (!hasRole(roles, 'ROLE_DIRECTOR') && sitesActifs.length > 1));
    const changerContexte = async (ctx: { company?: string; site?: string }) => {
      await refreshSession(ctx);
      clearLocalCache();
      ecrireChoix(false);
      setChoix(false);
      setToken(session.token());
    };
    return {
      me,
      chargement: !!token && meQuery.isPending,
      connecte: !!token && !!me,
      // Réouverture de l'application : déverrouillage par le code (sauf impersonation).
      verrouille: !!token && !!me && !deverrouille && !imp && me.pinSet,
      profil: profileOf(roles),
      roles,
      impersonation: imp,
      lectureSeule: !!imp && !imp.entry,
      hasRole: (role: string) => hasRole(roles, role),
      async login(username, password, platform = false) {
        const data = await apiLogin(username, password, platform ? { platform: true } : {});
        clearLocalCache();
        ecrireChoix(true);
        setChoix(true);
        marquerDeverrouille(true);
        setDeverrouille(true);
        setToken(data.token);
        return data.mustChangePassword ? '/changer-code' : espaceDe(data.roles);
      },
      logout,
      deverrouiller() {
        marquerDeverrouille(true);
        setDeverrouille(true);
      },
      async switchDepot(depotId) {
        await changerContexte({ company: me?.activeCompany?.id, site: depotId });
      },
      changerContexte,
      sitesActifs,
      choixAFaire: choix && plusieurs,
      choixFait() {
        ecrireChoix(false);
        setChoix(false);
      },
      async demarrerImpersonation(s) {
        if (!s.token) return;
        session.saveImpersonation({ id: s.id, token: s.token, target: s.targetName, role: s.targetRole, entry: s.writeAllowed });
        setImp(session.impersonation());
        setToken(session.token());
        await qc.invalidateQueries({ queryKey: ['me'] });
      },
      async quitterImpersonation() {
        const cur = session.impersonation();
        if (cur) {
          try {
            await api(`/api/support/impersonations/${cur.id}`, { method: 'DELETE' });
          } catch {
            // Session déjà expirée : on rend simplement le jeton d'origine.
          }
        }
        session.clearImpersonation();
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
        setImp(null);
        setToken(session.token());
      },
      async recharger() {
        await qc.invalidateQueries({ queryKey: ['me'] });
      },
    };
  }, [me, token, meQuery.isPending, deverrouille, imp, choix, logout, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth hors de AuthProvider');
  return ctx;
}
