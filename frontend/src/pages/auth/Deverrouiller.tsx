import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { utilisateursAppareil, verifierPin, type UtilisateurAppareil } from '@/auth/device';
import { initiales } from '@/lib/format';
import { Icon } from '@/theme/icons';

/**
 * Déverrouillage par le code à 4 chiffres, vérifié LOCALEMENT (empreinte bcrypt téléchargée
 * en ligne) : fonctionne sans réseau. Le jeton est renouvelé au retour du réseau.
 */
export function Deverrouiller() {
  const { me, deverrouiller, logout } = useAuth();
  const [users, setUtilisateurs] = useState<UtilisateurAppareil[]>([]);
  const [choisi, setChoisi] = useState<UtilisateurAppareil | null>(null);
  const [pin, setPin] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [essais, setEssais] = useState(0);

  useEffect(() => {
    void utilisateursAppareil().then((liste) => {
      // Le compte connecté est toujours proposé, avec l'empreinte reçue par /me.
      const moi: UtilisateurAppareil | null = me
        ? { id: me.id, name: me.fullName, phone: me.phone, role: '', roles: me.roles, pin: me.pinDigest ?? liste.find((u) => u.id === me.id)?.pin ?? null, shift: me.shift }
        : null;
      const tous = moi ? [moi, ...liste.filter((u) => u.id !== moi.id)] : liste;
      setUtilisateurs(tous);
      if (moi) setChoisi(moi);
    });
  }, [me]);

  useEffect(() => {
    if (pin.length !== 4 || !choisi) return;
    if (choisi.id !== me?.id) {
      setErreur(`${choisi.name} : connectez-vous avec votre code (réseau nécessaire) pour ouvrir votre session sur cet appareil.`);
      setPin('');
      return;
    }
    if (verifierPin(pin, choisi.pin)) {
      deverrouiller();
    } else {
      setEssais((n) => n + 1);
      setErreur('Code incorrect.');
      setPin('');
    }
  }, [pin, choisi, me?.id, deverrouiller]);

  const taper = (c: string) => {
    setErreur(null);
    setPin((p) => (c === 'C' ? '' : c === '⌫' ? p.slice(0, -1) : p.length < 4 ? p + c : p));
  };

  return (
    <div className="center" style={{ background: 'var(--bg)', minHeight: '100vh', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 380 }}>
        <div className="logo" style={{ padding: '0 0 12px', justifyContent: 'center' }}>
          <div className="logo-mark"><Icon name="lock" /></div>
          <div className="brand" style={{ color: 'var(--ink)' }}>DépôtPro</div>
        </div>
        {!choisi ? (
          <>
            <h2>Qui êtes-vous ?</h2>
            <div className="list-users" style={{ marginTop: 12 }}>
              {users.map((u) => (
                <button key={u.id} type="button" onClick={() => setChoisi(u)}>
                  <span className="avatar">{initiales(u.name)}</span>
                  <span><b>{u.name}</b><br /><small className="muted">{u.role}</small></span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 style={{ textAlign: 'center' }}>{choisi.name}</h2>
            <p className="muted" style={{ textAlign: 'center', margin: 0 }}>Saisissez votre code à 4 chiffres</p>
            <div className="pin-dots" aria-label={`${pin.length} chiffres saisis`}>
              {Array.from({ length: 4 }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
            </div>
            {erreur ? <p className="err" role="alert" style={{ textAlign: 'center' }}>{erreur}</p> : null}
            <div className="pin-pad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((c, i) => (
                <button key={i} type="button" className={c === 'C' ? 'clear' : undefined} onClick={() => taper(c)} aria-label={c === '⌫' ? 'Effacer le dernier chiffre' : c === 'C' ? 'Tout effacer' : c} title={c === 'C' ? 'Tout effacer' : undefined}>{c}</button>
              ))}
            </div>
            {users.length > 1 ? (
              <button type="button" className="btn sm block" style={{ marginTop: 14 }} onClick={() => { setChoisi(null); setPin(''); }}>Changer d'utilisateur</button>
            ) : null}
          </>
        )}
        {essais >= 3 || !choisi?.pin ? (
          <button type="button" className="btn block" style={{ marginTop: 10 }} onClick={logout}>Se reconnecter</button>
        ) : null}
      </div>
    </div>
  );
}
