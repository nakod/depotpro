import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import type { Subscription, Hydra } from '@/api/types';
import { AsyncButton } from '@/components/AsyncButton';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Chargement, ConfirmDialog, Head, Modal } from '@/components/ui';
import { date } from '@/lib/format';

export const PACKS = { essential: 'Essentiel', control: 'Contrôle', premium: 'Premium' } as const;
const STATUTS = { trial: 'Essai', active: 'Actif', suspended: 'Suspendu' } as const;
const TONS = { trial: 't-blue', active: 't-green', suspended: 't-red' } as const;

/** Modules de chaque pack : miroir de App\Enum\Plan::modules() (serveur). */
const MODULES_PACK: Record<Subscription['plan'], string[]> = {
  essential: ['sales', 'stock', 'customers', 'cash'],
  control: ['sales', 'stock', 'customers', 'cash', 'receipts', 'stock_counts', 'reports', 'alerts'],
  premium: ['sales', 'stock', 'customers', 'cash', 'receipts', 'stock_counts', 'reports', 'alerts', 'whatsapp', 'mobile_money'],
};
const MODULES: Record<string, string> = {
  sales: 'Ventes', stock: 'Stock', customers: 'Clients & crédits', cash: 'Caisse', receipts: 'Approvisionnement',
  stock_counts: 'Inventaires', reports: 'Rapports', alerts: 'Alertes', whatsapp: 'WhatsApp', mobile_money: 'Mobile Money',
};

/**
 * Abonnements des compagnies (pack, modules, sites autorisés, dates, statut).
 * Rien n'est enregistré sans le bouton « Enregistrer » de la fenêtre
 * « Modifier ». `?company=<id>` : ouvert depuis la ligne d'une compagnie.
 */
export function Abonnements() {
  const [params] = useSearchParams();
  const company = params.get('company');
  const [edition, setEdition] = useState<Subscription | null>(null);
  const qc = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: ['abonnements'], queryFn: () => api<Hydra<Subscription>>('/api/admin/subscriptions', { query: { itemsPerPage: 200 } }) });
  const lignes = (data?.member ?? []).filter((a) => !company || abonnementDe(a, company));
  return (
    <>
      <Head titre="Abonnements" sousTitre={company && lignes[0] ? `Compagnie ${lignes[0].companyName}` : 'Pack, modules et nombre de sites par compagnie'} />
      <section className="card">
        {isPending ? <Chargement /> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Compagnie</th><th>Pack</th><th>Modules</th><th className="num">Sites autorisés</th><th>Début</th><th>Fin</th><th>Statut</th><th /></tr></thead>
              <tbody>
                {lignes.map((a) => (
                  <tr key={a.id}>
                    <td><b>{a.companyName}</b></td>
                    <td>{PACKS[a.plan]}{a.modules ? <span className="muted"> · sur mesure</span> : null}</td>
                    <td style={{ fontSize: 12 }}>{a.activeModules.map((m) => MODULES[m] ?? m).join(', ')}</td>
                    <td className="num">{a.sitesAllowed === 0 ? 'Sans limite' : a.sitesAllowed}</td>
                    <td>{date(a.startsAt)}</td>
                    <td>{date(a.endsAt)}</td>
                    <td><Badge tone={TONS[a.status]}>{STATUTS[a.status]}</Badge></td>
                    <td><button type="button" className="btn sm" onClick={() => setEdition(a)}>Modifier</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {edition ? <EditerAbonnement abonnement={edition} onClose={() => setEdition(null)} onDone={() => qc.invalidateQueries({ queryKey: ['abonnements'] })} /> : null}
    </>
  );
}

const jour = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

/** La compagnie d'un abonnement est-elle celle-ci ? (IRI ou objet, comparés sur l'identifiant). */
export function abonnementDe(a: Subscription, companyId: string): boolean {
  const iri = typeof a.company === 'string' ? a.company : a.company?.['@id'] ?? '';
  return iri.endsWith(`/${companyId}`);
}

/** Fenêtre « Modifier l'abonnement » : tout s'envoie d'un coup, au clic sur Enregistrer. */
export function EditerAbonnement({ abonnement, onClose, onDone }: { abonnement: Subscription; onClose: () => void; onDone: () => unknown }) {
  const toast = useToast();
  const [f, setF] = useState({
    plan: abonnement.plan,
    surMesure: abonnement.modules !== null,
    modules: abonnement.modules ?? MODULES_PACK[abonnement.plan],
    sitesAllowed: abonnement.sitesAllowed,
    startsAt: jour(abonnement.startsAt),
    endsAt: jour(abonnement.endsAt),
    status: abonnement.status,
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmer, setConfirmer] = useState(false);

  const enregistrer = async () => {
    setErreur(null);
    try {
      await api(`/api/admin/subscriptions/${abonnement.id}`, {
        method: 'PATCH',
        body: {
          plan: f.plan,
          modules: f.surMesure ? f.modules : null,
          sitesAllowed: f.sitesAllowed,
          startsAt: f.startsAt || abonnement.startsAt,
          endsAt: f.endsAt || null,
          status: f.status,
        },
      });
      toast(`Abonnement de ${abonnement.companyName} enregistré.`);
      await onDone();
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : 'Erreur.');
      setConfirmer(false);
    }
  };
  const suspension = f.status === 'suspended' && abonnement.status !== 'suspended';
  const basculerModule = (m: string) => setF({ ...f, modules: f.modules.includes(m) ? f.modules.filter((x) => x !== m) : [...f.modules, m] });

  return (
    <>
      <Modal titre={`Abonnement · ${abonnement.companyName}`} large onClose={onClose}
        footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={f.surMesure && !f.modules.length} onClick={() => (suspension ? setConfirmer(true) : enregistrer())}>Enregistrer</AsyncButton></>}>
        <div className="form">
          <div className="g2">
            <Champ label="Pack">
              <select className="input" value={f.plan} onChange={(e) => { const plan = e.target.value as Subscription['plan']; setF({ ...f, plan, modules: f.surMesure ? f.modules : MODULES_PACK[plan] }); }}>
                {Object.entries(PACKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Champ>
            <Champ label="Statut">
              <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Subscription['status'] })}>
                {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Champ>
            <Champ label="Sites autorisés (0 = sans limite)">
              <input className="input" type="number" min={0} value={f.sitesAllowed} onChange={(e) => setF({ ...f, sitesAllowed: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
            </Champ>
            <span />
            <Champ label="Début"><input className="input" type="date" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Champ>
            <Champ label="Fin (vide = sans fin)"><input className="input" type="date" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Champ>
          </div>
          <label className="opt">
            <input type="checkbox" checked={f.surMesure} onChange={(e) => setF({ ...f, surMesure: e.target.checked, modules: e.target.checked ? f.modules : MODULES_PACK[f.plan] })} />
            <span><b>Modules sur mesure</b><small>Sinon, les modules du pack {PACKS[f.plan]}.</small></span>
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
            {Object.entries(MODULES).map(([k, v]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: f.surMesure ? 1 : 0.6 }}>
                <input type="checkbox" disabled={!f.surMesure} checked={(f.surMesure ? f.modules : MODULES_PACK[f.plan]).includes(k)} onChange={() => basculerModule(k)} />{v}
              </label>
            ))}
          </div>
          {erreur ? <p className="err" role="alert">{erreur}</p> : null}
        </div>
      </Modal>
      {confirmer ? (
        <ConfirmDialog titre="Suspendre l'abonnement" danger label="Suspendre"
          message={`Les modules de ${abonnement.companyName} seront bloqués pour tous ses sites jusqu'à la réactivation.`}
          onClose={() => setConfirmer(false)} onConfirm={() => enregistrer()} />
      ) : null}
    </>
  );
}
