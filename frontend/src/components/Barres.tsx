import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { nb } from '@/lib/format';
import { Icon, type IconName } from '@/theme/icons';

/** Barres verticales d'une seule série (maquettes accueil.html et rapports.html) : la dernière est mise en avant. */
export function Barres({ donnees, format }: { donnees: [string, number][]; format: (n: number) => string }) {
  const max = Math.max(1, ...donnees.map((d) => d[1]));
  return (
    <div className="bars" role="img" aria-label={donnees.map(([l, v]) => `${l} : ${format(v)}`).join(', ')}>
      {donnees.map(([l, v], i) => (
        <div key={`${l}-${i}`} className={`bar${i === donnees.length - 1 ? ' last' : ''}`} tabIndex={0} title={`${l} · ${format(v)}`}>
          <span className="bv">{format(v)}</span>
          <i style={{ height: `${Math.max(3, Math.round((v / max) * 100))}%` }} />
          <span className="bl">{l}</span>
        </div>
      ))}
    </div>
  );
}

/** Montant écrit « 1 234 500 FCFA » avec l'unité en petit. */
export function Montant({ v }: { v: number }) {
  return <>{nb(v)} <small>FCFA</small></>;
}

/** Carte chiffrée, cliquable si `to` est donné (maquette : function kpi). */
export function Carte({ label, icon, tone, value, note, to }: { label: string; icon: IconName; tone: string; value: ReactNode; note?: ReactNode; to?: string }) {
  const contenu = (
    <>
      <span className="lbl"><span className={`kpi-i ${tone}`}><Icon name={icon} /></span>{label}</span>
      <span className="val">{value}</span>
      {note ? <span className="note">{note}</span> : null}
    </>
  );
  return to ? <Link className="kpi" to={to}>{contenu}</Link> : <div className="kpi">{contenu}</div>;
}

/** « 1,25 M » : millions de FCFA, deux décimales. */
export function millions(n: number, decimales = 2): string {
  return `${(n / 1_000_000).toFixed(decimales).replace('.', ',')} M`;
}
