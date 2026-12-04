import { useEffect, type ReactNode } from 'react';
import { Icon, type IconName } from '@/theme/icons';
import { CLASSE_MODE, MODES_PAIEMENT } from '@/lib/format';
import { AsyncButton } from './AsyncButton';

/** Composants communs reprenant les classes de la maquette (style.css). */
export function Kpi({ label, icon, tone = 't-green', value, note }: { label: string; icon: IconName; tone?: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card kpi">
      <div className="lbl">
        <span className={`ico ${tone}`}>
          <Icon name={icon} />
        </span>
        {label}
      </div>
      <div className="val">{value}</div>
      {note ? <div className="note">{note}</div> : null}
    </div>
  );
}

export function Badge({ tone, children }: { tone: 't-green' | 't-amber' | 't-red' | 't-blue'; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function PayBadge({ mode }: { mode: string | null | undefined }) {
  if (!mode) return <span className="muted">—</span>;
  return (
    <>
      {mode.split('+').map((m) => (
        <span key={m} className={`badge ${CLASSE_MODE[m] ?? 't-blue'}`} style={{ marginRight: 4 }}>
          {MODES_PAIEMENT[m] ?? m}
        </span>
      ))}
    </>
  );
}

export function StatutStock({ status }: { status: string }) {
  if (status === 'rupture_proche') return <Badge tone="t-red">Rupture proche</Badge>;
  if (status === 'bas') return <Badge tone="t-amber">Stock bas</Badge>;
  return <Badge tone="t-green">OK</Badge>;
}

export function Gauge({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="gauge">
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

export function Dot({ color, textColor, abbreviation }: { color?: string | null; textColor?: string | null; abbreviation?: string | null }) {
  return (
    <span className="dot" aria-hidden="true" style={{ background: color ?? '#E3F3EC', color: textColor ?? '#0F7B5F' }}>
      {abbreviation ?? '•'}
    </span>
  );
}

export function Head({ titre, sousTitre, actions }: { titre: string; sousTitre?: ReactNode; actions?: ReactNode }) {
  useEffect(() => {
    document.title = `${titre} · DépôtPro`;
  }, [titre]);
  return (
    <div className="head">
      <div>
        <h1>{titre}</h1>
        {sousTitre ? <p>{sousTitre}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </div>
  );
}

export function Modal({ titre, children, onClose, footer, large }: { titre: string; children: ReactNode; onClose: () => void; footer?: ReactNode; large?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className={large ? 'modal modal-l' : 'modal'} role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        <h2>{titre}</h2>
        {children}
        {footer ? <div className="foot">{footer}</div> : null}
      </div>
    </div>
  );
}

/** `plein` : le champ occupe toute la largeur d'une grille g2 (téléphone avec indicatif…). */
export function Champ({ label, erreur, children, plein }: { label: string; erreur?: string; children: ReactNode; plein?: boolean }) {
  return (
    <div className={plein ? 'field plein' : 'field'}>
      <label>
        {label}
        <div style={{ marginTop: 6 }}>{children}</div>
      </label>
      {erreur ? <span className="err">{erreur}</span> : null}
    </div>
  );
}

export function Chargement({ texte = 'Chargement…' }: { texte?: string }) {
  return <div className="empty">{texte}</div>;
}

export function Erreur({ erreur }: { erreur: unknown }) {
  return <div className="empty" style={{ color: 'var(--red)' }}>{erreur instanceof Error ? erreur.message : 'Erreur de chargement.'}</div>;
}

export function Recherche({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <Icon name="search" />
      <input className="input" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="tabs" role="tablist">
      {items.map(([k, l]) => (
        <button key={k} type="button" role="tab" className={`tab${value === k ? ' on' : ''}`} aria-selected={value === k} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function ConfirmDialog({ titre, message, onConfirm, onClose, label = 'Confirmer', danger }: { titre: string; message: ReactNode; onConfirm: () => unknown; onClose: () => void; label?: string; danger?: boolean }) {
  return (
    <Modal
      titre={titre}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Annuler</button>
          <AsyncButton type="button" className="btn pri" style={danger ? { background: 'var(--red)', borderColor: 'var(--red)' } : undefined} onClick={onConfirm}>
            {label}
          </AsyncButton>
        </>
      }
    >
      <p className="muted">{message}</p>
    </Modal>
  );
}
