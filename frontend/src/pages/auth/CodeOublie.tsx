import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import { IdentifiantInput } from '@/components/IdentifiantInput';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Code oublié : l'utilisateur saisit son téléphone (ou son email) ; son
 * responsable (gérant, propriétaire, ou l'équipe DépôtPro pour un
 * propriétaire) est alerté et lui pose un code provisoire. À la connexion
 * suivante, l'application lui fait choisir un nouveau code.
 */
export function CodeOublie() {
  const location = useLocation();
  const [identifier, setIdentifiant] = useState<string>(((location.state as { identifier?: string } | null)?.identifier) ?? '');
  const [envoye, setEnvoye] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      const r = await api<{ message: string }>('/api/auth/forgot-code', { method: 'POST', body: { identifier } });
      setEnvoye(r.message);
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : 'Envoi impossible. Vérifiez votre connexion.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="center" style={{ minHeight: '100vh', padding: 16 }}>
      <div className="card form" style={{ width: '100%', maxWidth: 400 }}>
        <div className="logo" style={{ padding: 0 }}>
          <div className="logo-mark"><Icon name="lock" /></div>
          <div className="brand" style={{ color: 'var(--ink)' }}>DépôtPro</div>
        </div>
        <h2>Code oublié</h2>
        {envoye ? (
          <>
            <p role="status">{envoye}</p>
            <p className="muted" style={{ margin: 0 }}>Connectez-vous ensuite avec ce code provisoire : l'application vous demandera d'en choisir un nouveau.</p>
            <Link className="btn pri block" to="/connexion">Retour à la connexion</Link>
          </>
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            <p className="muted" style={{ margin: 0 }}>Choisissez votre pays et saisissez votre numéro (ou votre email). Votre responsable sera prévenu et vous donnera un code provisoire.</p>
            <IdentifiantInput value={identifier} onChange={setIdentifiant} autoFocus />
            {erreur ? <div className="err" role="alert">{erreur}</div> : null}
            <AsyncButton className="btn pri block" type="submit" busy={envoi} disabled={!identifier.trim()}>{envoi ? 'Envoi…' : 'Prévenir mon responsable'}</AsyncButton>
            <Link to="/connexion" style={{ fontSize: 13 }}>Retour à la connexion</Link>
          </form>
        )}
      </div>
    </div>
  );
}
