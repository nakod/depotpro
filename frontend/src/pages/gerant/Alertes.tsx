import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/http';
import type { Alert } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { DataTable } from '@/components/DataTable';
import { Badge, Head } from '@/components/ui';
import { dateHeure } from '@/lib/format';
import { AsyncButton } from '@/components/AsyncButton';

/** Alertes du dépôt (stock bas, écarts, plafonds…), envoyées aussi par WhatsApp. */
export function Alertes() {
  const { lectureSeule } = useAuth();
  const qc = useQueryClient();
  const read = async (a: Alert) => {
    await api(`/api/alerts/${a.id}/read`, { method: 'POST' });
    await qc.invalidateQueries({ queryKey: ['table', '/api/alerts'] });
  };
  return (
    <>
      <Head titre="Alertes" sousTitre="Événements à traiter, envoyés aussi au propriétaire par WhatsApp" />
      <section className="card">
        <DataTable<Alert>
          path="/api/alerts"
          colonnes={[
            { titre: 'Date', rendu: (a) => dateHeure(a.occurredAt) },
            { titre: 'Gravité', rendu: (a) => <Badge tone={a.severity === 'critical' ? 't-red' : a.severity === 'warning' ? 't-amber' : 't-blue'}>{a.severity}</Badge> },
            { titre: 'Type', rendu: (a) => <b>{a.typeLabel}</b> },
            { titre: 'Message', rendu: (a) => a.message },
            { titre: 'WhatsApp', rendu: (a) => (a.whatsappSentAt ? <Badge tone="t-green">Envoyée</Badge> : <span className="muted">—</span>) },
            { titre: '', rendu: (a) => (a.readAt ? <span className="muted">Lue</span> : !lectureSeule ? <AsyncButton type="button" className="btn sm" onClick={() => read(a)}>Marquer lue</AsyncButton> : null) },
          ]}
        />
      </section>
    </>
  );
}
