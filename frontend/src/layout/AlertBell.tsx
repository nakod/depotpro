import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import type { Alert, Hydra } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AsyncButton } from '@/components/AsyncButton';
import { Badge } from '@/components/ui';
import { Drawer } from '@/components/Drawer';
import { dateHeure } from '@/lib/format';
import { Icon } from '@/theme/icons';

const TONS: Record<Alert['severity'], 't-red' | 't-amber' | 't-blue'> = {
  critical: 't-red',
  warning: 't-amber',
  info: 't-blue',
};

/**
 * Cloche de l'en-tête (point 12) : nombre d'alertes non lues ; la liste
 * s'ouvre dans un panneau. Visible pour le gérant et plus.
 */
export function AlertBell({ actif }: { actif: boolean }) {
  const { me, lectureSeule } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['alerts', 'cloche', me?.activeSite?.id],
    queryFn: () => api<Hydra<Alert>>('/api/alerts', { query: { itemsPerPage: 100 } }),
    enabled: actif,
  });
  const alertes = data?.member ?? [];
  const nonLues = alertes.filter((a) => !a.readAt).length;

  const marquerLue = async (alerte: Alert) => {
    await api(`/api/alerts/${alerte.id}/read`, { method: 'POST' });
    await qc.invalidateQueries({ queryKey: ['alerts'] });
  };

  return (
    <>
      <button
        type="button"
        className="bell"
        aria-label={`Alertes : ${nonLues} non lue${nonLues > 1 ? 's' : ''}`}
        title="Alertes"
        onClick={() => setOuvert(true)}
      >
        <Icon name="bell" />
        {nonLues > 0 ? <b>{nonLues}</b> : null}
      </button>
      <Drawer titre="Alertes" open={ouvert} onClose={() => setOuvert(false)}>
        {alertes.length === 0 ? (
          <p className="nores">Aucune alerte.</p>
        ) : (
          <div className="alerts">
            {alertes.map((a) => (
              <div key={a.id} className="alert-i">
                <Badge tone={TONS[a.severity]}>{a.typeLabel}</Badge>
                <span>
                  <b>{a.message}</b>
                  <span>{dateHeure(a.occurredAt)}</span>
                </span>
                {a.readAt ? (
                  <span className="muted">Lue</span>
                ) : !lectureSeule ? (
                  <AsyncButton type="button" className="btn sm" onClick={() => marquerLue(a)}>
                    Marquer lue
                  </AsyncButton>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </>
  );
}
