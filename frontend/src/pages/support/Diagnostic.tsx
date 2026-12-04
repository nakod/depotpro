import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { api } from '@/api/http';
import { Badge, Chargement, Erreur, Head } from '@/components/ui';
import { dateHeure } from '@/lib/format';

interface Diag {
  site: { id: string; name: string; city: string | null; status: string };
  devices: { device: string; label: string; active: boolean; lastSyncAt: string | null; receivedOperations: number; problems: { id: string; type: string; status: string; message: string | null; receivedAt: string }[] }[];
  rejectedOperations: number;
  users: { id: string; name: string; phone: string | null; role: string; active: boolean; lastLoginAt: string | null }[];
}

/** Fiche de diagnostic d'un dépôt : appareils, dernière synchro, opérations rejetées. */
export function Diagnostic() {
  const { id } = useParams();
  const { data, isPending, error } = useQuery({ queryKey: ['diag', id], queryFn: () => api<Diag>(`/api/support/sites/${id}/diagnostic`) });
  if (isPending) return <Chargement />;
  if (error) return <Erreur erreur={error} />;
  const d = data!;
  return (
    <>
      <Head titre={`Diagnostic — ${d.site.name}`} sousTitre={`${d.site.city ?? ''} · ${d.rejectedOperations} opération(s) rejetée(s)`} />
      <section className="card">
        <h2>Appareils</h2>
        {d.devices.map((a) => (
          <div key={a.device} className="alert" style={{ marginBottom: 8 }}>
            <div style={{ flex: 1 }}>
              <b>{a.label} {a.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Désactivé</Badge>}</b>
              <span>Dernière synchro {dateHeure(a.lastSyncAt)} · {a.receivedOperations} opérations reçues</span>
              {a.problems.map((p) => <div key={p.id} className="muted" style={{ fontSize: 12 }}>⚠ {dateHeure(p.receivedAt)} · {p.type} · {p.status} — {p.message}</div>)}
            </div>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Utilisateurs</h2>
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Nom</th><th>Téléphone</th><th>Rôle</th><th>Dernière connexion</th><th>État</th></tr></thead>
            <tbody>{d.users.map((u) => <tr key={u.id + u.role}><td>{u.name}</td><td>{u.phone}</td><td>{u.role}</td><td>{dateHeure(u.lastLoginAt)}</td><td>{u.active ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Inactif</Badge>}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
