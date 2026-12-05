import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Head } from '@/components/ui';
import { uuidv7 } from '@/lib/uuid';
import { enqueue } from '@/offline/queue';
import { useProduits } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/** Déclaration de casse (maquette stocks.html, mouvement « Casse »). */
/** Corps de la déclaration de casse : fiche du catalogue du site. */
export function payloadCasse(siteProduct: string, fullCrates: number, emptyCrates: number, reason: string, id = uuidv7(), occurredAt = new Date().toISOString()) {
  return { id, siteProduct, fullCrates, emptyCrates, reason, occurredAt };
}

export function Casse() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const produits = useProduits().items.filter((p) => p.active);
  const [product, setProduit] = useState('');
  const [fullCrates, setPleins] = useState(0);
  const [emptyCrates, setVides] = useState(0);
  const [reason, setMotif] = useState('');

  const declarer = async () => {
    const payload = payloadCasse(product, fullCrates, emptyCrates, reason);
    try {
      if (online) {
        try {
          await api('/api/breakages', { method: 'POST', body: payload });
          toast('Casse déclarée. Stock mis à jour.');
        } catch (e) {
          if (!(e instanceof ApiError) || !e.reseau) throw e;
          await enqueue('breakage.declare', payload);
          toast('Réseau coupé : casse gardée sur l’appareil.');
        }
      } else {
        await enqueue('breakage.declare', payload);
        toast('Hors ligne : casse enregistrée sur l’appareil.');
      }
      setPleins(0);
      setVides(0);
      setMotif('');
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Déclarer une casse" sousTitre="Casiers cassés au déchargement, au rangement ou à la livraison." />
      <section className="card form" style={{ maxWidth: 520 }}>
        <div className="field">
          <label htmlFor="p">Produit</label>
          <select id="p" className="input" value={product} onChange={(e) => setProduit(e.target.value)}>
            <option value="">— Choisir —</option>
            {produits.map((p) => <option key={p.id} value={p['@id']}>{p.name} · {p.format}</option>)}
          </select>
        </div>
        <div className="g2">
          <div className="field"><label htmlFor="pl">Casiers pleins cassés</label><input id="pl" className="input" type="number" min={0} value={fullCrates} onChange={(e) => setPleins(Math.max(0, parseInt(e.target.value, 10) || 0))} /></div>
          <div className="field"><label htmlFor="vi">Casiers vides cassés</label><input id="vi" className="input" type="number" min={0} value={emptyCrates} onChange={(e) => setVides(Math.max(0, parseInt(e.target.value, 10) || 0))} /></div>
        </div>
        <div className="field"><label htmlFor="m">Motif</label><input id="m" className="input" value={reason} placeholder="Ex. chute au déchargement" onChange={(e) => setMotif(e.target.value)} /></div>
        <AsyncButton type="button" className="btn pri" disabled={lectureSeule || !product || (!fullCrates && !emptyCrates) || !reason.trim()} onClick={() => declarer()}>Déclarer la casse</AsyncButton>
      </section>
    </>
  );
}
