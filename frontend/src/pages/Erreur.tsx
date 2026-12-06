import { useEffect } from 'react';
import { Link, useNavigate, useRouteError } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { profileOf } from '@/auth/roles';
import { premierePage } from '@/navigation';
import { Icon } from '@/theme/icons';

/**
 * Page d'erreur (maquette erreur.html, lot 12) : encadré sans icône, code en
 * grand, titre, texte, « Retour » et « Aller à l'accueil » (première page du
 * menu du profil). 404 = route inconnue ; 500 = erreur inattendue ; 403 =
 * page non prévue pour le profil.
 */
export const MESSAGES_ERREUR: Record<number, [string, string]> = {
  403: ['Accès refusé', 'Vous n’avez pas les droits pour ouvrir cette page. Demandez à votre gérant.'],
  404: ['Page introuvable', 'Cette page n’existe pas ou a été déplacée.'],
  500: ['Une erreur est survenue', 'Le serveur n’a pas pu traiter la demande. Réessayez dans un instant ; si le problème continue, prévenez votre gérant.'],
};

export function messageErreurPage(code: number): [string, string] {
  return MESSAGES_ERREUR[code] ?? MESSAGES_ERREUR[500];
}

export function Logo() {
  return <div className="logo center-logo"><span className="logo-mark"><Icon name="crate" /></span><span className="brand">DépôtPro</span></div>;
}

export function PageErreur({ code, integre = false, profil: profilImpose }: { code: 403 | 404 | 500; integre?: boolean; profil?: ReturnType<typeof profileOf> }) {
  const { connecte, me, roles } = useAuth();
  const navigate = useNavigate();
  const [titre, texte] = messageErreurPage(code);
  const profil = profilImpose ?? profileOf(roles);
  const accueil = !connecte && !profilImpose ? '/connexion' : profil ? premierePage(profil, !!me?.activeSite).to : '/';
  useEffect(() => {
    document.title = `${titre} · DépôtPro`;
  }, [titre]);
  const carte = (
    <div className="card center-card center-msg">
      <p className="code">{code}</p>
      <h1>{titre}</h1>
      <p>{texte}</p>
      <div className="acts-h center">
        <button type="button" className="btn big" onClick={() => navigate(-1)}>Retour</button>
        <Link className="btn pri big" to={accueil}>Aller à l’accueil</Link>
      </div>
    </div>
  );
  if (integre) return <div className="center-box" style={{ margin: '40px auto' }}>{carte}</div>;
  return <div className="center-page"><main className="center-box"><Logo />{carte}</main></div>;
}

/** Erreur React inattendue sur une route : page 500 (l'erreur reste dans la console). */
export function ErreurRoute() {
  const err = useRouteError();
  useEffect(() => {
    console.error(err);
  }, [err]);
  return <PageErreur code={500} />;
}
