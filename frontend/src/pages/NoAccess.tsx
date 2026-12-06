import { profileOf } from '@/auth/roles';
import { PageErreur } from '@/pages/Erreur';

/**
 * Page interdite au profil : page d'erreur 403 (maquette erreur.html), dans
 * l'espace de l'utilisateur. Le serveur reste seul juge (403).
 */
export function NoAccess({ profil }: { profil?: ReturnType<typeof profileOf> }) {
  return <PageErreur code={403} integre profil={profil} />;
}
