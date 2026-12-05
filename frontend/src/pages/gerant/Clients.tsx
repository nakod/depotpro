import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Customer, Ecriture, Hydra } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Champ, Gauge, Head, Kpi, Modal, Recherche } from '@/components/ui';
import { date, fcfa, MODES_PAIEMENT, nb, TYPES_CLIENT } from '@/lib/format';
import { rafraichirReferentiel } from '@/offline/referentiel';
import { Icon } from '@/theme/icons';
import { EtatClient } from '../vente/SoldesClients';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Clients & crédits (maquette clients.html + app.js initClients) : liste,
 * fiche (dette, emballages dus, plafond, retard, historique), encaissement,
 * retour d'emballages, relance WhatsApp, création et plafond.
 */
export function Clients() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [cur, setCur] = useState<string | null>(null);
  const [modal, setModal] = useState<'pay' | 'emb' | 'nouveau' | 'modif' | null>(null);
  const liste = useQuery({ queryKey: ['clients', q], queryFn: () => api<Hydra<Customer>>('/api/customers', { query: { q: q || undefined, itemsPerPage: 200, 'order[moneyBalance]': 'desc' } }) });
  const clients = liste.data?.member ?? [];
  const c = clients.find((x) => x.id === cur) ?? clients[0];
  const ecritures = useQuery({
    queryKey: ['ecritures', c?.id],
    queryFn: () => api<Hydra<Ecriture>>(`/api/customers/${c!.id}/entries`, { query: { itemsPerPage: 15 } }),
    enabled: !!c,
  });
  const tot = clients.reduce((a, x) => ({ d: a.d + Math.max(0, x.moneyBalance), e: a.e + Math.max(0, x.crateBalance), r: a.r + (x.state !== 'a_jour' ? 1 : 0) }), { d: 0, e: 0, r: 0 });

  const recharger = async () => {
    await qc.invalidateQueries({ queryKey: ['clients'] });
    await qc.invalidateQueries({ queryKey: ['ecritures'] });
    void rafraichirReferentiel(['clients']);
  };

  const relancer = async () => {
    try {
      const r = await api<{ message: string }>(`/api/customers/${c!.id}/reminders`, { method: 'POST', body: {} });
      toast(`Relance envoyée : ${r.message}`);
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Clients & crédits" sousTitre="Dettes en argent et en emballages" actions={<button type="button" className="btn pri" disabled={lectureSeule} onClick={() => setModal('nouveau')}><Icon name="plus" />Nouveau client</button>} />
      <div className="g3">
        <Kpi label="Total des créances" icon="wallet" tone="t-red" value={fcfa(tot.d)} />
        <Kpi label="Emballages dus" icon="crate" tone="t-amber" value={`${nb(tot.e)} casiers`} />
        <Kpi label="Clients à risque" icon="alert" value={tot.r} note="Retard ou plafond dépassé" />
      </div>
      <div className="split">
        <section className="card">
          <div className="toolbar"><Recherche value={q} onChange={setQ} placeholder="Rechercher un client" /></div>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Client</th><th className="num">Doit</th><th className="num">Emballages</th><th>Plafond</th><th>État</th></tr></thead>
              <tbody>
                {clients.map((x) => (
                  <tr key={x.id} className={`click${x.id === c?.id ? ' sel' : ''}`} tabIndex={0} onClick={() => setCur(x.id)} onKeyDown={(e) => e.key === 'Enter' && setCur(x.id)}>
                    <td><b style={{ fontWeight: 600 }}>{x.name}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>{TYPES_CLIENT[x.type]} · {x.district}</div></td>
                    <td className="num"><b>{fcfa(x.moneyBalance)}</b></td>
                    <td className="num">{x.crateBalance ? `${x.crateBalance} casiers` : '—'}</td>
                    <td><Gauge pct={x.creditLimit ? (x.moneyBalance / x.creditLimit) * 100 : 0} color={x.moneyBalance > x.creditLimit ? 'var(--red)' : 'var(--green)'} /></td>
                    <td><EtatClient state={x.state} retard={x.daysLate} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {c ? (
          <section className="card detail">
            <h3>{c.name}</h3>
            <div className="meta">{TYPES_CLIENT[c.type]} · {c.district} · {c.phone}</div>
            <div className="mini">
              <div><span>Doit en argent</span><b>{fcfa(c.moneyBalance)}</b></div>
              <div><span>Emballages dus</span><b>{c.crateBalance} casiers</b></div>
              <div><span>Plafond de crédit</span><b>{fcfa(c.creditLimit)}</b></div>
              <div><span>Plus ancienne facture</span><b>{c.daysLate ? `${c.daysLate} jours` : 'À jour'}</b></div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn pri sm" disabled={lectureSeule} onClick={() => setModal('pay')}><Icon name="wallet" />Encaisser un paiement</button>
              <button type="button" className="btn sm" disabled={lectureSeule} onClick={() => setModal('emb')}><Icon name="crate" />Retour d'emballages</button>
              <AsyncButton type="button" className="btn sm" disabled={lectureSeule || !c.phone} onClick={() => relancer()}><Icon name="send" />Relancer (WhatsApp)</AsyncButton>
              <button type="button" className="btn sm" disabled={lectureSeule} onClick={() => setModal('modif')}><Icon name="gear" />Modifier</button>
            </div>
            <h2 style={{ fontSize: 15, margin: '22px 0 4px' }}>Derniers mouvements</h2>
            <div className="hist">
              {(ecritures.data?.member ?? []).map((e) => (
                <div key={e.id}>
                  <span>{date(e.date)} · {e.label}</span>
                  <b style={e.amount < 0 || e.crates < 0 ? { color: 'var(--green)' } : undefined}>
                    {e.amount ? `${e.amount > 0 ? '+' : '−'} ${fcfa(Math.abs(e.amount))}` : ''}
                    {e.crates ? ` ${e.crates > 0 ? '+' : '−'} ${Math.abs(e.crates)} emb.` : ''}
                  </b>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      {modal === 'pay' && c ? <Encaisser customer={c} onClose={() => setModal(null)} onDone={recharger} /> : null}
      {modal === 'emb' && c ? <RetourEmballages customer={c} onClose={() => setModal(null)} onDone={recharger} /> : null}
      {modal === 'nouveau' ? <FicheClient onClose={() => setModal(null)} onDone={recharger} /> : null}
      {modal === 'modif' && c ? <FicheClient customer={c} onClose={() => setModal(null)} onDone={recharger} /> : null}
    </>
  );
}

function Encaisser({ customer, onClose, onDone }: { customer: Customer; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [amount, setMontant] = useState(Math.max(0, customer.moneyBalance));
  const [mode, setMode] = useState('cash');
  const [ref, setRef] = useState('');
  const ok = async () => {
    try {
      await api('/api/payments', { method: 'POST', body: { customer: customer['@id'], mode, amount, externalReference: ref || null } });
      toast(`Paiement de ${fcfa(amount)} enregistré.`);
      await onDone();
      onClose();
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  return (
    <Modal titre={`Encaisser — ${customer.name}`} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={amount <= 0} onClick={() => ok()}>Encaisser</AsyncButton></>}>
      <div className="form">
        <Champ label="Montant (FCFA)"><input className="input" type="number" min={1} value={amount} onChange={(e) => setMontant(parseInt(e.target.value, 10) || 0)} /></Champ>
        <div className="seg">
          {['cash', 'mtn_momo', 'moov_money', 'bank_transfer'].map((m) => <button key={m} type="button" className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{MODES_PAIEMENT[m]}</button>)}
        </div>
        {mode !== 'cash' ? <Champ label="Référence de la transaction"><input className="input" value={ref} onChange={(e) => setRef(e.target.value)} /></Champ> : null}
      </div>
    </Modal>
  );
}

function RetourEmballages({ customer, onClose, onDone }: { customer: Customer; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [crates, setCasiers] = useState(Math.max(1, customer.crateBalance));
  const ok = async () => {
    try {
      await api(`/api/customers/${customer.id}/crate-returns`, { method: 'POST', body: { crates } });
      toast(`${crates} casier(s) vides reçus.`);
      await onDone();
      onClose();
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  return (
    <Modal titre={`Retour d'emballages — ${customer.name}`} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={crates <= 0} onClick={() => ok()}>Enregistrer</AsyncButton></>}>
      <Champ label="Casiers vides rendus"><input className="input" type="number" min={1} value={crates} onChange={(e) => setCasiers(parseInt(e.target.value, 10) || 0)} /></Champ>
    </Modal>
  );
}

export function FicheClient({ customer, onClose, onDone }: { customer?: Customer; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [f, setF] = useState({ name: customer?.name ?? '', type: customer?.type ?? 'maquis', district: customer?.district ?? '', phone: customer?.phone ?? '', creditLimit: customer?.creditLimit ?? 0 });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const ok = async () => {
    try {
      if (customer) await api(customer['@id'], { method: 'PATCH', body: { ...f, version: customer.version } });
      else await api('/api/customers', { method: 'POST', body: f });
      toast(customer ? 'Fiche mise à jour.' : 'Client créé.');
      await onDone();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.violations.length) setErreurs(e.fieldErrors());
      else toast(messageErreur(e));
    }
  };
  return (
    <Modal titre={customer ? `Modifier — ${customer.name}` : 'Nouveau client'} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" onClick={() => ok()}>Enregistrer</AsyncButton></>}>
      <div className="form">
        <Champ label="Nom" erreur={erreurs.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
        <div className="g2">
          <Champ label="Type"><select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{Object.entries(TYPES_CLIENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Champ>
          <Champ label="Quartier"><input className="input" value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} /></Champ>
          <Champ label="Téléphone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Champ>
          <Champ label="Plafond de crédit (FCFA)" erreur={erreurs.creditLimit}><input className="input" type="number" min={0} value={f.creditLimit} onChange={(e) => setF({ ...f, creditLimit: parseInt(e.target.value, 10) || 0 })} /></Champ>
        </div>
      </div>
    </Modal>
  );
}
