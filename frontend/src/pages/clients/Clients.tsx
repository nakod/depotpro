import { useState } from 'react';
import { Icon } from '@/theme/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Customer, Hydra } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AmountInput } from '@/components/AmountInput';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { NouveauClientDrawer } from '@/components/NouveauClientDrawer';
import { StatCards } from '@/components/StatCards';
import { useToast } from '@/components/Toast';
import { fcfa, TYPES_CLIENT } from '@/lib/format';
import { uuidv7 } from '@/lib/uuid';
import { rafraichirReferentiel } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';

/**
 * Clients (maquette clients.html, lot 7) : ce que doit chaque client, jauge du
 * plafond, encaissement d'un paiement (caissier : caisse ouverte exigée par le
 * serveur), plafond modifiable par le gérant seulement, relance WhatsApp,
 * création (caissier : plafond 0).
 */
export type FiltreClient = 'tous' | 'doivent' | 'plafond';

export function partPlafond(c: Pick<Customer, 'moneyBalance' | 'creditLimit'>): number {
  return c.creditLimit > 0 ? Math.round((c.moneyBalance / c.creditLimit) * 100) : 0;
}

export function etatClient(c: Pick<Customer, 'moneyBalance' | 'creditLimit'>): [string, string] {
  if (c.moneyBalance > c.creditLimit) return ['Plafond dépassé', 't-red'];
  if (c.moneyBalance > c.creditLimit * 0.8) return ['Proche du plafond', 't-amber'];
  if (c.moneyBalance > 0) return ['À jour', 't-green'];
  return ['Ne doit rien', 't-grey'];
}

export function clientDansFiltre(c: Customer, f: FiltreClient): boolean {
  return f === 'tous' || (f === 'doivent' && c.moneyBalance > 0) || (f === 'plafond' && c.moneyBalance > c.creditLimit);
}

export function libelleType(c: Pick<Customer, 'type' | 'typeDetail'>): string {
  const t = TYPES_CLIENT[c.type] ?? c.type;
  return c.type === 'other' && c.typeDetail ? `${t} (${c.typeDetail})` : t;
}

/** Montant encaissé : jamais plus que ce que le client doit. */
export function verifierEncaissement(montant: number, doit: number): string | null {
  if (montant <= 0) return null;
  return montant > doit ? `Le montant dépasse ce que le client doit (${fcfa(doit)}).` : null;
}

const MODES: [string, string][] = [['cash', 'Espèces'], ['mtn_momo', 'MTN MoMo'], ['moov_money', 'Moov Money']];

export function Clients() {
  const { me, hasRole, lectureSeule } = useAuth();
  const gerant = hasRole('ROLE_MANAGER');
  const toast = useToast();
  const qc = useQueryClient();
  const online = useOnline();
  const [filtre, setFiltre] = useState<FiltreClient>('tous');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Customer | null>(null);
  const [montant, setMontant] = useState('');
  const [mode, setMode] = useState('cash');
  const [reference, setReference] = useState('');
  const [plafond, setPlafond] = useState('');
  const [nouveau, setNouveau] = useState(false);

  const { data, isPending, error } = useQuery({ queryKey: ['clients'], queryFn: () => api<Hydra<Customer>>('/api/customers', { query: { itemsPerPage: 500 } }) });
  const tous = data?.member ?? [];
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const liste = tous.filter((c) => clientDansFiltre(c, filtre) && (!q || n(`${c.name} ${c.district ?? ''} ${c.phone ?? ''}`).includes(n(q))));
  const groupe = (f: FiltreClient) => tous.filter((c) => clientDansFiltre(c, f));
  const recharger = async () => {
    await qc.invalidateQueries({ queryKey: ['clients'] });
    void rafraichirReferentiel(['clients']);
  };

  const ouvrir = (c: Customer) => {
    setDetail(c);
    setMontant('');
    setMode('cash');
    setReference('');
    setPlafond(String(c.creditLimit));
  };

  const enregistrer = async (c: Customer) => {
    const mt = parseInt(montant || '0', 10) || 0;
    const err = verifierEncaissement(mt, c.moneyBalance);
    if (err) return toast(err);
    if (mt > 0 && mode !== 'cash' && reference.trim().length < 4) return toast('Référence de la transaction : 4 caractères minimum.');
    const messages: string[] = [];
    try {
      if (mt > 0) {
        await api('/api/payments', { method: 'POST', body: { id: uuidv7(), customer: c['@id'], mode, amount: mt, externalReference: mode === 'cash' ? null : reference.trim(), occurredAt: new Date().toISOString() } });
        messages.push(`${fcfa(mt)} encaissés (${MODES.find(([k]) => k === mode)?.[1]})`);
      }
      const pl = parseInt(plafond || '0', 10);
      if (gerant && pl >= 0 && pl !== c.creditLimit) {
        await api(c['@id'], { method: 'PATCH', body: { creditLimit: pl, version: c.version } });
        messages.push(`plafond : ${fcfa(pl)}`);
      }
      toast(messages.length ? `${c.name} : ${messages.join(', ')}.` : 'Rien à enregistrer.');
      setDetail(null);
      await recharger();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  const relancer = async (c: Customer) => {
    try {
      await api(`${c['@id']}/reminders`, { method: 'POST', body: {} });
      toast(`Relance WhatsApp envoyée à ${c.name}.`);
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <ListPage<Customer>
        titre="Clients"
        sousTitre={`Ce que doit chaque maquis, bar ou boutique de ${me?.activeSite?.name ?? ''}`}
        action={<button type="button" className="btn pri big" disabled={lectureSeule} onClick={() => setNouveau(true)}><Icon name="plus" />Nouveau client</button>}
        stats={<StatCards actif={filtre} onChange={(k) => setFiltre(k as FiltreClient)} items={([['tous', 'Tous'], ['doivent', 'Doivent'], ['plafond', 'Plafond dépassé']] as [FiltreClient, string][])
          .map(([key, label]) => ({ key, label, count: groupe(key).length, value: fcfa(groupe(key).reduce((a, c) => a + c.moneyBalance, 0)) }))} />}
        toolbar={<div className="search"><input className="input" aria-label="Rechercher" placeholder="Nom, quartier ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        colonnes={[
          { titre: 'Client', rendu: (c) => <><span className="main-t">{c.name}</span><span className="sub-t">{libelleType(c)}{c.phone ? ` · ${c.phone}` : ''}</span></> },
          { titre: 'Quartier', rendu: (c) => c.district ?? '—' },
          { titre: 'Doit', num: true, rendu: (c) => <b>{fcfa(c.moneyBalance)}</b> },
          { titre: 'Plafond utilisé', rendu: (c) => {
            const pc = partPlafond(c);
            return <><span className={`gauge${pc > 100 ? ' over' : pc > 80 ? ' warn' : ''}`}><i style={{ width: `${Math.min(100, pc)}%` }} /></span><span className="sub-t">{pc} % de {fcfa(c.creditLimit)}</span></>;
          } },
          { titre: 'État', rendu: (c) => { const [l, t] = etatClient(c); return <span className={`badge ${t}`}>{l}</span>; } },
        ]}
        lignes={liste}
        onLigne={ouvrir}
        chargement={isPending}
        erreur={error}
        vide="Aucun client ne correspond."
      />
      <Drawer titre={detail?.name ?? 'Client'} open={!!detail} onClose={() => setDetail(null)} footer={detail ? <>
        {gerant ? <AsyncButton type="button" className="btn" disabled={lectureSeule || detail.moneyBalance <= 0} onClick={() => relancer(detail)}>Relancer</AsyncButton> : null}
        <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => enregistrer(detail)}>Enregistrer</AsyncButton>
      </> : undefined}>
        {detail ? <>
          <div className="rows">
            <div className="row"><span>Type</span><b>{libelleType(detail)}</b></div>
            <div className="row"><span>Téléphone</span><b>{detail.phone ?? '—'}</b></div>
            <div className="row"><span>Quartier</span><b>{detail.district ?? '—'}</b></div>
            <div className="row"><span>Plafond de crédit</span><b>{fcfa(detail.creditLimit)}</b></div>
            <div className="row total"><span>Doit</span><b>{fcfa(detail.moneyBalance)}</b></div>
          </div>
          {detail.moneyBalance > 0 ? (
            <div className="box">
              <div className="box-t"><b>Encaisser un paiement</b></div>
              <div className="grid2">
                <div className="field"><label htmlFor="d-mt">Montant reçu</label><AmountInput id="d-mt" label="Montant reçu" value={montant} onChange={setMontant} /></div>
                <div className="field"><label htmlFor="d-mo">Mode</label>
                  <select className="input" id="d-mo" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                </div>
              </div>
              {mode !== 'cash' ? <div className="field"><label htmlFor="d-ref">Référence de la transaction</label><input className="input" id="d-ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div> : null}
              <button type="button" className="btn" onClick={() => setMontant(String(detail.moneyBalance))}>Tout ce qu’il doit : {fcfa(detail.moneyBalance)}</button>
              {verifierEncaissement(parseInt(montant || '0', 10), detail.moneyBalance) ? <div className="banner err">{verifierEncaissement(parseInt(montant || '0', 10), detail.moneyBalance)}</div> : null}
            </div>
          ) : null}
          {gerant ? (
            <div className="field"><label htmlFor="d-pl">Plafond de crédit (FCFA)</label><input className="input" id="d-pl" inputMode="numeric" value={plafond} onChange={(e) => setPlafond(e.target.value.replace(/\D/g, ''))} /><span className="hint">Seul le gérant peut le changer.</span></div>
          ) : null}
        </> : null}
      </Drawer>
      <NouveauClientDrawer open={nouveau} onClose={() => setNouveau(false)} clients={tous} gerant={gerant} enLigne={online}
        onCree={async (c) => { toast(`${c.name} ajouté.`); await recharger(); }} />
    </>
  );
}
