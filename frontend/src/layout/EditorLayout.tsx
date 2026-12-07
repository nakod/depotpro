import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { Icon } from '@/theme/icons';
import { Steps } from '@/components/Steps';

/**
 * Écran de saisie plein écran (vente, achat, inventaire) : pas de menu latéral,
 * en-tête avec croix et nom du site, étapes à droite, titre et état du brouillon
 * dans la page, document en direct à droite (bouton sur téléphone), barre du
 * bas fixe avec total, « Vider » et action principale.
 */
export function EditorLayout({
  titre,
  brouillon,
  etapes,
  etape,
  retour,
  children,
  document,
  total,
  libelleTotal = 'Total',
  libelleDocument = 'Document',
  enteteDroite,
  avantVider,
  onVider,
  actions,
}: {
  titre: string;
  brouillon?: string;
  etapes?: string[];
  etape?: number;
  retour: string;
  children: ReactNode;
  document?: ReactNode;
  total?: ReactNode;
  libelleTotal?: string;
  libelleDocument?: string;
  /** Avant les étapes, à droite de l'en-tête (ex. pastille « En attente »). */
  enteteDroite?: ReactNode;
  /** Dans la barre du bas, avant « Vider » (ex. « Mettre en attente »). */
  avantVider?: ReactNode;
  onVider?: () => void;
  actions?: ReactNode;
}) {
  const { me } = useAuth();
  const [documentOuvert, setDocumentOuvert] = useState(false);
  const site = me?.activeSite?.name ?? me?.activeCompany?.name ?? '';
  return (
    <div className="editor">
      <header className="ed-top">
        <Link className="x" to={retour} aria-label="Fermer" title="Fermer">
          <Icon name="x" />
        </Link>
        <span className="ed-site">{site}</span>
        <span className="spacer" />
        {enteteDroite}
        {etapes && etape ? <Steps etapes={etapes} etape={etape} /> : null}
      </header>
      <div className="ed-body">
        <div className="ed-main">
          <div className="ed-title">
            <h1>{titre}</h1>
            {brouillon ? (
              <span className="saved">
                <Icon name="save" />
                {brouillon}
              </span>
            ) : null}
          </div>
          {children}
        </div>
        <aside className={`ed-side${documentOuvert ? ' open' : ''}`} aria-label="Document">
          {document ? (
            <>
              <button type="button" className="x paper-x" aria-label="Fermer le document" onClick={() => setDocumentOuvert(false)}>
                <Icon name="x" />
              </button>
              {document}
            </>
          ) : null}
        </aside>
      </div>
      <div className="bottombar">
        <div className="bottombar-in">
          {total !== undefined ? (
            <div className="tot">
              <span>{libelleTotal}</span>
              <b>{total}</b>
            </div>
          ) : null}
          {document ? (
            <button type="button" className="btn see" onClick={() => setDocumentOuvert(true)}>
              <Icon name="receipt" />
              {libelleDocument}
            </button>
          ) : null}
          <span className="spacer" />
          {avantVider}
          {onVider ? (
            <button type="button" className="btn ghost" onClick={onVider}>
              Vider
            </button>
          ) : null}
          {actions}
        </div>
      </div>
    </div>
  );
}
