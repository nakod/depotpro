import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError } from '@/api/errors';
import { CODE_PROVISOIRE, erreurCode } from '@/auth/code';
import { Champ, Modal } from './ui';
import { AsyncButton } from '@/components/AsyncButton';

interface Cible {
  fullName: string;
  phone: string | null;
  platform: boolean;
}

/**
 * Pose un code provisoire sur le compte d'un membre qui a perdu le sien.
 * À sa prochaine connexion, il devra choisir un nouveau code ; ses sessions
 * ouvertes et son déverrouillage hors ligne cessent de valoir.
 * `chemin` : /api/utilisateurs/{id} (gérant, propriétaire) ou
 * /api/admin/utilisateurs/{id} (Super-admin).
 */
export function ReinitialiserCode({ target, path, onClose, onDone }: { target: Cible; path: string; onClose: () => void; onDone: () => void | Promise<void> }) {
  const platform = target.platform;
  // Compte de dépôt : toujours le code provisoire par défaut ; compte plateforme : mot de passe saisi.
  const [code, setCode] = useState(() => (platform ? '' : CODE_PROVISOIRE));
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const valider = async () => {
    const invalide = erreurCode(platform, code);
    if (invalide) return setErreur(invalide);
    setEnvoi(true);
    try {
      await api(path, { method: 'PATCH', body: { plainPassword: code } });
      setFait(true);
      await onDone();
    } catch (e) {
      setErreur(e instanceof ApiError ? (e.fieldErrors().plainPassword ?? e.message) : 'Erreur.');
    } finally {
      setEnvoi(false);
    }
  };

  if (fait) {
    return (
      <Modal titre="Code réinitialisé" onClose={onClose} footer={<button type="button" className="btn pri" onClick={onClose}>Terminé</button>}>
        <p>{platform ? 'Mot de passe provisoire' : 'Code provisoire'} de <b>{target.fullName}</b> :</p>
        <p style={{ fontSize: 32, letterSpacing: '0.3em', textAlign: 'center', fontWeight: 700, margin: '8px 0' }}>{code}</p>
        <p className="muted" style={{ fontSize: 13 }}>
          {!platform && target.phone ? `Envoyé par WhatsApp au ${target.phone}. ` : ''}
          Communiquez-le à la personne : à sa connexion, elle choisira un nouveau code. Ses sessions ouvertes sont fermées.
        </p>
      </Modal>
    );
  }

  return (
    <Modal titre="Réinitialiser le code" onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" disabled={envoi || !code} onClick={() => valider()}>Réinitialiser</AsyncButton></>}>
      <div className="form">
        <p style={{ margin: 0 }}><b>{target.fullName}</b>{target.phone ? ` · ${target.phone}` : ''}</p>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Son code actuel cessera de fonctionner. Il se connectera avec ce {platform ? 'mot de passe' : 'code'} provisoire, puis en choisira un nouveau.</p>
        {platform ? (
          <Champ label="Mot de passe provisoire (8 caractères minimum)" erreur={erreur ?? undefined}>
            <input className="input" value={code} onChange={(e) => { setErreur(null); setCode(e.target.value); }} />
          </Champ>
        ) : (
          <>
            <p style={{ margin: 0 }}>Code provisoire : <b style={{ letterSpacing: '0.2em', fontSize: 18 }}>{CODE_PROVISOIRE}</b></p>
            {erreur ? <p className="err" role="alert">{erreur}</p> : null}
          </>
        )}
      </div>
    </Modal>
  );
}
