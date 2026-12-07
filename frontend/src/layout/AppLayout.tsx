import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/http';
import type { Hydra } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { LIBELLES, type Profil } from '@/auth/roles';
import { ImpersonationBanner } from '@/components/AppStatus';
import { useToast } from '@/components/Toast';
import { initiales, time } from '@/lib/format';
import { navigationPour } from '@/navigation';
import { useFile } from '@/offline/useFile';
import { useOfflineSync } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';
import { ChoisirSite } from '@/pages/auth/ChoisirSite';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';
import { AlertBell } from './AlertBell';

const MINI = 'dp-nav-mini';
const OUVERTS = 'dp.navOuverts';

// Appliqué dès le chargement du module pour éviter un saut du menu à l'affichage.
try {
  if (localStorage.getItem(MINI) === '1') document.documentElement.classList.add('nav-mini');
} catch {
  // stockage indisponible
}

/**
 * Mise en page commune (point 12) : menu latéral réduit à un mot par entrée,
 * bloc du site, menu profil (point 5), barre du haut avec état réseau et
 * cloche des alertes. Sur téléphone : menu en tiroir par ☰.
 */
const SAISIE = /^\/(vente\/nouvelle|(gerant|magasin)\/(ventes\/nouvelle|achats\/nouveau|inventaire\/nouveau))\/?$/;

export function AppLayout({ profil, siteRequis = false, children }: { profil: Profil; siteRequis?: boolean; children?: ReactNode }) {
  const { me, logout, impersonation, hasRole, sitesActifs } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const online = useOnline();
  const [mini, setMini] = useState(() => localStorage.getItem(MINI) === '1');
  const [ouvert, setOuvert] = useState(false);
  const [menuProfil, setMenuProfil] = useState(false);
  const [ouverts, setOuverts] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(OUVERTS) ?? '{}') as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const sideRef = useRef<HTMLElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const profilRef = useRef<HTMLDivElement>(null);

  const enDepot = !!me?.activeSite;
  const menu = navigationPour(profil, enDepot);
  const ressources = hasRole('ROLE_SELLER') || hasRole('ROLE_STOREKEEPER') ? (['produits', 'categories', 'clients', 'fournisseurs'] as const) : ([] as const);
  const { synchroLe } = useOfflineSync(enDepot && !impersonation, [...ressources]);
  const { ops, envoyer } = useFile(enDepot && !impersonation);
  const attente = ops.filter((o) => o.status === 'attente').length;
  const rejetees = ops.filter((o) => o.status !== 'attente').length;

  const badgesActifs = !!me?.activeSite && hasRole('ROLE_MANAGER') && !impersonation;
  const { data: achats } = useQuery({
    queryKey: ['badges', 'achats', me?.activeSite?.id],
    queryFn: () => api<Hydra<unknown>>('/api/purchase_receipts', { query: { status: 'counted', itemsPerPage: 1 } }),
    enabled: badgesActifs,
  });
  const { data: inventaires } = useQuery({
    queryKey: ['badges', 'inventaires', me?.activeSite?.id],
    queryFn: () => api<Hydra<unknown>>('/api/stock_counts', { query: { status: 'counted', itemsPerPage: 1 } }),
    enabled: badgesActifs,
  });
  const compteurs = { achats: achats?.totalItems ?? 0, inventaires: inventaires?.totalItems ?? 0 };

  useEffect(() => {
    document.documentElement.classList.toggle('nav-mini', mini);
    localStorage.setItem(MINI, mini ? '1' : '0');
  }, [mini]);

  useEffect(() => {
    setOuvert(false);
    setMenuProfil(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!ouvert) return undefined;
    const dehors = (e: MouseEvent) => {
      const cible = e.target as Node;
      if (!sideRef.current?.contains(cible) && !burgerRef.current?.contains(cible)) setOuvert(false);
    };
    document.addEventListener('mousedown', dehors);
    return () => document.removeEventListener('mousedown', dehors);
  }, [ouvert]);

  useEffect(() => {
    if (!menuProfil) return undefined;
    const fermer = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !profilRef.current?.contains(e.target as Node)) setMenuProfil(false);
    };
    document.addEventListener('mousedown', fermer);
    document.addEventListener('keydown', fermer);
    return () => {
      document.removeEventListener('mousedown', fermer);
      document.removeEventListener('keydown', fermer);
    };
  }, [menuProfil]);

  const actif = (to: string): boolean => {
    if (location.pathname === to) return true;
    if (to === '/vente') return location.pathname === '/vente/nouvelle';
    if (['/gerant', '/proprietaire', '/direction', '/admin', '/support'].includes(to)) return false;
    return location.pathname.startsWith(`${to}/`);
  };

  // Le bloc qui contient la page courante s'ouvre ; le choix de l'utilisateur est retenu.
  useEffect(() => {
    const courants = menu.principal.filter((n) => n.enfants?.some((e) => actif(e.to)));
    if (courants.some((n) => !ouverts[n.to])) setOuverts((o) => ({ ...o, ...Object.fromEntries(courants.map((n) => [n.to, true])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, profil, enDepot]);
  useEffect(() => {
    try {
      localStorage.setItem(OUVERTS, JSON.stringify(ouverts));
    } catch {
      // ignore
    }
  }, [ouverts]);

  const profilActif = menu.profil.some((n) => actif(n.to));
  const clocheActive = hasRole('ROLE_MANAGER') && (enDepot || profil === 'owner' || profil === 'director');
  const quitter = () => {
    const porte = me?.platform ? '/admin/connexion' : '/connexion';
    logout();
    navigate(porte);
  };

  const peutChoisirSite = !!me && !impersonation && !me.platform && (sitesActifs.length > 1 || me.companies.length > 1);
  const nomSite = me?.activeSite?.name ?? (me?.platform ? 'DépôtPro' : 'Tous les sites');
  const societe = me?.activeSite
    ? me.activeCompany?.name ?? me.activeSite.city ?? 'Dépôt'
    : me?.platform
      ? 'Plateforme'
      : me?.activeCompany?.name ?? 'Compagnie';

  const blocSite = (
    <>
      <Icon name="store" />
      <span>
        {nomSite}
        <small>{societe}</small>
      </span>
      {peutChoisirSite ? <Icon name="swap" /> : null}
    </>
  );

  // Écrans de saisie (vente, achat, inventaire) : plein écran, sans menu latéral.
  if (!children && !siteRequis && SAISIE.test(location.pathname)) {
    return (
      <>
        <ImpersonationBanner />
        <Outlet />
      </>
    );
  }

  return (
    <>
      <ImpersonationBanner />
      <div className="app">
        <aside ref={sideRef} id="side" className={`side${ouvert ? ' open' : ''}`} aria-label="Menu principal">
          <div className="logo">
            <div className="logo-mark">
              <Icon name="crate" />
            </div>
            <div className="logo-t">
              <div className="brand">DépôtPro</div>
            </div>
          </div>
          {peutChoisirSite ? (
            <button type="button" className="site-pick" title="Changer de site" onClick={() => navigate('/choisir-site')}>
              {blocSite}
            </button>
          ) : (
            <div className="site-pick">{blocSite}</div>
          )}
          {menu.principal.map((n) => {
            const on = actif(n.to);
            const nombre = n.badge ? compteurs[n.badge] : 0;
            if (n.enfants) {
              const contient = n.enfants.some((e) => actif(e.to));
              const ouvert = !!ouverts[n.to];
              return (
                <div key={n.to} className={`nl-grp${ouvert ? ' open' : ''}`}>
                  <Link
                    to={n.enfants[0]!.to}
                    className={`nl nl-p${contient ? ' has-on' : ''}`}
                    title={n.label}
                    aria-expanded={ouvert}
                    onClick={(e) => {
                      if (mini && window.matchMedia('(min-width:861px)').matches) return; // menu réduit : le lien ouvre la première page
                      e.preventDefault();
                      setOuverts((o) => ({ ...o, [n.to]: !ouvert }));
                    }}
                  >
                    <Icon name={n.icon} />
                    <span>{n.label}</span>
                    {nombre > 0 ? <span className="pill" aria-label={`${nombre} à valider`}>{nombre}</span> : null}
                    <span className="caret"><Icon name="chev" /></span>
                  </Link>
                  <div className="nl-sub">
                    {n.enfants.map((e) => {
                      const enCours = actif(e.to);
                      return (
                        <Link key={e.to} to={e.to} className={`nl-c${enCours ? ' on' : ''}`} aria-current={enCours ? 'page' : undefined}>
                          <span>{e.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            }
            return (
              <Link key={n.to} to={n.to} className={`nl${on ? ' on' : ''}`} title={n.label} aria-current={on ? 'page' : undefined}>
                <Icon name={n.icon} />
                <span>{n.label}</span>
                {nombre > 0 ? (
                  <span className="pill" aria-label={`${nombre} à valider`}>
                    {nombre}
                  </span>
                ) : null}
              </Link>
            );
          })}
          {enDepot && !impersonation ? (
            <div className="sync" aria-live="polite">
              {attente > 0 ? (
                <>
                  <b>{attente}</b> opération{attente > 1 ? 's' : ''} en attente
                  <br />
                </>
              ) : null}
              {rejetees > 0 ? (
                <>
                  <b style={{ color: '#F7A39B' }}>{rejetees}</b> rejetée{rejetees > 1 ? 's' : ''}
                  <br />
                </>
              ) : null}
              Dernière synchro {synchroLe ? `à ${time(synchroLe)}` : '—'}
              {attente > 0 ? (
                <AsyncButton type="button" className="btn sm" style={{ marginTop: 6, width: '100%' }} onClick={() => envoyer().then(() => toast('Synchronisation terminée.'))}>
                  Envoyer maintenant
                </AsyncButton>
              ) : null}
            </div>
          ) : null}
          <div className="side-foot" ref={profilRef}>
            {menuProfil ? (
              <div className="me-menu" role="menu" id="me-menu">
                <div className="who">
                  <b>{me?.fullName}</b>
                  <span>
                    {LIBELLES[profil]}
                    {me?.activeCompany ? ` · ${me.activeCompany.name}` : ''}
                    {me?.activeSite ? ` · ${me.activeSite.name}` : ''}
                  </span>
                </div>
                {menu.profil.map((n) => {
                  const on = actif(n.to);
                  return (
                    <Link key={n.to} to={n.to} role="menuitem" className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} onClick={() => setMenuProfil(false)}>
                      <Icon name={n.icon} />
                      {n.label}
                    </Link>
                  );
                })}
                <hr />
                {!impersonation ? (
                  <button type="button" role="menuitem" onClick={quitter}>
                    <Icon name="logout" />
                    Se déconnecter
                  </button>
                ) : null}
              </div>
            ) : null}
            <button type="button" className={`me${profilActif || menuProfil ? ' on' : ''}`} aria-expanded={menuProfil} aria-controls="me-menu" onClick={() => setMenuProfil((v) => !v)}>
              <span className="avatar">{initiales(me?.fullName)}</span>
              <span>
                <b>{me?.fullName}</b>
                <span>
                  {LIBELLES[profil]}
                  {me?.shift ? ` · Équipe ${me.shift}` : ''}
                </span>
              </span>
              <Icon name="chev" />
            </button>
          </div>
        </aside>
        <button type="button" className="nl-toggle" aria-expanded={!mini} aria-label={mini ? 'Agrandir le menu' : 'Réduire le menu'} title={mini ? 'Agrandir le menu' : 'Réduire le menu'} onClick={() => setMini((m) => !m)}>
          <Icon name="collapse" />
        </button>
        <div className="main">
          <div className="appbar">
            <button ref={burgerRef} type="button" className="x burger" aria-label="Ouvrir le menu" aria-controls="side" onClick={() => setOuvert((o) => !o)}>
              <Icon name="menu" />
            </button>
            <span className="site-name">{nomSite}</span>
            <span className="spacer" />
            <span className={`net${online ? '' : ' off'}`}>
              <i />
              {online ? 'En ligne' : 'Hors ligne'}
            </span>
            {clocheActive ? <AlertBell actif={!impersonation} /> : null}
          </div>
          <main className="content" id="content">
            {children ?? (siteRequis ? <ChoisirSite integre message="Les opérations se font dans un site : choisissez celui dans lequel vous voulez entrer." /> : <Outlet />)}
          </main>
        </div>
      </div>
    </>
  );
}
