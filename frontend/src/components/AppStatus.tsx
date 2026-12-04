import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAuth } from '@/auth/AuthProvider';
import { useOnline } from '@/offline/useOnline';
import { AsyncButton } from '@/components/AsyncButton';

/** Nouvelle version proposée, jamais imposée en pleine vente (modèle auto-moto AppStatus). */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update" role="status">
      <span>Nouvelle version de DépôtPro disponible.</span>
      <AsyncButton type="button" onClick={() => updateServiceWorker(true)}>Mettre à jour</AsyncButton>
      <button type="button" style={{ background: 'transparent', color: '#fff' }} onClick={() => setNeedRefresh(false)}>Plus tard</button>
    </div>
  );
}

export function OnlineBadge() {
  const online = useOnline();
  return online ? null : <span className="pastille off">● Hors ligne</span>;
}

/** Bandeau rouge permanent pendant une impersonation (modèle qoutur ImpersonationBanner). */
export function ImpersonationBanner() {
  const { impersonation, me, quitterImpersonation } = useAuth();
  if (!impersonation) return null;
  return (
    <div className="banner-imp" role="alert">
      <span>
        Vous êtes connecté en tant que {me?.fullName ?? impersonation.target} ({impersonation.role.replace(/ROLE_/g, '').toLowerCase()})
        {impersonation.entry ? ' — écriture autorisée' : ' — lecture seule'}
      </span>
      <AsyncButton type="button" onClick={() => quitterImpersonation()}>Quitter</AsyncButton>
    </div>
  );
}
