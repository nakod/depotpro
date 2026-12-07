import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { connexionPour, espaceDe, profileOf } from '@/auth/roles';
import { AdminSignin } from '@/pages/auth/AdminSignin';
import { UpdatePrompt } from '@/components/AppStatus';
import { Espace } from '@/layout/Espace';
import { redirectionsDe } from '@/navigation';
import { Abonnements } from '@/pages/admin/Abonnements';
import { AppareilsAdmin, Synchro } from '@/pages/admin/AppareilsAdmin';
import { Catalogue } from '@/pages/admin/Catalogue';
import { Comptes } from '@/pages/admin/Comptes';
import { PaysAdmin } from '@/pages/admin/PaysAdmin';
import { Depots } from '@/pages/admin/Depots';
import { CompagnieAdmin, RecapCompagnie } from '@/pages/admin/CompagnieAdmin';
import { ChoisirSite } from '@/pages/auth/ChoisirSite';
import { Compagnie } from '@/pages/proprietaire/Compagnie';
import { ChangerCode } from '@/pages/auth/ChangerCode';
import { CodeOublie } from '@/pages/auth/CodeOublie';
import { Connexion } from '@/pages/auth/Connexion';
import { Deverrouiller } from '@/pages/auth/Deverrouiller';
import { MonCompte } from '@/pages/auth/MonCompte';
import { Appareils } from '@/pages/gerant/Appareils';
import { Caisses } from '@/pages/gerant/Caisses';
import { Clients } from '@/pages/clients/Clients';
import { Parametres } from '@/pages/gerant/Parametres';
import { Rapports } from '@/pages/gerant/Rapports';
import { Accueil as AccueilGerant } from '@/pages/gerant/Accueil';
import { ErreurRoute, PageErreur } from '@/pages/Erreur';
import { TableauDeBord } from '@/pages/gerant/TableauDeBord';
import { Utilisateurs } from '@/pages/gerant/Utilisateurs';
import { Casse } from '@/pages/magasin/Casse';
import { Inventaires } from '@/pages/inventaire/Inventaires';
import { NouvelInventaire } from '@/pages/inventaire/NouvelInventaire';
import { Produits } from '@/pages/produits/Produits';
import { Audit } from '@/pages/proprietaire/Audit';
import { Interventions } from '@/pages/proprietaire/Interventions';
import { Diagnostic } from '@/pages/support/Diagnostic';
import { RechercheSupport } from '@/pages/support/Recherche';
import { MaCaisse } from '@/pages/vente/MaCaisse';
import { Ventes } from '@/pages/vente/Ventes';
import { NouvelleVente } from '@/pages/vente/NouvelleVente';
import { Achats } from '@/pages/achats/Achats';
import { NouvelAchat } from '@/pages/achats/NouvelAchat';
import { Fournisseurs } from '@/pages/fournisseurs/Fournisseurs';
import { Categories } from '@/pages/categories/Categories';

/**
 * Connecté, déverrouillé, code personnel choisi (sinon écran « Choisissez votre
 * code »), puis contexte choisi (écran « Choisir un site » après la connexion).
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { connecte, chargement, verrouille, me, choixAFaire } = useAuth();
  const location = useLocation();
  if (chargement) return <div className="center">Chargement…</div>;
  if (!connecte) return <Navigate to={connexionPour(location.pathname)} replace state={{ from: location.pathname }} />;
  if (verrouille) return <Deverrouiller />;
  if (me?.mustChangePassword && location.pathname !== '/changer-code') return <Navigate to="/changer-code" replace />;
  if (!me?.mustChangePassword && choixAFaire && location.pathname !== '/choisir-site') return <Navigate to="/choisir-site" replace />;
  return <>{children}</>;
}

/**
 * Page qui exige un site actif (opérations, paramètres du site) : en vue
 * « Tous les sites », le propriétaire / directeur choisit d'abord un site.
 */
function SiteRequis({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  if (me?.activeSite) return <>{children}</>;
  return <ChoisirSite integre message="Cette page concerne un seul site : choisissez celui dans lequel vous voulez entrer." />;
}

/** Propriétaire / directeur entrés dans un site : menu et accueil du gérant. */
function Accueil() {
  const { roles, connecte, me } = useAuth();
  if (!connecte) return <Navigate to="/connexion" replace />;
  const profil = profileOf(roles);
  if ((profil === 'owner' || profil === 'director') && me?.activeSite) return <Navigate to="/gerant" replace />;
  return <Navigate to={espaceDe(roles)} replace />;
}

function Publique({ plateforme = false }: { plateforme?: boolean }) {
  const { connecte, roles, verrouille } = useAuth();
  if (connecte && !verrouille) return <Navigate to={espaceDe(roles)} replace />;
  return plateforme ? <AdminSignin /> : <Connexion />;
}

export const venteRoutes = [
  { index: true, element: <Ventes nouveau="/vente/nouvelle" /> },
  { path: 'nouvelle', element: <NouvelleVente liste="/vente" profil="seller" /> },
  { path: 'caisse', element: <MaCaisse /> },
  { path: 'clients', element: <Clients /> },
  { path: 'compte', element: <MonCompte /> },
];

export const magasinRoutes = [
  { index: true, element: <Navigate to="/magasin/produits" replace /> },
  { path: 'produits', element: <Produits inventaire="/magasin/inventaire/nouveau" /> },
  { path: 'achats', element: <Achats nouveau="/magasin/achats/nouveau" /> },
  { path: 'achats/nouveau', element: <NouvelAchat liste="/magasin/achats" profil="storekeeper" /> },
  { path: 'inventaire', element: <Inventaires nouveau="/magasin/inventaire/nouveau" /> },
  { path: 'inventaire/nouveau', element: <NouvelInventaire liste="/magasin/inventaire" /> },
  { path: 'casse', element: <Casse /> },
  { path: 'compte', element: <MonCompte /> },
  ...redirectionsDe('/magasin').map((r) => ({ path: r.path, element: <Navigate to={r.to} replace /> })),
];

export const gerantRoutes = [
  { index: true, element: <AccueilGerant /> },
  { path: 'ventes', element: <Ventes nouveau="/gerant/ventes/nouvelle" /> },
  { path: 'ventes/nouvelle', element: <NouvelleVente liste="/gerant/ventes" profil="manager" /> },
  { path: 'achats', element: <Achats nouveau="/gerant/achats/nouveau" /> },
  { path: 'achats/nouveau', element: <NouvelAchat liste="/gerant/achats" profil="manager" /> },
  { path: 'produits', element: <Produits inventaire="/gerant/inventaire/nouveau" /> },
  { path: 'inventaire', element: <Inventaires nouveau="/gerant/inventaire/nouveau" /> },
  { path: 'inventaire/nouveau', element: <NouvelInventaire liste="/gerant/inventaire" /> },
  { path: 'clients', element: <Clients /> },
  { path: 'fournisseurs', element: <Fournisseurs /> },
  { path: 'categories', element: <Categories /> },
  { path: 'caisses', element: <Caisses /> },
  { path: 'rapports', element: <Rapports /> },
  { path: 'utilisateurs', element: <Utilisateurs /> },
  { path: 'appareils', element: <Appareils /> },
  { path: 'parametres', element: <Parametres /> },
  { path: 'compte', element: <MonCompte /> },
  // Anciennes routes (favoris) : redirection, pas de 404.
  ...redirectionsDe('/gerant').map((r) => ({ path: r.path, element: <Navigate to={r.to} replace /> })),
];

/** Espace du propriétaire (/proprietaire) et du directeur (/direction) : mêmes écrans, sauf la compagnie et le support. */
function pilotageRoutes(proprietaire: boolean) {
  return [
    { index: true, element: <TableauDeBord consolide /> },
    { path: 'rapports', element: <Rapports /> },
    { path: 'gestion', element: <Navigate to="/gerant" replace /> },
    { path: 'parametres', element: <SiteRequis><Parametres /></SiteRequis> },
    { path: 'utilisateurs', element: <Utilisateurs /> },
    { path: 'appareils', element: <SiteRequis><Appareils /></SiteRequis> },
    ...(proprietaire
      ? [
          { path: 'compagnie', element: <Compagnie /> },
          { path: 'interventions', element: <Interventions /> },
        ]
      : []),
    { path: 'audit', element: <Audit /> },
    { path: 'compte', element: <MonCompte /> },
    ...redirectionsDe(proprietaire ? '/proprietaire' : '/direction').map((r) => ({ path: r.path, element: <Navigate to={r.to} replace /> })),
  ];
}

const router = createBrowserRouter(
  [
    { path: '/connexion', element: <Publique /> },
    { path: '/admin/connexion', element: <Publique plateforme /> },
    { path: '/code-oublie', element: <CodeOublie /> },
    { path: '/changer-code', element: <RequireAuth><ChangerCode /></RequireAuth> },
    { path: '/choisir-site', element: <RequireAuth><ChoisirSite /></RequireAuth> },
    {
      element: <RequireAuth><Outlet /></RequireAuth>,
      children: [
        { path: '/', element: <Accueil /> },
        {
          path: '/vente',
          element: <Espace role="ROLE_SELLER" profil="seller" />,
          children: venteRoutes,
        },
        {
          path: '/magasin',
          element: <Espace role="ROLE_STOREKEEPER" profil="storekeeper" />,
          children: magasinRoutes,
        },
        { path: '/gerant', element: <Espace role="ROLE_MANAGER" profil="manager" />, children: gerantRoutes },
        {
          path: '/proprietaire',
          element: <Espace role="ROLE_OWNER" profil="owner" />,
          children: pilotageRoutes(true),
        },
        { path: '/direction', element: <Espace role="ROLE_DIRECTOR" profil="director" />, children: pilotageRoutes(false) },
        {
          path: '/support',
          element: <Espace role="ROLE_IMPERSONATOR" profil="support" />,
          children: [
            { index: true, element: <RechercheSupport /> },
            { path: 'diagnostic/:id', element: <Diagnostic /> },
            { path: 'historique', element: <Interventions path="/api/support/impersonations" titre="Mes interventions" /> },
            { path: 'compte', element: <MonCompte /> },
          ],
        },
        {
          path: '/admin',
          element: <Espace role="ROLE_SUPER_ADMIN" profil="admin" />,
          children: [
            { index: true, element: <Depots /> },
            { path: 'compagnies/:id', element: <CompagnieAdmin /> },
            { path: 'compagnies/:id/recap', element: <RecapCompagnie /> },
            { path: 'abonnements', element: <Abonnements /> },
            { path: 'appareils', element: <AppareilsAdmin /> },
            { path: 'synchro', element: <Synchro /> },
            { path: 'comptes', element: <Comptes /> },
            { path: 'catalogue', element: <Catalogue /> },
            { path: 'pays', element: <PaysAdmin /> },
            { path: 'diagnostic/:id', element: <Diagnostic /> },
            { path: 'impersonations', element: <Interventions path="/api/admin/impersonations" titre="Impersonations" /> },
            { path: 'audit', element: <Audit global /> },
            { path: 'compte', element: <MonCompte /> },
            ...redirectionsDe('/admin').map((r) => ({ path: r.path, element: <Navigate to={r.to} replace /> })),
          ],
        },
        // Route inconnue : page 404 (maquette erreur.html, lot 12).
        { path: '*', element: <PageErreur code={404} /> },
      ],
    },
  ].map((r) => ({ ...r, errorElement: <ErreurRoute /> })),
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);

export function App() {
  return (
    <>
      <RouterProvider router={router} />
      <UpdatePrompt />
    </>
  );
}
