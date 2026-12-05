import { Navigate } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { aRoleCompagnie, hasRole, profileOf, type Profil } from '@/auth/roles';
import { NoAccess } from '@/pages/NoAccess';
import { AppLayout } from './AppLayout';

/**
 * Une branche de routes par rôle. Un profil qui n'a pas le rôle voit le bloc
 * « accès refusé » (le serveur reste seul juge et répond 403).
 */
export function Espace({ role, profil }: { role: string; profil: Profil }) {
  const { roles, me } = useAuth();
  if (!hasRole(roles, role)) {
    const reel = profileOf(roles);
    if (!reel) return <Navigate to="/connexion" replace />;
    return (
      <AppLayout profil={reel}>
        <NoAccess profil={reel} />
      </AppLayout>
    );
  }
  // Plateforme : aucun site ; OWNER / DIRECTOR : « Tous les sites » possible.
  const siteRequis = !['admin', 'support', 'owner', 'director'].includes(profil);
  if (siteRequis && !me?.activeSite) {
    if (aRoleCompagnie(roles)) return <AppLayout profil={profil} siteRequis />;
    if ((me?.sites.length ?? 0) > 0) return <Navigate to="/choisir-site" replace />;
    return <div className="center"><div className="card"><h2>Aucun site actif</h2><p className="muted">Votre compte n'est rattaché à aucun site actif.</p></div></div>;
  }
  return <AppLayout profil={profil} />;
}
