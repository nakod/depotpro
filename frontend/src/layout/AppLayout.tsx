import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { aRoleCompagnie, LIBELLES, type Profil } from '@/auth/roles';
import { ImpersonationBanner, OnlineBadge } from '@/components/AppStatus';
import { useToast } from '@/components/Toast';
import { initiales, time } from '@/lib/format';
import { NAVIGATION } from '@/navigation';
import { useFile } from '@/offline/useFile';
import { ChoisirSite } from '@/pages/auth/ChoisirSite';
import { useOfflineSync } from '@/offline/referentiel';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

const MINI = 'dp-nav-mini';

/**
 * Menu latéral réductible + topbar et tiroir sur mobile : comportement
 * identique à la maquette (../template/assets/app.js renderNav). Le pied du
 * menu porte le sélecteur de contexte (compagnie, site, « Tous les sites »).
 * `siteRequis` : espace d'opérations ouvert en vue « Tous les sites » → choix
 * du site à la place de la page.
 */
export function AppLayout({ profil, siteRequis = false }: { profil: Profil; siteRequis?: boolean }) {
  const { me, logout, changerContexte, impersonation, hasRole, roles, sitesActifs } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mini, setMini] = useState(() => localStorage.getItem(MINI) === '1');
  const [ouvert, setOuvert] = useState(false);
  const enDepot = !!me?.activeSite;
  const ressources = hasRole('ROLE_SELLER') || hasRole('ROLE_STOREKEEPER') ? (['produits', 'clients', 'fournisseurs'] as const) : ([] as const);
  const { synchroLe } = useOfflineSync(enDepot && !impersonation, [...ressources]);
  const { ops, envoyer } = useFile(enDepot && !impersonation);
  const attente = ops.filter((o) => o.status === 'attente').length;
  const rejetees = ops.filter((o) => o.status !== 'attente').length;

  useEffect(() => {
    document.documentElement.classList.toggle('nav-mini', mini);
    localStorage.setItem(MINI, mini ? '1' : '0');
  }, [mini]);
  useEffect(() => setOuvert(false), [location.pathname]);

  const items = NAVIGATION[profil];

  return (
    <>
      <ImpersonationBanner />
      <div className="app">
        <aside className={`side${ouvert ? ' open' : ''}`} aria-label="Menu principal">
          <div className="logo">
            <div className="logo-mark">
              <Icon name="crate" />
            </div>
            <div className="logo-t">
              <div className="brand">DépôtPro</div>
              <small>
                {me?.activeSite
                  ? `${me.activeSite.name}${me.activeSite.city ? ` · ${me.activeSite.city}` : ''}`
                  : me?.activeCompany
                    ? `${me.activeCompany.name} · tous les sites`
                    : LIBELLES[profil]}
              </small>
            </div>
          </div>
          {items.map((n, i) => (
            <div key={n.to} style={{ display: 'contents' }}>
              {n.section && (i > 0 || true) ? <div className="nav-sec">{n.section}</div> : null}
              <NavLink to={n.to} end={n.to.split('/').length <= 2} className={({ isActive }) => `nl${isActive ? ' on' : ''}`} title={n.label}>
                <Icon name={n.icon} />
                <span className="nl-t">{n.label}</span>
                {n.to.endsWith('/validations') || n.to.endsWith('/alertes') ? null : null}
              </NavLink>
            </div>
          ))}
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
          <div className="side-foot">
            <div className="avatar">{initiales(me?.fullName)}</div>
            <div className="side-foot-t" style={{ minWidth: 0 }}>
              <b>{me?.fullName}</b>
              <span>
                {LIBELLES[profil]}
                {me?.shift ? ` · Équipe ${me.shift}` : ''}
              </span>
              {me && !impersonation && (sitesActifs.length > 1 || (aRoleCompagnie(roles) && sitesActifs.length > 0)) ? (
                <select
                  className="input"
                  style={{ minHeight: 30, marginTop: 6, fontSize: 12, background: '#18332A', color: '#fff', border: '1px solid #2B5C4B' }}
                  aria-label="Changer de site"
                  value={me.activeSite?.id ?? ''}
                  onChange={(e) => {
                    const site = e.target.value || undefined;
                    void changerContexte({ company: me.activeCompany?.id, site })
                      .then(() => {
                        toast(site ? 'Site changé.' : 'Vue « Tous les sites ».');
                        navigate('/');
                      })
                      .catch((err: unknown) => toast(err instanceof Error ? err.message : 'Changement impossible.'));
                  }}
                >
                  {aRoleCompagnie(roles) ? <option value="">Tous les sites</option> : null}
                  {sitesActifs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              ) : null}
              {me && !impersonation && me.companies.length > 1 ? (
                <button type="button" onClick={() => navigate('/choisir-site')} style={{ display: 'block', background: 'none', border: 0, color: '#9DB8AC', padding: 0, marginTop: 4, cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}>
                  {me.activeCompany?.name ?? 'Compagnie'} · changer
                </button>
              ) : null}
              {!impersonation ? (
                <button type="button" onClick={() => { const porte = me?.platform ? '/admin/connexion' : '/connexion'; logout(); navigate(porte); }} style={{ display: 'block', background: 'none', border: 0, color: '#9DB8AC', padding: 0, marginTop: 4, cursor: 'pointer', fontSize: 12, textDecoration: 'underline' }}>
                  Se déconnecter
                </button>
              ) : null}
            </div>
          </div>
        </aside>
        <button type="button" className="nl-toggle" aria-expanded={!mini} aria-label={mini ? 'Agrandir le menu' : 'Réduire le menu'} title={mini ? 'Agrandir le menu' : 'Réduire le menu'} onClick={() => setMini((m) => !m)}>
          <Icon name="collapse" />
        </button>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <div className="topbar">
            <button type="button" aria-label="Ouvrir le menu" onClick={(e) => { e.stopPropagation(); setOuvert((o) => !o); }}>
              <Icon name="menu" />
            </button>
            <span className="brand">DépôtPro</span>
            <span className="avatar">{initiales(me?.fullName)}</span>
          </div>
          {ouvert ? <div style={{ position: 'fixed', inset: 0, zIndex: 35 }} onClick={() => setOuvert(false)} /> : null}
          <main className="main">
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: -12 }}>
              <OnlineBadge />
            </div>
            {siteRequis ? <ChoisirSite integre message="Les opérations se font dans un site : choisissez celui dans lequel vous voulez entrer." /> : <Outlet />}
          </main>
        </div>
      </div>
    </>
  );
}
