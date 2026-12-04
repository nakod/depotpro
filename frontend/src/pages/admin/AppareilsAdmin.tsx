import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import { messageErreur } from '@/api/errors';
import type { Device, SyncOperation } from '@/api/types';
import { DataTable } from '@/components/DataTable';
import { useToast } from '@/components/Toast';
import { Badge, Head } from '@/components/ui';
import { dateHeure } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

/** Appareils de tous les dépôts : désactivation d'un appareil perdu ou volé. */
export function AppareilsAdmin() {
  const toast = useToast();
  const qc = useQueryClient();
  const basculer = async (a: Device) => {
    try {
      await api(`/api/admin/devices/${a.id}`, { method: 'PATCH', body: { active: !a.active } });
      toast(a.active ? 'Appareil désactivé.' : 'Appareil réactivé.');
      await qc.invalidateQueries({ queryKey: ['table', '/api/admin/devices'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };
  return (
    <>
      <Head titre="Appareils" sousTitre="Tous les appareils enregistrés" />
      <section className="card">
        <DataTable<Device>
          path="/api/admin/devices"
          colonnes={[
            { titre: 'Appareil', rendu: (a) => <b>{a.label}</b> },
            { titre: 'Dépôt', rendu: (a) => a.siteName },
            { titre: 'Préfixe', rendu: (a) => a.ticketPrefix },
            { titre: 'Dernière synchro', rendu: (a) => dateHeure(a.lastSyncAt) },
            { titre: 'État', rendu: (a) => (a.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Désactivé</Badge>) },
            { titre: '', rendu: (a) => <AsyncButton type="button" className="btn sm" onClick={() => basculer(a)}>{a.active ? 'Désactiver' : 'Réactiver'}</AsyncButton> },
          ]}
        />
      </section>
    </>
  );
}

/** Supervision de la synchronisation : opérations rejetées ou en conflit, tous dépôts. */
export function Synchro() {
  return (
    <>
      <Head titre="Synchronisation" sousTitre="Opérations reçues des appareils (rejets et conflits en tête)" />
      <section className="card">
        <DataTable<SyncOperation>
          path="/api/admin/sync"
          query={{ status: 'rejected' }}
          vide="Aucune opération rejetée."
          colonnes={[
            { titre: 'Reçue', rendu: (o) => dateHeure(o.receivedAt) },
            { titre: 'Type', rendu: (o) => o.type },
            { titre: 'Appareil', rendu: (o) => o.device?.label ?? '—' },
            { titre: 'Utilisateur', rendu: (o) => o.userName },
            { titre: 'Statut', rendu: (o) => <Badge tone="t-red">{o.status}</Badge> },
            { titre: 'Message', rendu: (o) => o.message },
          ]}
        />
      </section>
    </>
  );
}
