import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import type { ImpersonationSession } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { espaceDe, LIBELLES, type Profil } from '@/auth/roles';
import { AsyncButton } from '@/components/AsyncButton';
import { Badge, Champ, Chargement, Head, Modal, Recherche as Search } from '@/components/ui';
import { dateHeure } from '@/lib/format';
import { useOnline } from '@/offline/useOnline';

interface CompagnieS { id: string; name: string; status: string; sites: number }
interface SiteS { id: string; name: string; city: string | null; phone: string | null; status: string }
interface UserS { id: string; name: string; phone: string | null; role: string; active?: boolean; lastLoginAt?: string | null; site: { id: string; name: string } }

const libelleRole = (r: string) => LIBELLES[r as Profil] ?? r;

/**
 * Espace Support (modèle qoutur CompanySelectPage / TailorSelectPage), en trois
 * étapes : la compagnie, puis le site, puis l'utilisateur dont on ouvre
 * l'espace (« Se connecter en tant que »). Le Support ne voit que les sites
 * qui lui sont confiés.
 */
export function RechercheSupport() {
  const [compagnie, setCompagnie] = useState<CompagnieS | null>(null);
  const [site, setSite] = useState<SiteS | null>(null);
  const [target, setCible] = useState<UserS | null>(null);
  const etape = !compagnie ? 1 : !site ? 2 : 3;

  return (
    <>
      <Head titre="Assistance" sousTitre="Choisissez la compagnie, puis le site, puis l'utilisateur à aider." />
      <nav className="card" aria-label="Étapes" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '10px 16px', marginBottom: 16 }}>
        <Etape n={1} actuelle={etape} label={compagnie ? compagnie.name : 'Compagnie'} onClick={() => { setCompagnie(null); setSite(null); }} />
        <span className="muted">›</span>
        <Etape n={2} actuelle={etape} label={site ? site.name : 'Site'} onClick={compagnie ? () => setSite(null) : undefined} />
        <span className="muted">›</span>
        <Etape n={3} actuelle={etape} label="Utilisateur" />
      </nav>
      {etape === 1 ? <ChoixCompagnie onChoisir={setCompagnie} /> : null}
      {etape === 2 && compagnie ? <ChoixSite compagnie={compagnie} onChoisir={setSite} /> : null}
      {etape === 3 && site ? <ChoixUtilisateur site={site} onChoisir={setCible} /> : null}
      {target ? <Impersonner target={target} onClose={() => setCible(null)} /> : null}
    </>
  );
}

function Etape({ n, actuelle, label, onClick }: { n: number; actuelle: number; label: string; onClick?: () => void }) {
  const style = { fontWeight: n === actuelle ? 700 : 500, color: n === actuelle ? 'var(--ink)' : 'var(--muted)' };
  const contenu = <><span className="badge t-blue" style={{ marginRight: 6 }}>{n}</span>{label}</>;
  return onClick && n < actuelle ? (
    <button type="button" onClick={onClick} style={{ ...style, border: 0, background: 'none', padding: 0, cursor: 'pointer' }}>{contenu}</button>
  ) : <span style={style}>{contenu}</span>;
}

function ChoixCompagnie({ onChoisir }: { onChoisir: (c: CompagnieS) => void }) {
  const [q, setQ] = useState('');
  const { data, isPending } = useQuery({ queryKey: ['support-compagnies', q], queryFn: () => api<CompagnieS[]>('/api/support/companies', { query: { q: q || undefined } }) });
  return (
    <section className="card">
      <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Nom de la compagnie" /></div>
      <h2>1. Compagnie</h2>
      {isPending ? <Chargement /> : !data?.length ? <p className="muted">Aucune compagnie ne vous est confiée{q ? ' pour cette recherche' : ''}.</p> : (
        <div className="rows">
          {data.map((c) => (
            <button key={c.id} type="button" className="row" style={{ cursor: 'pointer', width: '100%', textAlign: 'left', border: 0, background: 'none' }} onClick={() => onChoisir(c)}>
              <span><b style={{ color: 'var(--ink)' }}>{c.name}</b> · {c.sites} site{c.sites > 1 ? 's' : ''}</span>
              {c.status !== 'active' ? <Badge tone="t-red">Suspendue</Badge> : <span className="muted">Choisir ›</span>}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function ChoixSite({ compagnie, onChoisir }: { compagnie: CompagnieS; onChoisir: (s: SiteS) => void }) {
  const { data, isPending } = useQuery({ queryKey: ['support-sites', compagnie.id], queryFn: () => api<SiteS[]>('/api/support/sites', { query: { company: compagnie.id } }) });
  return (
    <section className="card">
      <h2>2. Site · {compagnie.name}</h2>
      {isPending ? <Chargement /> : !data?.length ? <p className="muted">Aucun site de cette compagnie ne vous est confié.</p> : (
        <div className="rows">
          {data.map((d) => (
            <div key={d.id} className="row" style={{ cursor: 'pointer' }} onClick={() => onChoisir(d)}>
              <span><b style={{ color: 'var(--ink)' }}>{d.name}</b>{d.city ? ` · ${d.city}` : ''}</span>
              <span style={{ display: 'flex', gap: 6 }}>
                {d.status !== 'active' ? <Badge tone="t-red">Suspendu</Badge> : null}
                <Link className="btn sm" to={`/support/diagnostic/${d.id}`} onClick={(e) => e.stopPropagation()}>Diagnostic</Link>
                <button type="button" className="btn sm pri" onClick={(e) => { e.stopPropagation(); onChoisir(d); }}>Choisir</button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ChoixUtilisateur({ site, onChoisir }: { site: SiteS; onChoisir: (u: UserS) => void }) {
  const [q, setQ] = useState('');
  const { data, isPending } = useQuery({ queryKey: ['support-users', site.id], queryFn: () => api<UserS[]>(`/api/support/sites/${site.id}/users`) });
  const filtre = q.trim().toLowerCase();
  const users = (data ?? []).filter((u) => !filtre || u.name.toLowerCase().includes(filtre) || (u.phone ?? '').includes(filtre));
  return (
    <section className="card">
      <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Nom ou téléphone" /></div>
      <h2>3. Utilisateur · {site.name}</h2>
      {isPending ? <Chargement /> : !users.length ? <p className="muted">Aucun utilisateur. La liste n'affiche jamais les comptes plateforme.</p> : (
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Nom</th><th>Rôle</th><th>Dernière connexion</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={`${u.id}${u.role}`}>
                  <td><b>{u.name}</b><div className="muted" style={{ fontSize: 12 }}>{u.phone}</div></td>
                  <td>{libelleRole(u.role)}{u.active === false ? <> <Badge tone="t-red">Suspendu</Badge></> : null}</td>
                  <td>{dateHeure(u.lastLoginAt)}</td>
                  <td><button type="button" className="btn sm pri" disabled={u.active === false} onClick={() => onChoisir(u)}>Se connecter en tant que</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Impersonner({ target, onClose }: { target: UserS; onClose: () => void }) {
  const { demarrerImpersonation } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const online = useOnline();
  const [reason, setMotif] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  const go = async () => {
    setErreur(null);
    try {
      const s = await api<ImpersonationSession>('/api/support/impersonations', { method: 'POST', body: { target: target.id, reason, entry: false, site: target.site.id } });
      await demarrerImpersonation(s);
      toast(`Vous êtes connecté en tant que ${s.targetName} (30 minutes).`);
      navigate(espaceDe(s.targetRole.split(',')), { replace: true });
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Impossible.');
    }
  };

  return (
    <Modal titre={`Se connecter en tant que ${target.name}`} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={!online || reason.trim().length < 5} onClick={() => go()}>Ouvrir son espace</AsyncButton></>}>
      <div className="form">
        <p className="muted">{target.site.name} · {libelleRole(target.role)}. Session de 30 minutes en lecture seule, tracée (motif, IP), visible par le propriétaire.</p>
        <Champ label="Motif (obligatoire : n° de ticket ou explication)"><input className="input" value={reason} onChange={(e) => setMotif(e.target.value)} /></Champ>
        {erreur ? <p className="err" role="alert">{erreur}</p> : null}
      </div>
    </Modal>
  );
}
