import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Hydra, User } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { ReinitialiserCode } from '@/components/ReinitialiserCode';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Head, Modal } from '@/components/ui';
import { TelephoneInput } from '@/components/TelephoneInput';
import { dateHeure } from '@/lib/format';
import { afficherTelephone } from '@/lib/telephone';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

interface Compte extends User { roles: string[] }
interface Confie { '@id': string; id: string; user: string; site: string }
interface DepotA { '@id': string; id: string; name: string }

/**
 * Comptes plateforme (Support, Super-admin) et dépôts confiés à chaque Support ;
 * demandes de nouveau code de tous les comptes (un propriétaire qui a perdu
 * son code n'a que l'équipe DépôtPro pour le lui réinitialiser).
 */
export function Comptes() {
  const toast = useToast();
  const qc = useQueryClient();
  const [nouveau, setNouveau] = useState(false);
  const [reinit, setReinit] = useState<Compte | null>(null);
  const { me } = useAuth();
  const demandes = useQuery({ queryKey: ['demandes-code'], queryFn: () => api<Hydra<Compte>>('/api/admin/users', { query: { codeRequested: true, itemsPerPage: 200 } }) });
  const apresReinit = async () => {
    await qc.invalidateQueries({ queryKey: ['demandes-code'] });
    await qc.invalidateQueries({ queryKey: ['comptes'] });
  };
  const comptes = useQuery({ queryKey: ['comptes'], queryFn: () => api<Hydra<Compte>>('/api/admin/users', { query: { platform: true, itemsPerPage: 200 } }) });
  const confies = useQuery({ queryKey: ['confies'], queryFn: () => api<Hydra<Confie>>('/api/admin/support_assignments', { query: { itemsPerPage: 200 } }) });
  const sites = useQuery({ queryKey: ['depots-admin'], queryFn: () => api<Hydra<DepotA>>('/api/admin/sites', { query: { itemsPerPage: 200 } }) });
  const nomDepot = (iri: string) => sites.data?.member.find((d) => d['@id'] === iri)?.name ?? '?';

  const confier = async (support: Compte, site: string) => {
    try {
      await api('/api/admin/support_assignments', { method: 'POST', body: { user: support['@id'], site } });
      await qc.invalidateQueries({ queryKey: ['confies'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  const retirer = async (c: Confie) => {
    await api(c['@id'], { method: 'DELETE' });
    await qc.invalidateQueries({ queryKey: ['confies'] });
  };
  const basculer = async (c: Compte) => {
    try {
      await api(`/api/admin/users/${c.id}`, { method: 'PATCH', body: { active: !c.active } });
      await qc.invalidateQueries({ queryKey: ['comptes'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Comptes plateforme" sousTitre="Équipe DépôtPro : Support et Super-admin" actions={<button type="button" className="btn pri" onClick={() => setNouveau(true)}><Icon name="plus" />Nouveau compte</button>} />
      {(demandes.data?.member ?? []).length ? (
        <section className="card" style={{ marginBottom: 16 }}>
          <h2>Demandes de nouveau code</h2>
          <p className="sub">Comptes qui ont signalé un code perdu. Posez un code provisoire : la personne en choisira un nouveau à sa connexion.</p>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Nom</th><th>Téléphone / email</th><th>Demandé le</th><th /></tr></thead>
              <tbody>
                {(demandes.data?.member ?? []).map((c) => (
                  <tr key={c.id}>
                    <td><b>{c.fullName}</b> {c.platform ? <Badge tone="t-blue">Plateforme</Badge> : null}</td>
                    <td>{c.phone ? afficherTelephone(c.phone) : c.email}</td>
                    <td>{dateHeure(c.codeRequestedAt ?? null)}</td>
                    <td><button type="button" className="btn sm pri" onClick={() => setReinit(c)}>Réinitialiser le code</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <section className="card">
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Nom</th><th>Téléphone</th><th>Rôle</th><th>Dépôts confiés</th><th>Dernière connexion</th><th /></tr></thead>
            <tbody>
              {(comptes.data?.member ?? []).map((c) => {
                const support = !c.roles.includes('ROLE_SUPER_ADMIN');
                const siens = (confies.data?.member ?? []).filter((x) => x.user === c['@id']);
                return (
                  <tr key={c.id}>
                    <td><b>{c.fullName}</b> {c.active ? null : <Badge tone="t-red">Désactivé</Badge>}</td>
                    <td>{afficherTelephone(c.phone)}</td>
                    <td>{support ? 'Support' : 'Super-admin'}</td>
                    <td>
                      {support ? (
                        <div className="chips">
                          {siens.map((s) => <span key={s.id} className="badge t-blue">{nomDepot(s.site)} <AsyncButton type="button" style={{ border: 0, background: 'none', cursor: 'pointer' }} aria-label="Retirer" onClick={() => retirer(s)}>×</AsyncButton></span>)}
                          <select className="input" style={{ width: 160, minHeight: 30 }} value="" onChange={(e) => e.target.value && void confier(c, e.target.value)}>
                            <option value="">+ Confier un dépôt</option>
                            {(sites.data?.member ?? []).filter((d) => !siens.some((s) => s.site === d['@id'])).map((d) => <option key={d.id} value={d['@id']}>{d.name}</option>)}
                          </select>
                        </div>
                      ) : <span className="muted">Tous</span>}
                    </td>
                    <td>{dateHeure(c.lastLoginAt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{c.id !== me?.id ? <><button type="button" className="btn sm" onClick={() => setReinit(c)}>Mot de passe</button> </> : null}<AsyncButton type="button" className="btn sm" onClick={() => basculer(c)}>{c.active ? 'Désactiver' : 'Réactiver'}</AsyncButton></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {reinit ? <ReinitialiserCode target={reinit} path={`/api/admin/users/${reinit.id}`} onClose={() => setReinit(null)} onDone={apresReinit} /> : null}
      {nouveau ? <NouveauCompte onClose={() => setNouveau(false)} onDone={() => qc.invalidateQueries({ queryKey: ['comptes'] })} /> : null}
    </>
  );
}

function NouveauCompte({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [f, setF] = useState({ firstName: '', name: '', phone: '', email: '', plainPassword: '', role: 'ROLE_IMPERSONATOR' });
  const [erreur, setErreur] = useState<string | null>(null);
  const ok = async () => {
    try {
      const { role, ...rest } = f;
      await api('/api/admin/users', { method: 'POST', body: { ...rest, phone: rest.phone, email: rest.email || null, roles: [role] } });
      toast('Compte plateforme créé.');
      await onDone();
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Erreur.');
    }
  };
  return (
    <Modal titre="Nouveau compte plateforme" onClose={onClose} footer={<AsyncButton type="button" className="btn pri" disabled={!f.name || !f.phone || f.plainPassword.length < 8} onClick={() => ok()}>Créer</AsyncButton>}>
      <div className="g2">
        <Champ label="Prénom"><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Champ>
        <Champ label="Nom"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
        <Champ label="Téléphone (identifiant de connexion)" plein><TelephoneInput value={f.phone} onChange={(phone) => setF({ ...f, phone })} /></Champ>
        <Champ label="Email"><input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Champ>
        <Champ label="Mot de passe"><input className="input" value={f.plainPassword} onChange={(e) => setF({ ...f, plainPassword: e.target.value })} /></Champ>
        <Champ label="Rôle"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="ROLE_IMPERSONATOR">Support</option><option value="ROLE_SUPER_ADMIN">Super-admin</option></select></Champ>
      </div>
      {erreur ? <p className="err">{erreur}</p> : null}
    </Modal>
  );
}
