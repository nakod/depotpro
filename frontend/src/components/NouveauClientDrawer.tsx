import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Customer } from '@/api/types';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { TelephoneInput } from '@/components/TelephoneInput';
import { TYPES_CLIENT } from '@/lib/format';
import { composer, PAYS_PAR_DEFAUT, PAYS_REFERENCE } from '@/lib/telephone';
import { uuidv7 } from '@/lib/uuid';
import { enqueue } from '@/offline/queue';

/**
 * Panneau « Nouveau client » (points 6 et 17), commun à la vente et à la page
 * Clients : Nom *, Téléphone * (indicatif du pays), Type (dont « Autre » et sa
 * précision), Quartier ; plafond saisi par le gérant, 0 pour le caissier.
 * Doublon de téléphone signalé pendant la saisie (le serveur le refuse aussi).
 * Hors ligne : création mise en file d'envoi (doublon signalé au gérant à la synchro).
 */
export function chiffres(s: string | null | undefined): string {
  return (s ?? '').replace(/\D/g, '');
}

export function clientExistant(clients: Customer[], phone: string): Customer | undefined {
  const d = chiffres(phone);
  if (d.length < 8) return undefined;
  return clients.find((c) => chiffres(c.phone) === d);
}

/** Texte tapé dans la recherche : un téléphone pré-remplit le téléphone, sinon le nom. */
export function preRemplir(texte: string): { name: string; phone: string } {
  const t = texte.trim();
  if (/^[+\d\s.\-]{6,}$/.test(t)) {
    if (t.startsWith('+')) return { name: '', phone: `+${chiffres(t)}` };
    const pays = PAYS_REFERENCE.find((p) => p.iso === PAYS_PAR_DEFAUT)!;
    return { name: '', phone: composer(pays, t) };
  }
  return { name: t, phone: '' };
}

export function NouveauClientDrawer({
  open,
  onClose,
  clients,
  texte = '',
  gerant,
  enLigne,
  onCree,
  onChoisir,
}: {
  open: boolean;
  onClose: () => void;
  clients: Customer[];
  texte?: string;
  gerant: boolean;
  enLigne: boolean;
  onCree: (client: Customer) => void | Promise<void>;
  onChoisir?: (client: Customer) => void;
}) {
  const [f, setF] = useState({ name: '', phone: '', type: 'maquis', typeDetail: '', district: '', creditLimit: '0' });
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const p = preRemplir(texte);
    setF({ name: p.name, phone: p.phone, type: 'maquis', typeDetail: '', district: '', creditLimit: '0' });
    setErreur(null);
  }, [open, texte]);

  const doublon = clientExistant(clients, f.phone);
  const maj = (patch: Partial<typeof f>) => {
    setF({ ...f, ...patch });
    setErreur(null);
  };

  const creer = async () => {
    if (!f.name.trim()) return setErreur('Le nom est obligatoire.');
    if (chiffres(f.phone).length < 8) return setErreur('Le téléphone est obligatoire.');
    if (doublon) return setErreur(`Ce client existe déjà : ${doublon.name}.`);
    const body = {
      id: uuidv7(),
      name: f.name.trim(),
      phone: f.phone,
      type: f.type,
      typeDetail: f.type === 'other' ? f.typeDetail.trim() || null : null,
      district: f.district.trim() || null,
      creditLimit: gerant ? parseInt(f.creditLimit, 10) || 0 : 0,
    };
    try {
      let client: Customer;
      if (enLigne) {
        client = await api<Customer>('/api/customers', { method: 'POST', body });
      } else {
        await enqueue('customer.create', body);
        client = { ...body, '@id': `/api/customers/${body.id}`, moneyBalance: 0, crateBalance: 0, oldestDebtAt: null, daysLate: 0, state: 'a_jour', availableCredit: body.creditLimit, version: 1, deletedAt: null, updated: new Date().toISOString() } as Customer;
      }
      await onCree(client);
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError && e.violations.length ? e.violations.map((v) => v.message).join(' ') : messageErreur(e));
    }
  };

  return (
    <Drawer titre="Nouveau client" open={open} onClose={onClose} footer={<>
      <button type="button" className="btn" onClick={onClose}>Annuler</button>
      <AsyncButton type="button" className="btn pri" onClick={creer}>Créer</AsyncButton>
    </>}>
      <div className="field"><label htmlFor="nc-nom">Nom *</label><input className="input" id="nc-nom" placeholder="Ex. Maquis La Paillote" value={f.name} onChange={(e) => maj({ name: e.target.value })} /></div>
      <div className="field"><label htmlFor="nc-tel">Téléphone *</label><TelephoneInput id="nc-tel" value={f.phone} onChange={(v) => maj({ phone: v })} /></div>
      {doublon ? (
        <div className="banner warn">
          <span>Ce client existe déjà : <b>{doublon.name}</b>.</span>
          {onChoisir ? <button type="button" className="btn sm" onClick={() => { onChoisir(doublon); onClose(); }}>Le choisir</button> : null}
        </div>
      ) : null}
      <div className="grid2">
        <div className="field"><label htmlFor="nc-type">Type</label>
          <select className="input" id="nc-type" value={f.type} onChange={(e) => maj({ type: e.target.value })}>
            {Object.entries(TYPES_CLIENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="nc-q">Quartier</label><input className="input" id="nc-q" value={f.district} onChange={(e) => maj({ district: e.target.value })} /></div>
      </div>
      {f.type === 'other' ? <div className="field"><label htmlFor="nc-pr">Précisez</label><input className="input" id="nc-pr" placeholder="Ex. Cantine scolaire" value={f.typeDetail} onChange={(e) => maj({ typeDetail: e.target.value })} /></div> : null}
      {gerant
        ? <div className="field"><label htmlFor="nc-pl">Plafond de crédit (FCFA)</label><input className="input" id="nc-pl" inputMode="numeric" value={f.creditLimit} onChange={(e) => maj({ creditLimit: e.target.value.replace(/\D/g, '') })} /></div>
        : <div className="banner info">Un client créé par le caissier n’a pas de crédit : le gérant fixera son plafond.</div>}
      {erreur ? <div className="banner err" role="alert">{erreur}</div> : null}
    </Drawer>
  );
}
