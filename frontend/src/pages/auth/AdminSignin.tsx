import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { IdentifiantInput } from '@/components/IdentifiantInput';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Connexion de l'équipe DépôtPro (/admin/connexion) : Super-admin et Support,
 * téléphone (pays et indicatif choisis dans la liste) ou email, puis mot de passe. Page distincte de l'écran des dépôts
 * (code à 4 chiffres) ; elle n'est liée nulle part dans l'application du
 * dépôt. Le serveur refuse un compte de dépôt ici, et un compte plateforme
 * sur l'écran des dépôts.
 */
export function AdminSignin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      const target = await login(identifier.trim(), motDePasse, true);
      navigate(target, { replace: true });
    } catch (err) {
      setErreur(err instanceof ApiError && err.status !== 401 ? err.message : 'Identifiant ou mot de passe incorrect.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="center" style={{ background: 'var(--side, #10231C)', minHeight: '100vh', padding: 16 }}>
      <form className="card" style={{ width: '100%', maxWidth: 400, display: 'grid', gap: 14 }} onSubmit={submit} noValidate>
        <div className="logo" style={{ padding: 0, justifyContent: 'center' }}>
          <div className="logo-mark"><Icon name="lock" /></div>
          <div>
            <div className="brand" style={{ color: 'var(--ink)' }}>DépôtPro</div>
            <small className="muted">Équipe DépôtPro</small>
          </div>
        </div>
        <div>
          <h2 style={{ margin: 0 }}>Connexion plateforme</h2>
          <p className="muted" style={{ margin: '4px 0 0' }}>Réservée au Super-admin et au Support.</p>
        </div>
        <IdentifiantInput value={identifier} onChange={setIdentifier} autoFocus />
        <div className="field">
          <label htmlFor="pw">Mot de passe</label>
          <input className="input" id="pw" type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} autoComplete="current-password" required />
        </div>
        {erreur ? <div className="err" role="alert">{erreur}</div> : null}
        <AsyncButton className="btn pri block" type="submit" busy={envoi} disabled={!identifier || !motDePasse}>
          {envoi ? 'Connexion…' : 'Se connecter'}
        </AsyncButton>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>
          Mot de passe perdu : demandez à un Super-admin de le réinitialiser. Personnel d'un dépôt : <Link to="/connexion">connexion avec votre code</Link>.
        </p>
      </form>
    </div>
  );
}
