import { useState } from 'react';
import type { AuditLog } from '@/api/types';
import { DataTable } from '@/components/DataTable';
import { Head } from '@/components/ui';
import { dateHeure } from '@/lib/format';

const ACTIONS: Record<string, string> = {
  login: 'Connexion',
  'price.update': 'Changement de prix',
  'sale.cancel': 'Annulation de ticket',
  'impersonation.start': 'Début d’assistance',
  'impersonation.end': 'Fin d’assistance',
  'user.create': 'Création de compte',
  'user.update': 'Modification de compte',
  'device.register': 'Appareil enregistré',
  'device.update': 'Appareil modifié',
  'customer.update': 'Fiche client modifiée',
  'cash.validate': 'Caisse validée',
  'site.create': 'Dépôt créé',
};

/** Journal d'audit : propriétaire (son dépôt), Super-admin (global). */
export function Audit({ global = false }: { global?: boolean }) {
  const [action, setAction] = useState('');
  return (
    <>
      <Head titre="Journal d'audit" sousTitre="Qui a fait quoi, avec l'ancienne et la nouvelle valeur" />
      <section className="card">
        <DataTable<AuditLog>
          path="/api/audit_logs"
          query={{ action: action || undefined }}
          actions={
            <select className="input" style={{ width: 240 }} aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">Toutes les actions</option>
              {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          }
          colonnes={[
            { titre: 'Date', rendu: (a) => dateHeure(a.occurredAt) },
            { titre: 'Action', rendu: (a) => <b>{ACTIONS[a.action] ?? a.action}</b> },
            { titre: 'Par', rendu: (a) => <>{a.userName}{a.impersonatorName ? <span className="muted"> (via {a.impersonatorName})</span> : null}</> },
            ...(global ? [{ titre: 'Dépôt', rendu: (a: AuditLog) => a.siteName ?? '—' }] : []),
            { titre: 'Avant', rendu: (a) => <code style={{ fontSize: 11 }}>{a.oldValues ? JSON.stringify(a.oldValues) : ''}</code> },
            { titre: 'Après', rendu: (a) => <code style={{ fontSize: 11 }}>{a.newValues ? JSON.stringify(a.newValues) : ''}</code> },
            { titre: 'IP', rendu: (a) => a.ip },
          ]}
        />
      </section>
    </>
  );
}
