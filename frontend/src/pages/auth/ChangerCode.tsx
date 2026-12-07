import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { chiffres, erreurCode } from '@/auth/code';
import { telechargerUtilisateurs } from '@/auth/device';
import { espaceDe } from '@/auth/roles';
import { Icon } from '@/theme/icons';
import { PasswordInput } from '@/components/PasswordInput';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Première connexion, ou code réinitialisé par un responsable : l'utilisateur
 * choisit son code personnel à 4 chiffres (mot de passe pour un compte
 * plateforme). Le code provisoire n'est pas redemandé : il vient d'être saisi.
 * L'API refuse toute autre action tant que ce n'est pas fait.
 */
export function ChangerCode() {
  const { me, roles, recharger, logout } = useAuth();
  const navigate = useNavigate();
  const platform = !!me?.platform;
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const mot = platform ? 'mot de passe' : 'code';

  const saisir = (v: string) => (platform ? v : chiffres(v));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const invalide = erreurCode(platform, nouveau, true);
    if (invalide) return setErreur(invalide);
    if (nouveau !== confirmation) return setErreur(`Les deux ${platform ? 'mots de passe' : 'codes'} ne correspondent pas.`);
    setEnvoi(true);
    try {
      await api('/api/me/password', { method: 'PATCH', body: { newSecret: nouveau } });
      await recharger();
      void telechargerUtilisateurs();
      navigate(espaceDe(roles), { replace: true });
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : 'Enregistrement impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="center" style={{ minHeight: '100vh', padding: 16 }}>
      <form className="card form" style={{ width: '100%', maxWidth: 400 }} onSubmit={submit} noValidate>
        <div className="logo" style={{ padding: 0 }}>
          <div className="logo-mark"><Icon name="lock" /></div>
          <div className="brand" style={{ color: 'var(--ink)' }}>DépôtPro</div>
        </div>
        <h2>Choisissez votre {mot}</h2>
        <p className="muted" style={{ margin: 0 }}>
          {me?.firstName ? `${me.firstName}, v` : 'V'}ous vous êtes connecté avec un {mot} provisoire.{' '}
          {platform
            ? 'Choisissez votre mot de passe personnel (8 caractères minimum).'
            : 'Choisissez votre code personnel à 4 chiffres : il servira à vous connecter et à rouvrir l’application sans réseau. Ne le communiquez à personne.'}
        </p>
        <div className="field">
          <label htmlFor="n">Nouveau {mot}</label>
          <PasswordInput id="n" nature={platform ? 'mot de passe' : 'code'} value={nouveau} onChange={(v) => { setErreur(null); setNouveau(saisir(v)); }}
            inputMode={platform ? undefined : 'numeric'} maxLength={platform ? undefined : 4} autoComplete="new-password" autoFocus
            style={platform ? undefined : { letterSpacing: '0.5em', fontSize: 22, textAlign: 'center' }} />
        </div>
        <div className="field">
          <label htmlFor="c">Confirmez le {mot}</label>
          <PasswordInput id="c" nature={platform ? 'mot de passe' : 'code'} value={confirmation} onChange={(v) => { setErreur(null); setConfirmation(saisir(v)); }}
            inputMode={platform ? undefined : 'numeric'} maxLength={platform ? undefined : 4} autoComplete="new-password"
            style={platform ? undefined : { letterSpacing: '0.5em', fontSize: 22, textAlign: 'center' }} />
        </div>
        {erreur ? <div className="err" role="alert">{erreur}</div> : null}
        <AsyncButton className="btn pri block" type="submit" busy={envoi} disabled={!nouveau || !confirmation}>{envoi ? 'Enregistrement…' : 'Enregistrer et continuer'}</AsyncButton>
        <button className="btn block" type="button" onClick={logout}>Se déconnecter</button>
      </form>
    </div>
  );
}
