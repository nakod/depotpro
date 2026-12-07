import { useState } from 'react';
import { Drawer } from '@/components/Drawer';
import { fcfa } from '@/lib/format';
import { MAX_ATTENTE, type PanierAttente } from '@/offline/paniers';
import { time } from '@/lib/format';
import { Icon } from '@/theme/icons';

/**
 * Paniers mis de côté (point 26) : reprendre un panier, ou le supprimer
 * (confirmation en deux clics : la suppression est signalée au gérant).
 */
export function PaniersAttenteDrawer({
  open,
  onClose,
  liste,
  onReprendre,
  onSupprimer,
}: {
  open: boolean;
  onClose: () => void;
  liste: PanierAttente[];
  onReprendre: (id: string) => void;
  onSupprimer: (id: string) => void;
}) {
  const [aConfirmer, setAConfirmer] = useState<string | null>(null);
  return (
    <Drawer titre="Paniers en attente" open={open} onClose={() => { setAConfirmer(null); onClose(); }} footer={<button type="button" className="btn" onClick={onClose}>Fermer</button>}>
      <p className="sub" style={{ margin: 0 }}>Paniers mis de côté sur cet appareil. Ils ne réservent pas le stock : les quantités sont revérifiées à la reprise.</p>
      {liste.length ? (
        <div className="wait-list">
          {liste.map((p) => (
            <div className="wait-item" key={p.id}>
              <div className="wi-t">
                <b>{p.label}</b>
                <span>{p.n} casier(s) · {fcfa(p.total)} · de côté depuis {time(p.at)}</span>
              </div>
              <div className="wi-a">
                <button type="button" className="btn pri sm" onClick={() => onReprendre(p.id)}>
                  <Icon name="back" />
                  Reprendre
                </button>
                <button
                  type="button"
                  className={`btn sm${aConfirmer === p.id ? ' danger' : ''}`}
                  aria-label={`Supprimer le panier ${p.label}`}
                  title="Supprimer"
                  onClick={() => {
                    if (aConfirmer !== p.id) return setAConfirmer(p.id);
                    setAConfirmer(null);
                    onSupprimer(p.id);
                  }}
                >
                  {aConfirmer === p.id ? 'Confirmer' : <Icon name="trash" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="nores" style={{ padding: 14 }}>Aucun panier en attente.</p>
      )}
      <div className="banner info">
        <Icon name="info" />
        <span>Au plus {MAX_ATTENTE} paniers. Un panier supprimé sans vente est signalé au gérant.</span>
      </div>
    </Drawer>
  );
}
