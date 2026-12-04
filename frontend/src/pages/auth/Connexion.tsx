import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/api/errors';
import { chiffres } from '@/auth/code';
import { IdentifiantInput } from '@/components/IdentifiantInput';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Écran de connexion aux couleurs de la maquette connexion.html : téléphone
 * (pays choisi dans la liste, sans taper l'indicatif) ou email, puis le code à 4 chiffres (pavé numérique sur téléphone).
 * L'équipe DépôtPro (Super-admin, Support) a sa propre page : /admin/connexion.
 */
export function Connexion() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      const target = await login(identifier, motDePasse);
      navigate(target, { replace: true });
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : 'Connexion impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <div className="logo" style={{ padding: 0 }}>
          <div className="logo-mark"><Icon name="crate" /></div>
          <div>
            <div className="brand">DépôtPro</div>
            <small>Gestion de dépôt de boissons</small>
          </div>
        </div>
        <div>
          <h1>Chaque casier compté, plein comme vide.</h1>
          <p>Stocks, emballages consignés, ventes à crédit et caisse du dépôt, suivis en temps réel depuis l'ordinateur ou le téléphone.</p>
          <ul>
            {['Stock plein et stock de vides suivis séparément', 'Crédits clients en argent et en emballages', 'Espèces, MTN MoMo et Moov Money rapprochés à la clôture', 'Rapport du jour envoyé au propriétaire'].map((t) => (
              <li key={t}><Icon name="check" />{t}</li>
            ))}
          </ul>
        </div>
        <small style={{ color: '#8FAA9E' }}>Une solution NAKOD Technologies</small>
      </div>
      <div className="login-form">
        <form onSubmit={submit} noValidate>
          <div>
            <h2>Connexion</h2>
            <p style={{ color: 'var(--muted)', margin: '4px 0 0' }}>Accédez à votre dépôt</p>
          </div>
          <IdentifiantInput value={identifier} onChange={setIdentifiant} />
          <div className="field">
            <label htmlFor="pw">Code (4 chiffres)</label>
            <input className="input" id="pw" type="password" value={motDePasse} onChange={(e) => setMotDePasse(chiffres(e.target.value))} autoComplete="current-password"
              inputMode="numeric" pattern="[0-9]*" maxLength={4} placeholder="••••" style={{ letterSpacing: '0.5em', fontSize: 20 }} required />
          </div>
          {erreur ? <div className="err" role="alert">{erreur}</div> : null}
          <AsyncButton className="btn pri block" type="submit" busy={envoi} disabled={!identifier || !motDePasse}>
            {envoi ? 'Connexion…' : 'Se connecter'}
          </AsyncButton>
          <div style={{ fontSize: 13 }}>
            <Link to="/code-oublie" state={{ identifier }}>Code oublié ?</Link>
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
            Sans réseau ? Ouvrez l'application sur l'appareil où vous êtes déjà connecté et déverrouillez avec votre code.
          </p>
        </form>
      </div>
    </div>
  );
}
