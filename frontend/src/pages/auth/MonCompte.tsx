import { useState, type FormEvent } from 'react';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { chiffres, erreurCode } from '@/auth/code';
import { telechargerUtilisateurs } from '@/auth/device';
import { PasswordInput } from '@/components/PasswordInput';
import { useToast } from '@/components/Toast';
import { Head } from '@/components/ui';
import { InstallCard } from './Install';
import { AsyncButton } from '@/components/AsyncButton';

/**
 * Mon compte : changer son code à 4 chiffres (connexion et déverrouillage
 * hors ligne), ou son mot de passe pour un compte plateforme.
 */
export function MonCompte() {
  const { me, recharger, lectureSeule } = useAuth();
  const toast = useToast();
  const platform = !!me?.platform;
  const mot = platform ? 'mot de passe' : 'code';
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const saisir = (v: string) => (platform ? v : chiffres(v));
  const numerique = platform ? {} : { inputMode: 'numeric' as const, maxLength: 4 };

  const changer = async (e: FormEvent) => {
    e.preventDefault();
    const invalide = erreurCode(platform, nouveau, true);
    if (invalide) return setErreur(invalide);
    if (nouveau !== confirmation) return setErreur('La confirmation ne correspond pas.');
    setErreur(null);
    if (envoi) return;
    setEnvoi(true);
    try {
      await api('/api/me/password', { method: 'PATCH', body: { oldSecret: ancien, newSecret: nouveau } });
      await recharger();
      if (!platform) await telechargerUtilisateurs();
      setAncien('');
      setNouveau('');
      setConfirmation('');
      toast(platform ? 'Mot de passe modifié.' : 'Code modifié : utilisez-le pour vous connecter et pour rouvrir l’application sans réseau.');
    } catch (err) {
      setErreur(err instanceof ApiError ? err.message : 'Erreur.');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Head titre="Mon compte" sousTitre={`${me?.fullName ?? ''} · ${me?.phone ?? me?.email ?? ''}`} />
      <div className="g2">
        <form className="card form" onSubmit={changer} noValidate>
          <h2>{platform ? 'Mot de passe' : 'Mon code'}</h2>
          <p className="sub">
            {platform
              ? '8 caractères minimum.'
              : '4 chiffres, pour vous connecter et rouvrir l’application sans réseau. Code perdu ? Déconnectez-vous et choisissez « Code oublié ».'}
          </p>
          <div className="field"><label htmlFor="an">{platform ? 'Mot de passe actuel' : 'Code actuel'}</label><PasswordInput id="an" nature={platform ? 'mot de passe' : 'code'} value={ancien} onChange={(v) => setAncien(saisir(v))} autoComplete="current-password" {...numerique} /></div>
          <div className="field"><label htmlFor="nv">Nouveau {mot}</label><PasswordInput id="nv" nature={platform ? 'mot de passe' : 'code'} value={nouveau} onChange={(v) => setNouveau(saisir(v))} autoComplete="new-password" {...numerique} /></div>
          <div className="field"><label htmlFor="cf">Confirmation</label><PasswordInput id="cf" nature={platform ? 'mot de passe' : 'code'} value={confirmation} onChange={(v) => setConfirmation(saisir(v))} autoComplete="new-password" {...numerique} /></div>
          {erreur ? <span className="err" role="alert">{erreur}</span> : null}
          <AsyncButton className="btn pri" type="submit" busy={envoi} disabled={lectureSeule || !ancien || !nouveau || !confirmation}>Modifier</AsyncButton>
        </form>
      </div>
      <InstallCard />
    </>
  );
}
