import { useEffect, useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { StockCount as InventaireApi } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { useToast } from '@/components/Toast';
import { Dot, Head } from '@/components/ui';
import { uuidv7 } from '@/lib/uuid';
import { cleBrouillon, ecrire, effacer, lire } from '@/offline/db';
import { enqueue } from '@/offline/queue';
import { useProduits } from '@/offline/referentiel';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Inventaire (maquette inventaire.html) en comptage À L'AVEUGLE : pleins et
 * vides comptés, sans jamais voir le stock théorique. Brouillon gardé sur
 * l'appareil ; envoi pour validation (en ligne) ou file d'envoi.
 */
type Saisie = Record<string, { fullCrates: string; emptyCrates: string }>;

/** Lignes de comptage : fiche du catalogue du site. */
export function lignesInventairePayload(
  produits: { id: string; '@id': string; deposit: boolean }[],
  saisie: Record<string, { fullCrates: string; emptyCrates: string }>,
) {
  return produits.map((p) => ({ siteProduct: p['@id'], quantity: parseInt(saisie[p.id]!.fullCrates, 10), emptyCrates: p.deposit ? parseInt(saisie[p.id]!.emptyCrates, 10) : null }));
}

export function StockCount() {
  const { me, lectureSeule } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const produits = useProduits().items.filter((p) => p.active);
  const [saisie, setSaisie] = useState<Saisie>({});
  const [comment, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const cle = cleBrouillon('inventaire', me?.phone ?? '');

  useEffect(() => {
    void lire<Saisie>(cle).then((d) => d && setSaisie(d));
  }, [cle]);
  useEffect(() => {
    void ecrire(cle, saisie);
  }, [cle, saisie]);

  const complets = produits.filter((p) => saisie[p.id]?.fullCrates !== undefined && saisie[p.id]?.fullCrates !== '' && (!p.deposit || (saisie[p.id]?.emptyCrates ?? '') !== ''));
  const maj = (id: string, champ: 'fullCrates' | 'emptyCrates', v: string) => setSaisie((s) => ({ ...s, [id]: { fullCrates: s[id]?.fullCrates ?? '', emptyCrates: s[id]?.emptyCrates ?? '', [champ]: v } }));

  const envoyer = async () => {
    setEnvoi(true);
    const payload = {
      id: uuidv7(),
      blind: true,
      comment: comment || null,
      lines: lignesInventairePayload(complets, saisie),
      occurredAt: new Date().toISOString(),
    };
    try {
      if (online) {
        try {
          const inv = await api<InventaireApi>('/api/stock_counts', { method: 'POST', body: payload });
          toast(`Inventaire ${inv.number} envoyé pour validation (${complets.length} produits).`);
        } catch (e) {
          if (!(e instanceof ApiError) || !e.reseau) throw e;
          await enqueue('stock_count.count', payload);
          toast('Réseau coupé : inventaire gardé sur l’appareil.');
        }
      } else {
        await enqueue('stock_count.count', payload);
        toast('Hors ligne : inventaire enregistré sur l’appareil.');
      }
      setSaisie({});
      setCommentaire('');
      await effacer(cle);
    } catch (e) {
      toast(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Head titre="Inventaire" sousTitre="Comptage à l'aveugle : saisissez ce que vous comptez, le stock théorique n'est pas affiché." />
      <section className="card">
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Produit</th><th className="num">Pleins comptés</th><th className="num">Vides comptés</th></tr></thead>
            <tbody>
              {produits.map((p) => (
                <tr key={p.id}>
                  <td><div className="prod"><Dot color={p.color} textColor={p.textColor} abbreviation={p.abbreviation} /><div><b>{p.name}</b><span>{p.format}</span></div></div></td>
                  <td className="num"><input className="input numin" type="number" min={0} inputMode="numeric" aria-label={`Pleins comptés ${p.name}`} value={saisie[p.id]?.fullCrates ?? ''} onChange={(e) => maj(p.id, 'fullCrates', e.target.value)} /></td>
                  <td className="num">
                    {p.deposit ? (
                      <input className="input numin" type="number" min={0} inputMode="numeric" aria-label={`Vides comptés ${p.name}`} value={saisie[p.id]?.emptyCrates ?? ''} onChange={(e) => maj(p.id, 'emptyCrates', e.target.value)} />
                    ) : (
                      <span className="muted">Non consigné</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="toolbar" style={{ marginTop: 14 }}>
          <input className="input" style={{ maxWidth: 420 }} placeholder="Commentaire (facultatif)" value={comment} onChange={(e) => setCommentaire(e.target.value)} />
          <span className="muted">{complets.length} / {produits.length} produits comptés</span>
          <AsyncButton type="button" className="btn pri" disabled={!complets.length || envoi || lectureSeule} onClick={() => envoyer()}>Envoyer pour validation</AsyncButton>
        </div>
      </section>
    </>
  );
}
