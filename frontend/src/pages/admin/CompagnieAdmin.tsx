import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Company, Hydra, Site } from '@/api/types';
import { MenuActions } from '@/components/MenuActions';
import { useToast } from '@/components/Toast';
import { Badge, Chargement, ConfirmDialog, Erreur, Head } from '@/components/ui';
import { date, fcfa } from '@/lib/format';
import { afficherTelephone, drapeau } from '@/lib/telephone';
import { TableauDeBord } from '@/pages/gerant/TableauDeBord';
import { AbonnementDe, COMPAGNIES, NouveauSite, SITES, useAbonnement, useRafraichirAdmin } from './Depots';
import { PACKS } from './Abonnements';

type SiteAdmin = Site & { company: string | { '@id': string }; created?: string };

function useCompagnie(id: string) {
  return useQuery({ queryKey: ['admin-company', id], queryFn: () => api<Company>(`${COMPAGNIES}/${id}`) });
}

/** Sites d'une compagnie (liste des sites du Super-admin, filtrée sur la compagnie). */
function useSitesDe(id: string) {
  const q = useQuery({ queryKey: ['admin-sites-all'], queryFn: () => api<Hydra<SiteAdmin>>(SITES, { query: { itemsPerPage: 1000 } }) });
  const sites = (q.data?.member ?? []).filter((s) => {
    const iri = typeof s.company === 'string' ? s.company : s.company?.['@id'];
    return !!iri && iri.endsWith(`/${id}`);
  });
  return { ...q, sites };
}

/**
 * Super-admin : une compagnie et ses sites. Pour accéder à un site, on passe
 * par sa compagnie : récapitulatif (consultation), diagnostic, suspension.
 */
export function CompagnieAdmin() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const rafraichir = useRafraichirAdmin();
  const compagnie = useCompagnie(id);
  const { sites, isPending } = useSitesDe(id);
  const abonnement = useAbonnement(id);
  const [ajout, setAjout] = useState(false);
  const [abo, setAbo] = useState(false);
  const [suspendre, setSuspendre] = useState<{ path: string; nom: string; message: string } | null>(null);

  const basculer = async (path: string, nom: string, actif: boolean) => {
    try {
      await api(path, { method: 'PATCH', body: { status: actif ? 'suspended' : 'active' } });
      toast(actif ? `${nom} suspendu(e).` : `${nom} réactivé(e).`);
      await rafraichir();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  if (compagnie.isPending) return <Chargement />;
  if (compagnie.error || !compagnie.data) return <Erreur erreur={compagnie.error} />;
  const c = compagnie.data;
  const limite = abonnement ? (abonnement.sitesAllowed === 0 ? 'sans limite' : `${sites.length} / ${abonnement.sitesAllowed}`) : '…';

  return (
    <>
      <Head
        titre={c.name}
        sousTitre={<><Link to="/admin">Compagnies</Link> › {c.name}</>}
        actions={
          <MenuActions actions={[
            { label: 'Récapitulatif (tous les sites)', onClick: () => navigate(`/admin/compagnies/${id}/recap`) },
            { label: 'Abonnement', onClick: () => setAbo(true) },
            { label: 'Ajouter un site', onClick: () => setAjout(true) },
            c.status === 'active'
              ? { label: 'Suspendre la compagnie', danger: true, onClick: () => setSuspendre({ path: `${COMPAGNIES}/${id}`, nom: c.name, message: `${c.name} et tous ses sites ne pourront plus travailler jusqu'à la réactivation.` }) }
              : { label: 'Réactiver la compagnie', onClick: () => basculer(`${COMPAGNIES}/${id}`, c.name, false) },
          ]} />
        }
      />
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="g2" style={{ gap: '6px 24px' }}>
          <div><span className="muted">Statut</span> · {c.status === 'active' ? <Badge tone="t-green">Active</Badge> : <Badge tone="t-red">Suspendue</Badge>}</div>
          <div><span className="muted">Abonnement</span> · {abonnement ? <>{PACKS[abonnement.plan]} · {abonnement.status === 'trial' ? 'Essai' : abonnement.status === 'active' ? 'Actif' : 'Suspendu'}{abonnement.endsAt ? ` jusqu'au ${date(abonnement.endsAt)}` : ''}</> : '…'}</div>
          <div><span className="muted">Téléphone</span> · {afficherTelephone(c.phone)}</div>
          <div><span className="muted">Email</span> · {c.email ?? '—'}</div>
          <div><span className="muted">IFU / RCCM</span> · {c.legalId ?? '—'} / {c.tradeRegister ?? '—'}</div>
          <div><span className="muted">Sites</span> · {limite}</div>
        </div>
      </section>
      <section className="card">
        <div className="card-h"><div><h2>Sites</h2><p className="sub">Choisissez un site pour consulter son récapitulatif ou son diagnostic.</p></div>
          <button type="button" className="btn sm" onClick={() => setAjout(true)}>Ajouter un site</button></div>
        {isPending ? <Chargement /> : !sites.length ? <div className="empty">Aucun site.</div> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Site</th><th>Ville</th><th>Téléphone</th><th>Pays</th><th className="num">Consigne</th><th>Statut</th><th /></tr></thead>
              <tbody>
                {sites.map((d) => (
                  <tr key={d.id} className="cliquable" onClick={() => navigate(`/admin/compagnies/${id}/recap?site=${d.id}`)}>
                    <td><b>{d.name}</b></td>
                    <td>{d.city ?? '—'}</td>
                    <td>{afficherTelephone(d.phone)}</td>
                    <td>{d.countryIso ? `${drapeau(d.countryIso)} ${d.countryIso}` : '—'}</td>
                    <td className="num">{fcfa(d.crateDeposit)}</td>
                    <td>{d.status === 'active' ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Suspendu</Badge>}</td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <MenuActions actions={[
                          { label: 'Récapitulatif', onClick: () => navigate(`/admin/compagnies/${id}/recap?site=${d.id}`) },
                          { label: 'Diagnostic', onClick: () => navigate(`/admin/diagnostic/${d.id}`) },
                          d.status === 'active'
                            ? { label: 'Suspendre le site', danger: true, onClick: () => setSuspendre({ path: `${SITES}/${d.id}`, nom: d.name, message: `${d.name} ne pourra plus travailler jusqu'à la réactivation.` }) }
                            : { label: 'Réactiver le site', onClick: () => basculer(`${SITES}/${d.id}`, d.name, false) },
                        ]} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {ajout ? <NouveauSite company={c} onClose={() => setAjout(false)} onDone={rafraichir} /> : null}
      {abo ? <AbonnementDe company={c} onClose={() => setAbo(false)} onDone={rafraichir} /> : null}
      {suspendre ? (
        <ConfirmDialog titre={`Suspendre ${suspendre.nom}`} danger label="Suspendre" message={suspendre.message}
          onClose={() => setSuspendre(null)} onConfirm={async () => { await basculer(suspendre.path, suspendre.nom, true); setSuspendre(null); }} />
      ) : null}
    </>
  );
}

/**
 * Récapitulatif d'une compagnie (tous ses sites) ou d'un de ses sites, en
 * CONSULTATION seule : l'API refuse toute écriture d'un rôle plateforme.
 */
export function RecapCompagnie() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const site = params.get('site') ?? '';
  const compagnie = useCompagnie(id);
  const { sites } = useSitesDe(id);
  const nom = compagnie.data?.name ?? '…';
  const choisi = sites.find((s) => s.id === site);
  const actions = (
    <>
      <Link className="btn" to={`/admin/compagnies/${id}`}>Retour à la compagnie</Link>
      {sites.length > 1 ? (
        <select className="input" style={{ width: 220 }} aria-label="Site" value={site} onChange={(e) => setParams(e.target.value ? { site: e.target.value } : {})}>
          <option value="">Tous les sites</option>
          {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      ) : null}
    </>
  );
  return <TableauDeBord company={id} siteConsulte={site} titre={`Récap · ${nom}${choisi ? ` · ${choisi.name}` : ''}`} actions={actions} />;
}
