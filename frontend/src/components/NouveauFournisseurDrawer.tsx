import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Supplier } from '@/api/types';
import { AsyncButton } from '@/components/AsyncButton';
import { Drawer } from '@/components/Drawer';
import { TelephoneInput } from '@/components/TelephoneInput';
import { chiffres, preRemplir } from '@/components/NouveauClientDrawer';
import { Icon } from '@/theme/icons';
import { uuidv7 } from '@/lib/uuid';

export function fournisseurExistant(fournisseurs: Supplier[], phone: string): Supplier | undefined {
  const d = chiffres(phone);
  if (d.length < 8) return undefined;
  return fournisseurs.find((f) => chiffres(f.phone).slice(-8) === d.slice(-8));
}

/**
 * Panneau « Nouveau fournisseur » (gérant) : nom et téléphone obligatoires,
 * jours de livraison facultatifs, doublon de téléphone signalé pendant la saisie.
 * Le fournisseur est commun à tous les sites de la compagnie.
 */
export function NouveauFournisseurDrawer({
  open,
  onClose,
  fournisseurs,
  texte = '',
  enLigne,
  onCree,
  onChoisir,
}: {
  open: boolean;
  onClose: () => void;
  fournisseurs: Supplier[];
  texte?: string;
  enLigne: boolean;
  onCree: (fournisseur: Supplier) => void | Promise<void>;
  onChoisir?: (fournisseur: Supplier) => void;
}) {
  const [f, setF] = useState({ name: '', phone: '', deliveryDays: '' });
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const p = preRemplir(texte);
    setF({ name: p.name, phone: p.phone, deliveryDays: '' });
    setErreur(null);
  }, [open, texte]);

  const doublon = fournisseurExistant(fournisseurs, f.phone);
  const maj = (patch: Partial<typeof f>) => {
    setF({ ...f, ...patch });
    setErreur(null);
  };

  const creer = async () => {
    if (f.name.trim().length < 2) return setErreur('Le nom du fournisseur est obligatoire.');
    if (chiffres(f.phone).length < 8) return setErreur('Le téléphone est obligatoire.');
    if (doublon) return setErreur(`Ce numéro appartient déjà à ${doublon.name}.`);
    if (!enLigne) return setErreur('Connectez-vous pour créer un fournisseur.');
    try {
      const cree = await api<Supplier>('/api/suppliers', {
        method: 'POST',
        body: { id: uuidv7(), name: f.name.trim(), phone: f.phone, deliveryDays: f.deliveryDays.trim() || null },
      });
      await onCree(cree);
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError && e.violations.length ? e.violations.map((v) => v.message).join(' ') : messageErreur(e));
    }
  };

  return (
    <Drawer titre="Nouveau fournisseur" open={open} onClose={onClose} footer={<>
      <button type="button" className="btn" onClick={onClose}>Annuler</button>
      <AsyncButton type="button" className="btn pri" onClick={creer}><Icon name="check" />Enregistrer</AsyncButton>
    </>}>
      <div className="field"><label htmlFor="nf-nom">Nom du fournisseur *</label><input className="input" id="nf-nom" placeholder="Ex. Brasserie du Littoral" value={f.name} onChange={(e) => maj({ name: e.target.value })} /></div>
      <div className="field"><label htmlFor="nf-tel">Téléphone *</label><TelephoneInput id="nf-tel" value={f.phone} onChange={(v) => maj({ phone: v })} />
        <span className="hint">Le numéro sert à retrouver le fournisseur.</span></div>
      {doublon ? (
        <div className="banner warn">
          <Icon name="alert" />
          <span>Ce fournisseur existe déjà : <b>{doublon.name}</b>.</span>
          {onChoisir ? <button type="button" className="btn sm" onClick={() => { onChoisir(doublon); onClose(); }}>Le choisir</button> : null}
        </div>
      ) : null}
      <div className="field"><label htmlFor="nf-j">Jours de livraison</label><input className="input" id="nf-j" placeholder="Ex. lundi et jeudi" value={f.deliveryDays} onChange={(e) => maj({ deliveryDays: e.target.value })} /></div>
      <div className="banner info"><Icon name="info" /><span>Le fournisseur sera visible par tous les sites de la compagnie.</span></div>
      {erreur ? <div className="banner err" role="alert">{erreur}</div> : null}
    </Drawer>
  );
}
