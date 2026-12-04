import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/http';
import type { Hydra, ImpersonationSession } from '@/api/types';
import { Badge, Chargement, Head } from '@/components/ui';
import { dateHeure } from '@/lib/format';

/**
 * Journal des impersonations : interventions du support sur le dépôt
 * (propriétaire), sessions de l'agent (support), toutes (super-admin).
 */
export function Interventions({ path = '/api/impersonations', titre = 'Interventions du support' }: { path?: string; titre?: string }) {
  const { data, isPending } = useQuery({ queryKey: ['impersonations', path], queryFn: () => api<Hydra<ImpersonationSession>>(path) });
  return (
    <>
      <Head titre={titre} sousTitre="Qui, quand, pourquoi, combien de temps" />
      <section className="card">
        {isPending ? <Chargement /> : !data?.member.length ? <div className="empty">Aucune intervention.</div> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Début</th><th>Intervenant</th><th>En tant que</th><th>Dépôt</th><th>Motif</th><th className="num">Durée</th><th>Mode</th></tr></thead>
              <tbody>
                {data.member.map((s) => (
                  <tr key={s.id}>
                    <td>{dateHeure(s.startsAt)}</td>
                    <td><b>{s.impersonatorName}</b></td>
                    <td>{s.targetName} <span className="muted">({s.targetRole.replace(/ROLE_/g, '').toLowerCase()})</span></td>
                    <td>{s.siteName}</td>
                    <td>{s.reason}</td>
                    <td className="num">{s.durationMinutes} min</td>
                    <td>{s.writeAllowed ? <Badge tone="t-red">Écriture</Badge> : <Badge tone="t-blue">Lecture seule</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
