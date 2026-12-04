import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import { useAuth } from '@/auth/AuthProvider';
import { aRoleCompagnie, connexionPour, espaceDe, hasRole, profileOf, type Profil } from '@/auth/roles';
import { AdminSignin } from '@/pages/auth/AdminSignin';
import { UpdatePrompt } from '@/components/AppStatus';
import { AppLayout } from '@/layout/AppLayout';
import { NoAccess } from '@/pages/NoAccess';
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
import { Caisse } from '@/pages/gerant/Caisse';
import { Clients } from '@/pages/gerant/Clients';
import { Parametres } from '@/pages/gerant/Parametres';
import { Rapports } from '@/pages/gerant/Rapports';
import { Stocks } from '@/pages/gerant/Stocks';
import { TableauDeBord } from '@/pages/gerant/TableauDeBord';
import { Utilisateurs } from '@/pages/gerant/Utilisateurs';
import { Validations } from '@/pages/gerant/Validations';
import { Casse } from '@/pages/magasin/Casse';
import { StockCount } from '@/pages/magasin/Inventaire';
import { PurchaseReceipt } from '@/pages/magasin/Reception';
import { Stock } from '@/pages/magasin/Stock';
import { Audit } from '@/pages/proprietaire/Audit';
import { Interventions } from '@/pages/proprietaire/Interventions';
import { Diagnostic } from '@/pages/support/Diagnostic';
import { RechercheSupport } from '@/pages/support/Recherche';
import { MaCaisse } from '@/pages/vente/MaCaisse';
import { SoldesClients } from '@/pages/vente/SoldesClients';
import { Sale } from '@/pages/vente/Vente';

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

/**
 * Une branche de routes par rôle. Un profil qui n'a pas le rôle voit le bloc
 * « accès refusé » (le serveur reste seul juge et répond 403).
 */
function Espace({ role, profil }: { role: string; profil: Profil }) {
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

const gerantRoutes = [
  { index: true, element: <TableauDeBord /> },
  // Routes cibles du point 12 ; les écrans des lots suivants remplacent les écrans actuels.
  { path: 'ventes', element: <Sale /> },
  { path: 'ventes/nouvelle', element: <Sale /> },
  { path: 'achats', element: <Validations /> },
  { path: 'achats/nouveau', element: <PurchaseReceipt /> },
  { path: 'produits', element: <Stocks /> },
  { path: 'inventaire', element: <StockCount /> },
  { path: 'clients', element: <Clients /> },
  { path: 'caisses', element: <Caisse /> },
  { path: 'rapports', element: <Rapports /> },
  { path: 'utilisateurs', element: <Utilisateurs /> },
  { path: 'appareils', element: <Appareils /> },
  { path: 'parametres', element: <Parametres /> },
  { path: 'compte', element: <MonCompte /> },
  // Anciennes routes (favoris) : redirection, pas de 404.
  { path: 'vente', element: <Navigate to="/gerant/ventes/nouvelle" replace /> },
  { path: 'reception', element: <Navigate to="/gerant/achats/nouveau" replace /> },
  { path: 'stocks', element: <Navigate to="/gerant/produits" replace /> },
  { path: 'validations', element: <Navigate to="/gerant/achats?statut=a_valider" replace /> },
  { path: 'caisse', element: <Navigate to="/gerant/caisses" replace /> },
  { path: 'ma-caisse', element: <Navigate to="/gerant/caisses" replace /> },
  { path: 'alertes', element: <Navigate to="/gerant" replace /> },
];

/** Espace du propriétaire (/proprietaire) et du directeur (/direction) : mêmes écrans, sauf la compagnie et le support. */
function pilotageRoutes(proprietaire: boolean) {
  return [
    { index: true, element: <TableauDeBord consolide /> },
    { path: 'rapports', element: <Rapports /> },
    { path: 'gestion', element: <Navigate to="/gerant" replace /> },
    { path: 'parametres', element: <SiteRequis><Parametres /></SiteRequis> },
    { path: 'utilisateurs', element: <Utilisateurs /> },
    { path: 'appareils', element: <Appareils /> },
    ...(proprietaire
      ? [
          { path: 'compagnie', element: <Compagnie /> },
          { path: 'interventions', element: <Interventions /> },
        ]
      : []),
    { path: 'audit', element: <Audit /> },
    { path: 'compte', element: <MonCompte /> },
    { path: 'validations', element: <Navigate to="/gerant/achats?statut=a_valider" replace /> },
    { path: 'alertes', element: <Navigate to={proprietaire ? '/proprietaire' : '/direction'} replace /> },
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
          children: [
            { index: true, element: <Sale /> },
            { path: 'nouvelle', element: <Sale /> },
            { path: 'caisse', element: <MaCaisse /> },
            { path: 'clients', element: <SoldesClients /> },
            { path: 'compte', element: <MonCompte /> },
          ],
        },
        {
          path: '/magasin',
          element: <Espace role="ROLE_STOREKEEPER" profil="storekeeper" />,
          children: [
            { index: true, element: <Navigate to="/magasin/produits" replace /> },
            { path: 'produits', element: <Stock /> },
            { path: 'achats', element: <PurchaseReceipt /> },
            { path: 'achats/nouveau', element: <PurchaseReceipt /> },
            { path: 'inventaire', element: <StockCount /> },
            { path: 'casse', element: <Casse /> },
            { path: 'compte', element: <MonCompte /> },
            { path: 'reception', element: <Navigate to="/magasin/achats/nouveau" replace /> },
          ],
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
            { path: 'produits', element: <Navigate to="/admin/catalogue" replace /> },
            { path: 'pays', element: <PaysAdmin /> },
            { path: 'diagnostic/:id', element: <Diagnostic /> },
            { path: 'impersonations', element: <Interventions path="/api/admin/impersonations" titre="Impersonations" /> },
            { path: 'audit', element: <Audit global /> },
            { path: 'compte', element: <MonCompte /> },
          ],
        },
        { path: '*', element: <Accueil /> },
      ],
    },
  ],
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
