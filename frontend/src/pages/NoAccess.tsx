import { Link } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { profileOf } from '@/auth/roles';
import { premierePage } from '@/navigation';
import { Icon } from '@/theme/icons';

/**
 * Page interdite au profil (bloc `noaccess` de la maquette) : cadenas, message,
 * lien vers la première page de son menu. Le serveur reste seul juge (403).
 */
export function NoAccess({ profil }: { profil?: ReturnType<typeof profileOf> }) {
  const { me, roles } = useAuth();
  const p = profil ?? profileOf(roles);
  const cible = p ? premierePage(p, !!me?.activeSite) : { to: '/', label: 'Accueil' };
  return (
    <div className="noaccess">
      <span className="ini" style={{ width: 56, height: 56, display: 'grid', placeItems: 'center' }}>
        <Icon name="lock" />
      </span>
      <h2 style={{ margin: 0 }}>Vous n'avez pas accès à cette page</h2>
      <p style={{ margin: 0, color: 'var(--muted)' }}>Elle n'est pas prévue pour votre profil. Demandez à votre gérant si vous en avez besoin.</p>
      <Link className="btn pri" to={cible.to}>
        Aller à « {cible.label} »
      </Link>
    </div>
  );
}
