import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Hydra, Supplier } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AmountInput } from '@/components/AmountInput';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { ListPage } from '@/components/ListPage';
import { NouveauFournisseurDrawer } from '@/components/NouveauFournisseurDrawer';
import { StatCards } from '@/components/StatCards';
import { TelephoneInput } from '@/components/TelephoneInput';
import { useToast } from '@/components/Toast';
import { fcfa } from '@/lib/format';
import { useOnline } from '@/offline/useOnline';
import { Icon } from '@/theme/icons';

/**
 * Fournisseurs (point 17) : liste commune à la compagnie, ce que le site leur
 * doit, création, modification (nom, téléphone, jours de livraison) et
 * règlement d'une dette hors achat. Réservé au gérant et plus.
 */
export type FiltreFournisseur = 'tous' | 'dus';

export function fournisseurDansFiltre(f: Pick<Supplier, 'balance'>, filtre: FiltreFournisseur): boolean {
  return filtre === 'tous' || (f.balance ?? 0) > 0;
}

export function verifierReglement(montant: number, du: number): string | null {
  if (montant <= 0) return null;
  return montant > du ? `Le montant dépasse ce que vous devez (${fcfa(du)}).` : null;
}

const MODES: [string, string][] = [['cash', 'Espèces'], ['mtn_momo', 'MTN MoMo'], ['moov_money', 'Moov Money'], ['bank_transfer', 'Virement']];

export function Fournisseurs() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const online = useOnline();
  const [filtre, setFiltre] = useState<FiltreFournisseur>('tous');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<Supplier | null>(null);
  const [nouveau, setNouveau] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', deliveryDays: '' });
  const [montant, setMontant] = useState('');
  const [mode, setMode] = useState('cash');
  const [reference, setReference] = useState('');

  const { data, isPending, error } = useQuery({ queryKey: ['fournisseurs'], queryFn: () => api<Hydra<Supplier>>('/api/suppliers', { query: { itemsPerPage: 500 } }) });
  const tous = data?.member ?? [];
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const liste = tous.filter((x) => fournisseurDansFiltre(x, filtre) && (!q || n(`${x.name} ${x.phone ?? ''} ${x.deliveryDays ?? ''}`).includes(n(q))));
  const groupe = (k: FiltreFournisseur) => tous.filter((x) => fournisseurDansFiltre(x, k));
  const recharger = async () => {
    await qc.invalidateQueries({ queryKey: ['fournisseurs'] });
    await qc.invalidateQueries({ queryKey: ['fournisseurs-achat'] });
  };

  const ouvrir = (x: Supplier) => {
    setDetail(x);
    setF({ name: x.name, phone: x.phone ?? '', deliveryDays: x.deliveryDays ?? '' });
    setMontant('');
    setMode('cash');
    setReference('');
  };

  const enregistrer = async (x: Supplier) => {
    const mt = parseInt(montant || '0', 10) || 0;
    const du = x.balance ?? 0;
    const err = verifierReglement(mt, du);
    if (err) return toast(err);
    if (mt > 0 && mode !== 'cash' && reference.trim().length < 4) return toast('Référence de la transaction : 4 caractères minimum.');
    if (f.name.trim().length < 2) return toast('Le nom est obligatoire.');
    const messages: string[] = [];
    try {
      const change = f.name.trim() !== x.name || (f.phone || null) !== (x.phone ?? null) || (f.deliveryDays.trim() || null) !== (x.deliveryDays ?? null);
      if (change) {
        await api(x['@id'], { method: 'PATCH', body: { name: f.name.trim(), phone: f.phone || null, deliveryDays: f.deliveryDays.trim() || null } });
        messages.push('fiche modifiée');
      }
      if (mt > 0) {
        await api('/api/supplier_payments', { method: 'POST', body: { supplier: x['@id'], mode, amount: mt, externalReference: mode === 'cash' ? null : reference.trim() } });
        messages.push(`${fcfa(mt)} réglés (${MODES.find(([k]) => k === mode)?.[1]})`);
      }
      toast(messages.length ? `${f.name.trim()} : ${messages.join(', ')}.` : 'Rien à enregistrer.');
      setDetail(null);
      await recharger();
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <ListPage<Supplier>
        titre="Fournisseurs"
        sousTitre={`Ce que ${me?.activeSite?.name ?? 'le site'} doit à ses fournisseurs`}
        action={<button type="button" className="btn pri big" disabled={lectureSeule} onClick={() => setNouveau(true)}><Icon name="plus" />Nouveau fournisseur</button>}
        stats={<StatCards actif={filtre} onChange={(k) => setFiltre(k as FiltreFournisseur)} items={([['tous', 'Tous'], ['dus', 'Dû']] as [FiltreFournisseur, string][])
          .map(([key, label]) => ({ key, label, count: groupe(key).length, value: fcfa(groupe(key).reduce((a, x) => a + (x.balance ?? 0), 0)) }))} />}
        toolbar={<div className="search"><Icon name="search" /><input className="input" aria-label="Rechercher" placeholder="Nom ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
        colonnes={[
          { titre: 'Fournisseur', rendu: (x) => <><span className="main-t">{x.name}</span><span className="sub-t">{x.phone ?? '—'}</span></> },
          { titre: 'Livraison', rendu: (x) => x.deliveryDays ?? '—' },
          { titre: 'Dû', num: true, rendu: (x) => <b>{fcfa(x.balance ?? 0)}</b> },
          { titre: 'État', rendu: (x) => (x.balance ?? 0) > 0 ? <span className="badge t-amber">À payer</span> : <span className="badge t-green">À jour</span> },
        ]}
        lignes={liste}
        onLigne={ouvrir}
        chargement={isPending}
        erreur={error}
        vide="Aucun fournisseur ne correspond."
      />
      <Drawer titre={detail?.name ?? 'Fournisseur'} open={!!detail} onClose={() => setDetail(null)} footer={detail ? <>
        <button type="button" className="btn" onClick={() => setDetail(null)}>Annuler</button>
        <AsyncButton type="button" className="btn pri" disabled={lectureSeule} onClick={() => enregistrer(detail)}><Icon name="check" />Enregistrer</AsyncButton>
      </> : undefined}>
        {detail ? <>
          <div className="rows">
            <div className="row total"><span>Dû par {me?.activeSite?.name ?? 'le site'}</span><b>{fcfa(detail.balance ?? 0)}</b></div>
          </div>
          <div className="field"><label htmlFor="f-nom">Nom *</label><input className="input" id="f-nom" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="f-tel">Téléphone</label><TelephoneInput id="f-tel" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} /></div>
          <div className="field"><label htmlFor="f-j">Jours de livraison</label><input className="input" id="f-j" placeholder="Ex. lundi et jeudi" value={f.deliveryDays} onChange={(e) => setF({ ...f, deliveryDays: e.target.value })} /></div>
          {(detail.balance ?? 0) > 0 ? (
            <div className="box">
              <div className="box-t"><b>Régler une dette</b></div>
              <div className="grid2">
                <div className="field"><label htmlFor="f-mt">Montant payé</label><AmountInput id="f-mt" label="Montant payé" value={montant} onChange={setMontant} /></div>
                <div className="field"><label htmlFor="f-mo">Mode</label>
                  <select className="input" id="f-mo" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                </div>
              </div>
              {mode !== 'cash' ? <div className="field"><label htmlFor="f-ref">Référence de la transaction</label><input className="input" id="f-ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div> : null}
              <button type="button" className="btn" onClick={() => setMontant(String(detail.balance ?? 0))}>Tout ce que je dois : {fcfa(detail.balance ?? 0)}</button>
              {verifierReglement(parseInt(montant || '0', 10), detail.balance ?? 0) ? <div className="banner err">{verifierReglement(parseInt(montant || '0', 10), detail.balance ?? 0)}</div> : null}
            </div>
          ) : null}
          <div className="banner info"><Icon name="info" /><span>Le fournisseur est commun à tous les sites de la compagnie ; la dette affichée est celle de ce site.</span></div>
        </> : null}
      </Drawer>
      <NouveauFournisseurDrawer open={nouveau} onClose={() => setNouveau(false)} fournisseurs={tous} enLigne={online}
        onCree={async (x) => { toast(`${x.name} ajouté.`); await recharger(); }} />
    </>
  );
}
