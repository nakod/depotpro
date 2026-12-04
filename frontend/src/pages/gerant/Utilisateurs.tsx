import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/http';
import { ApiError, messageErreur } from '@/api/errors';
import type { Membre } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { CODE_PROVISOIRE } from '@/auth/code';
import { DataTable } from '@/components/DataTable';
import { ReinitialiserCode } from '@/components/ReinitialiserCode';
import { useToast } from '@/components/Toast';
import { Badge, Champ, Head, Modal } from '@/components/ui';
import { TelephoneInput } from '@/components/TelephoneInput';
import { dateHeure } from '@/lib/format';
import { afficherTelephone } from '@/lib/telephone';
import { Icon } from '@/theme/icons';
import { AsyncButton } from '@/components/AsyncButton';

const ROLES: Record<string, string> = { owner: 'Propriétaire', director: 'Directeur', manager: 'Gérant', seller: 'Vendeur', storekeeper: 'Magasinier' };

/**
 * Comptes du site : vendeurs et magasiniers (gérant), gérants (propriétaire,
 * directeur), directeurs (propriétaire, sans site : tous les sites). En vue
 * « Tous les sites », tout le personnel de la compagnie est listé.
 * Les rôles de compagnie ne sont gérés que par le propriétaire.
 * Chaque compte reçoit un code provisoire à 4 chiffres ; un membre qui a
 * perdu son code apparaît « Code demandé » et se voit poser un nouveau code provisoire.
 */
export function Utilisateurs() {
  const { hasRole, lectureSeule, me } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [nouveau, setNouveau] = useState(false);
  const [reinit, setReinit] = useState<Membre | null>(null);
  const proprio = hasRole('ROLE_OWNER');
  const direction = hasRole('ROLE_DIRECTOR');
  const tousLesSites = !me?.activeSite;

  const basculer = async (m: Membre) => {
    try {
      await api(m['@id'], { method: 'PATCH', body: { status: m.status === 'active' ? 'suspended' : 'active' } });
      toast(m.status === 'active' ? 'Accès suspendu.' : 'Accès rétabli.');
      await qc.invalidateQueries({ queryKey: ['table', '/api/memberships'] });
    } catch (e) {
      toast(messageErreur(e));
    }
  };

  return (
    <>
      <Head
        titre="Utilisateurs"
        sousTitre={tousLesSites ? `Personnel de ${me?.activeCompany?.name ?? 'la compagnie'}, tous les sites` : `Comptes du site ${me?.activeSite?.name ?? ''} et leur rôle`}
        actions={<button type="button" className="btn pri" disabled={lectureSeule || (tousLesSites && !proprio)} title={tousLesSites && !proprio ? 'Entrez dans un site pour y créer un compte' : undefined} onClick={() => setNouveau(true)}><Icon name="plus" />Nouveau compte</button>}
      />
      <section className="card">
        <DataTable<Membre>
          path="/api/memberships"
          colonnes={[
            { titre: 'Nom', rendu: (m) => <b>{m.user.fullName}</b> },
            { titre: 'Téléphone', rendu: (m) => afficherTelephone(m.user.phone) },
            { titre: 'Rôle', rendu: (m) => ROLES[m.role] ?? m.role },
            ...(direction ? [{ titre: 'Site', rendu: (m: Membre) => m.siteName ?? <i className="muted">Tous les sites</i> }] : []),
            { titre: 'Équipe', rendu: (m) => m.user.shift ?? '—' },
            { titre: 'Code', rendu: (m) => (m.user.codeRequestedAt ? <span title={`Demandé le ${dateHeure(m.user.codeRequestedAt)}`}><Badge tone="t-amber">Code demandé</Badge></span> : null) },
            { titre: 'Accès', rendu: (m) => (m.status === 'active' ? <Badge tone="t-green">Actif</Badge> : <Badge tone="t-red">Suspendu</Badge>) },
            { titre: '', rendu: (m) => (!['owner', 'director'].includes(m.role) || proprio) && !lectureSeule ? (
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                {m.user.id !== me?.id ? <button type="button" className={m.user.codeRequestedAt ? 'btn sm pri' : 'btn sm'} onClick={() => setReinit(m)}>Réinitialiser le code</button> : null}
                {m.user.id !== me?.id ? <AsyncButton type="button" className="btn sm" onClick={() => basculer(m)}>{m.status === 'active' ? 'Suspendre' : 'Rétablir'}</AsyncButton> : null}
              </div>
            ) : null },
          ]}
        />
      </section>
      {reinit ? <ReinitialiserCode target={{ ...reinit.user, platform: false }} path={reinit.user['@id']} onClose={() => setReinit(null)} onDone={() => qc.invalidateQueries({ queryKey: ['table', '/api/memberships'] })} /> : null}
      {nouveau ? <NouveauCompte proprio={proprio} direction={direction} tousLesSites={tousLesSites} onClose={() => setNouveau(false)} onDone={() => qc.invalidateQueries({ queryKey: ['table', '/api/memberships'] })} /> : null}
    </>
  );
}

function NouveauCompte({ proprio, direction, tousLesSites, onClose, onDone }: { proprio: boolean; direction: boolean; tousLesSites: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  // Sans site actif, seul un rôle de compagnie (directeur) peut être créé.
  const [f, setF] = useState({ firstName: '', name: '', phone: '', role: tousLesSites ? 'director' : 'seller', shift: 'day' });
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const ok = async () => {
    try {
      await api('/api/users', { method: 'POST', body: f });
      toast(`Compte créé. Code provisoire ${CODE_PROVISOIRE} (envoyé par WhatsApp) : à remplacer à la première connexion.`);
      await onDone();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.violations.length) setErreurs(e.fieldErrors());
      else toast(messageErreur(e));
    }
  };
  return (
    <Modal titre="Nouveau compte" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Annuler</button><AsyncButton type="button" className="btn pri" onClick={() => ok()}>Créer</AsyncButton></>}>
      <div className="form">
        <div className="g2">
          <Champ label="Prénom"><input className="input" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Champ>
          <Champ label="Nom" erreur={erreurs.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Champ>
          <Champ label="Téléphone (identifiant de connexion)" erreur={erreurs.phone} plein><TelephoneInput value={f.phone} onChange={(phone) => setF({ ...f, phone })} /></Champ>
          <Champ label="Rôle"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {tousLesSites ? null : (
              <>
                <option value="seller">Vendeur</option>
                <option value="storekeeper">Magasinier</option>
                {direction ? <option value="manager">Gérant</option> : null}
              </>
            )}
            {proprio ? <option value="director">Directeur (tous les sites)</option> : null}
          </select></Champ>
          <Champ label="Équipe"><select className="input" value={f.shift} onChange={(e) => setF({ ...f, shift: e.target.value })}><option value="day">Jour</option><option value="evening">Soir</option></select></Champ>
        </div>
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>Code provisoire : <b>{CODE_PROVISOIRE}</b>, envoyé par WhatsApp. La personne choisira son propre code à sa première connexion.</p>
      </div>
    </Modal>
  );
}

