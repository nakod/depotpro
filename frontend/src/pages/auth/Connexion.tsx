import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/api/errors';
import { chiffres } from '@/auth/code';
import { IdentifiantInput } from '@/components/IdentifiantInput';
import { PasswordInput } from '@/components/PasswordInput';
import { Logo } from '@/pages/Erreur';

/**
 * Connexion (maquette connexion.html, lot 12) : carte centrée sous le logo,
 * identifiant (téléphone avec le pays, ou email) et code à 4 chiffres avec
 * l'œil ; erreur dans la carte, effacée à la saisie ; « Se connecter »
 * devient « Connexion… ». L'équipe DépôtPro a sa page : /admin/connexion.
 */
export function messageConnexion(err: unknown): string {
  if (err instanceof ApiError) return err.status === 401 ? 'Identifiant ou code incorrect.' : err.message;
  return 'Connexion impossible.';
}

export function Connexion() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifiant] = useState('');
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    document.title = 'Connexion · DépôtPro';
  }, []);
  useEffect(() => setErreur(null), [identifier, code]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || code.length !== 4) {
      setErreur('Identifiant ou code incorrect.');
      return;
    }
    setEnvoi(true);
    try {
      const target = await login(identifier, code);
      navigate(target, { replace: true });
    } catch (err) {
      setErreur(messageConnexion(err));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="center-page">
      <main className="center-box">
        <Logo />
        <form className="card center-card" onSubmit={submit} noValidate>
          <h1>Connexion</h1>
          <p className="muted">Entrez dans votre dépôt.</p>
          <IdentifiantInput value={identifier} onChange={setIdentifiant} />
          <div className="field">
            <label htmlFor="pw">Code (4 chiffres)</label>
            <PasswordInput id="pw" nature="code" value={code} onChange={(v) => setCode(chiffres(v).slice(0, 4))} autoComplete="current-password" inputMode="numeric" pattern="[0-9]*" maxLength={4} />
          </div>
          {erreur ? <div className="banner err" role="alert"><span>{erreur}</span></div> : null}
          <button type="submit" className="btn pri big block" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
          <p className="muted small"><Link to="/code-oublie" state={{ identifier }}>Code oublié ?</Link></p>
        </form>
      </main>
    </div>
  );
}
