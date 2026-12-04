import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Device, Hydra } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { identifiantAppareil } from '@/auth/device';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Head, Modal } from '@/components/ui';
import { dateHeure } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

/** Appareils du dépôt : enregistrement (préfixe de ticket), désactivation, état de synchro. */
export function Appareils() {
  const { lectureSeule } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['devices'], queryFn: () => api<Hydra<Device>>('/api/devices') });
  const [form, setForm] = useState(false);
  const [label, setLibelle] = useState('');
  const [prefixe, setPrefixe] = useState('');
  const [synchro, setSynchro] = useState<Device | null>(null);
  const ici = identifiantAppareil();
  const dejaEnregistre = data?.member.some((a) => a.id === ici);
  const state = useQuery({ queryKey: ['synchro', synchro?.id], queryFn: () => api<{ lastSyncAt: string | null; receivedOperations: number; problems: { id: string; type: string; status: string; message: string | null; receivedAt: string }[] }>(`/api/devices/${synchro!.id}/sync`), enabled: !!synchro });

  const enregistrer = async () => {
    try {
      await api('/api/devices', { method: 'POST', body: { identifier: ici, label, ticketPrefix: prefixe } });
      toast('Appareil enregistré : reconnectez-vous sur cet appareil pour activer le préfixe de ticket.');
      setForm(false);
      await qc.invalidateQueries({ queryKey: ['devices'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  const basculer = async (a: Device) => {
    try {
      await api(a['@id'], { method: 'PATCH', body: { active: !a.active } });
      toast(a.active ? 'Appareil désactivé : il ne peut plus se connecter ni synchroniser.' : 'Appareil réactivé.');
      await qc.invalidateQueries({ queryKey: ['devices'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head titre="Appareils" sousTitre="Caisses et tablettes du dépôt" actions={!dejaEnregistre ? <button type="button" className="btn pri" disabled={lectureSeule} onClick={() => setForm(true)}>Enregistrer cet appareil</button> : <Badge tone="t-green">Cet appareil est enregistré</Badge>} />
      <section className="card">
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Appareil</th><th>Préfixe</th><th className="num">Dernier ticket</th><th>Dernière synchro</th><th>État</th><th /></tr></thead>
            <tbody>
              {(data?.member ?? []).map((a) => (
                <tr key={a.id}>
                  <td><b>{a.label}</b>{a.id === ici ? <span className="muted"> (cet appareil)</span> : null}</td>
                  <td>{a.ticketPrefix}</td>
                  <td className="num">{a.lastTicketCounter}</td>
                  <td>{dateHeure(a.lastSyncAt)}</td>
                  <td>{a.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Désactivé</Badge>}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn sm" onClick={() => setSynchro(a)}>Synchro</button>
                    {!lectureSeule ? <AsyncButton type="button" className="btn sm" onClick={() => basculer(a)}>{a.active ? 'Désactiver' : 'Réactiver'}</AsyncButton> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {form ? (
        <Modal titre="Enregistrer cet appareil" onClose={() => setForm(false)} footer={<AsyncButton type="button" className="btn pri" disabled={!label || !prefixe} onClick={() => enregistrer()}>Enregistrer</AsyncButton>}>
          <div className="form">
            <Champ label="Libellé"><input className="input" placeholder="Caisse 2" value={label} onChange={(e) => setLibelle(e.target.value)} /></Champ>
            <Champ label="Préfixe des tickets (1 à 4 caractères)"><input className="input" placeholder="C2" maxLength={4} value={prefixe} onChange={(e) => setPrefixe(e.target.value.toUpperCase())} /></Champ>
            <p className="muted" style={{ fontSize: 12 }}>Identifiant : {ici}</p>
          </div>
        </Modal>
      ) : null}
      {synchro ? (
        <Modal titre={`Synchronisation — ${synchro.label}`} onClose={() => setSynchro(null)}>
          {state.data ? (
            <>
              <p>Dernière synchro : <b>{dateHeure(state.data.lastSyncAt)}</b> · {state.data.receivedOperations} opérations reçues</p>
              {state.data.problems.length ? state.data.problems.map((p) => <div key={p.id} className="alert"><div><b>{p.type} · {p.status}</b><span>{dateHeure(p.receivedAt)} — {p.message}</span></div></div>) : <p className="muted">Aucune opération rejetée.</p>}
            </>
          ) : <p className="muted">Chargement…</p>}
        </Modal>
      ) : null}
    </>
  );
}
