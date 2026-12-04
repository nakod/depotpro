import { useState } from 'react';
import { useNavigate } from 'react-router';
import { messageErreur } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { aRoleCompagnie } from '@/auth/roles';
import { Icon } from '@/theme/icons';

const ROLES: Record<string, string> = {
  owner: 'Propriétaire',
  director: 'Directeur',
  manager: 'Gérant',
  seller: 'Vendeur',
  storekeeper: 'Magasinier',
};

/**
 * Choix du contexte de travail (docs/architecture-multi-sites.md § 4) :
 *  1. la compagnie, si le compte en a plusieurs ;
 *  2. le site, avec « Tous les sites » pour le propriétaire et le directeur.
 * Plein écran après la connexion ; `integre` : dans une page qui exige un site
 * (opérations du propriétaire / directeur), on reste ensuite sur cette page.
 */
export function ChoisirSite({ integre = false, message }: { integre?: boolean; message?: string }) {
  const { me, roles, sitesActifs, changerContexte, choixFait, logout } = useAuth();
  const navigate = useNavigate();
  const [etape, setEtape] = useState<'compagnie' | 'site'>(() => (!integre && (me?.companies.length ?? 0) > 1 ? 'compagnie' : 'site'));
  const [encours, setEncours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const choisir = async (cle: string, ctx: { company?: string; site?: string }, suite?: () => void) => {
    setEncours(cle);
    setErreur(null);
    try {
      await changerContexte(ctx);
      if (suite) suite();
      else if (!integre) navigate('/', { replace: true });
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEncours(null);
    }
  };

  const compagnie = me?.activeCompany;
  const tousLesSites = aRoleCompagnie(roles);

  const contenu = (
    <>
      {etape === 'compagnie' ? (
        <>
          <h2>Choisir une compagnie</h2>
          <p className="muted">Votre compte est rattaché à plusieurs compagnies.</p>
          <div className="list-users" style={{ marginTop: 12 }}>
            {me?.companies.map((c) => (
              <button key={c.id} type="button" disabled={!!encours} onClick={() => void choisir(c.id, { company: c.id }, () => setEtape('site'))}>
                <span className="avatar"><Icon name="box" /></span>
                <span><b>{c.name}</b><br /><small className="muted">{ROLES[c.role] ?? c.role}{encours === c.id ? ' · ouverture…' : ''}</small></span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h2>{integre ? 'Entrer dans un site' : 'Choisir un site'}</h2>
          <p className="muted">
            {message ?? (compagnie ? `${compagnie.name} · ` : '')}
            {message ? null : 'Les ventes, réceptions, inventaires et la caisse se font toujours dans un site.'}
          </p>
          <div className="list-users" style={{ marginTop: 12 }}>
            {tousLesSites && !integre ? (
              <button type="button" disabled={!!encours} onClick={() => void choisir('tous', { company: compagnie?.id })}>
                <span className="avatar"><Icon name="grid" /></span>
                <span><b>Tous les sites</b><br /><small className="muted">Vue consolidée, consultation et pilotage{encours === 'tous' ? ' · ouverture…' : ''}</small></span>
              </button>
            ) : null}
            {sitesActifs.map((s) => (
              <button key={s.id} type="button" disabled={!!encours} onClick={() => void choisir(s.id, { company: compagnie?.id ?? s.company ?? undefined, site: s.id })}>
                <span className="avatar"><Icon name="crate" /></span>
                <span>
                  <b>{s.name}</b>
                  {me?.activeSite?.id === s.id ? <small className="muted"> (actif)</small> : null}
                  <br />
                  <small className="muted">{[s.city, ROLES[s.role] ?? s.role].filter(Boolean).join(' · ')}{encours === s.id ? ' · ouverture…' : ''}</small>
                </span>
              </button>
            ))}
            {sitesActifs.length === 0 ? <div className="empty">Aucun site actif dans cette compagnie.</div> : null}
          </div>
          {!integre && (me?.companies.length ?? 0) > 1 ? (
            <button type="button" className="btn sm" style={{ marginTop: 12 }} onClick={() => setEtape('compagnie')}>Changer de compagnie</button>
          ) : null}
        </>
      )}
      {erreur ? <p className="err" role="alert" style={{ marginTop: 10 }}>{erreur}</p> : null}
    </>
  );

  if (integre) {
    return <section className="card" style={{ maxWidth: 520 }}>{contenu}</section>;
  }

  return (
    <div className="center" style={{ background: 'var(--bg)', minHeight: '100vh', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 440 }}>
        <div className="logo" style={{ padding: '0 0 12px', justifyContent: 'center' }}>
          <div className="logo-mark"><Icon name="crate" /></div>
          <div className="brand" style={{ color: 'var(--ink)' }}>DépôtPro</div>
        </div>
        {contenu}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
          {me?.activeSite || tousLesSites ? (
            <button type="button" className="btn sm" onClick={() => { choixFait(); navigate('/', { replace: true }); }}>Continuer sans changer</button>
          ) : <span />}
          <button type="button" className="btn sm" onClick={() => { const porte = me?.platform ? '/admin/connexion' : '/connexion'; logout(); navigate(porte); }}>Se déconnecter</button>
        </div>
      </div>
    </div>
  );
}
