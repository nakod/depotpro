# DépôtPro — Frontend : plan de mise en œuvre par lots

**PWA React** (installable sur téléphone, tablette et ordinateur, utilisable hors ligne) qui consomme l'API `../backend/`. Une seule application ; chaque rôle a **son espace** (README § Rôles et espaces). Ce document décrit, lot par lot, tout ce qu'il faut construire et d'où vient chaque choix.

Documents d'entrée : `../README.md`, `../docs/schema-base-de-donnees.md` (§4 stockage dans le téléphone, §5 vente hors ligne), la **maquette** `../template/` (écrans, styles, icônes, données de démo), `../backend/PLAN-PAR-LOTS.md` (ressources de l'API par lot).

---

## 0. Règle de ce plan : rien d'inventé

Chaque brique reprend une PWA maison existante. La colonne « Source » indique le fichier à lire avant d'écrire. Ce qui n'existe dans aucun projet est marqué **[nouveau]** ou **[adaptation]** et listé au §3.

### 0.1 Projets de référence

| Projet | Chemin | Ce qu'on y prend |
|---|---|---|
| **auto-moto portal** | `C:\wamp64\www\auto-moto\portal` | **Référence principale** : React 19 + Vite 6 + TypeScript, React Router 7, TanStack Query 5, `vite-plugin-pwa`, client HTTP maison (`src/api/http.ts` : jeton, renouvellement unique sur 401, erreurs problem+json), `src/api/session.ts`, types générés depuis l'OpenAPI (`openapi-typescript`), `src/auth/{AuthProvider,roles}.ts`, menu par profil (`src/navigation.ts`), gardes `RequireAuth` / `RequireRole` (`src/App.tsx`), file hors ligne (`src/offline/queue.ts`), mise à jour proposée (`components/AppStatus.tsx`), impression (`layout/print.css`), tests Vitest |
| **qoutur tailor** | `C:\wamp64\www\qoutur-repo\tailor` | **Hors-ligne et impersonation** : cache TanStack Query persistant dans IndexedDB (`src/lib/queryClient.ts` avec `idb-keyval` et `@tanstack/query-async-storage-persister`), identité du cache par compte (`cacheIdentity`), préchargement des écrans (`src/lib/offline.ts` : `useOfflineSync`, `useOnline`, `requireOnline`), jeton d'impersonation en `sessionStorage` (`src/lib/tokenStore.ts`), bandeau (`features/impersonation/ImpersonationBanner.tsx`), installation (`features/install/`), `VITE_BASE` pour un sous-dossier (`vite.config.ts`) |
| **Maquette DépôtPro** | `../template/` | Charte (`assets/style.css` : variables de couleurs, composants carte, KPI, tableaux, ticket, menu latéral réductible), icônes SVG (`assets/app.js` : objet `I`), données de démonstration, comportement des écrans (`initVente`, `initInventaire`…) |
| Backend DépôtPro | `../backend/` | Contrat : `openapi.json` exporté à chaque lot (`php bin/console api:openapi:export --output=../frontend/openapi.json`) |

### 0.2 Correspondance espaces ↔ maquette

| Espace (route) | Rôle | Écrans de la maquette |
|---|---|---|
| `/vente` | Vendeur | `vente.html`, `caisse.html` (sa caisse) |
| `/magasin` | Magasinier | `appro.html`, `inventaire.html`, `stocks.html` (sans valeurs) |
| `/gerant` | Gérant | `index.html`, `stocks.html`, `clients.html`, `caisse.html`, `appro.html`, `inventaire.html`, `vente.html`, `rapports.html`, `parametres.html` |
| `/proprietaire` | Propriétaire | `index.html` (consolidé), `rapports.html`, `parametres.html` |
| `/support` | Support (impersonator) | **[nouveau]** : recherche, diagnostic, « se connecter en tant que » |
| `/admin` | Super-admin | **[nouveau]** : dépôts, abonnements, appareils, synchro, audit |
| `/connexion`, `/deverrouiller`, `/changer-code` | tous | `connexion.html` |

### 0.3 Règle de livraison d'un lot

Comme dans auto-moto : un lot démarre quand le lot backend dont il dépend est livré (colonne « API » de chaque lot) ; il se livre avec ses écrans, ses tests Vitest et la mise à jour de `README.md`. Les entrées de menu d'un lot pas encore livré affichent « bientôt disponible » (auto-moto : `NavItem.lot` + `ComingSoonPage`).

Ordre : 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9. Jalons au §4.

---

## 1. Architecture cible

### 1.1 Stack

| | Choix | Source |
|---|---|---|
| Framework | React 19 + Vite 6 + TypeScript 5.8 | auto-moto `portal/package.json` |
| Navigation | React Router 7 (`createBrowserRouter`) | auto-moto `src/App.tsx` |
| Données | TanStack Query 5 + client HTTP maison | auto-moto `src/api/http.ts` |
| Types de l'API | `openapi-typescript` → `src/api/schema.d.ts` | auto-moto (`npm run api:types`) |
| PWA | `vite-plugin-pwa` (manifeste, service worker Workbox, mise à jour proposée) | auto-moto `vite.config.ts` |
| Données hors ligne | IndexedDB via `idb-keyval` + `@tanstack/query-async-storage-persister` + `@tanstack/react-query-persist-client` | qoutur `src/lib/queryClient.ts` |
| Interface | **Styles de la maquette** (`style.css` repris en feuille globale + modules CSS par composant), icônes SVG de la maquette | maquette ; modules CSS : auto-moto `layout/AppLayout.module.css` — voir §3 |
| Tests | Vitest + jsdom + Testing Library | auto-moto `vite.config.ts` (`test`) |

### 1.2 Arborescence

Reprise d'auto-moto (`src/api`, `src/auth`, `src/components`, `src/layout`, `src/pages`, `src/offline`) avec un dossier de pages par espace :

```
frontend/
├── .env.example          VITE_API_PROXY (dev), VITE_API_URL (prod), VITE_BASE (sous-dossier)
├── README.md
├── index.html
├── openapi.json          exporté par le backend
├── public/icons/         icônes PWA 192, 512, maskable
├── vite.config.ts
└── src/
    ├── api/              http.ts, session.ts, errors.ts, types.ts, schema.d.ts (généré)
    ├── auth/             AuthProvider.tsx, roles.ts (miroir de la hiérarchie du backend), pin.ts
    ├── offline/          db.ts (idb-keyval), queue.ts (file d'envoi), sync.ts, referentiel.ts, useOnline.ts
    ├── components/       DataTable, Kpi, Badge, Gauge, Toast, ConfirmDialog, OnlineBadge, ImpersonationBanner…
    ├── layout/           AppLayout (menu latéral réductible + topbar mobile de la maquette), print.css
    ├── navigation.ts     menu par espace
    ├── theme/            style.css de la maquette, icons.tsx (objet I de app.js)
    ├── pages/
    │   ├── auth/         Connexion, Deverrouiller (PIN), ChangerCode, ChoisirDepot
    │   ├── vente/        Vente, MaCaisse
    │   ├── magasin/      Reception, Inventaire, Casse, Stock
    │   ├── gerant/       TableauDeBord, Stocks, Clients, Caisse, Validations, Utilisateurs, Appareils
    │   ├── proprietaire/ TableauDeBord, Rapports, Parametres, Interventions
    │   ├── support/      Recherche, Diagnostic, Impersonation
    │   └── admin/        Depots, Abonnements, Appareils, Synchro, Audit
    ├── App.tsx           routes + gardes
    └── main.tsx
```

---

## 2. Les lots

---

### Lot 0 — Socle de l'application

**API** : backend Lot 0 (`/api/docs`, `openapi.json`).

| # | Étape | Source |
|---|---|---|
| 0.1 | `npm create vite@latest frontend -- --template react-ts` ; dépendances : `react-router`, `@tanstack/react-query`, `openapi-fetch` ; dev : `vite-plugin-pwa`, `openapi-typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@types/node` | auto-moto `portal/package.json` |
| 0.2 | Scripts `dev`, `build` (`tsc -b && vite build`), `lint` (`tsc -b --noEmit`), `test` (`vitest run`), `api:types` | auto-moto `package.json` (`scripts`) |
| 0.3 | `vite.config.ts` : alias `@` → `src`, proxy `/api` vers l'API en dev (même origine, pas de CORS), `base` depuis `VITE_BASE`, découpage des bibliothèques (`manualChunks`), configuration Vitest | auto-moto `vite.config.ts` ; `VITE_BASE` : qoutur `vite.config.ts` |
| 0.4 | PWA : manifeste (nom DépôtPro, `lang: fr`, `display: standalone`, couleurs de la maquette `#10231C` / `#0F7B5F`, icônes 192 / 512 / maskable), Workbox (`navigateFallback`, `navigateFallbackDenylist: [/^\/api\//]` — **l'API n'est jamais mise en cache par le service worker**), polices Google en `StaleWhileRevalidate` | auto-moto `vite.config.ts` ; polices : qoutur `vite.config.ts` |
| 0.5 | `registerType: 'prompt'` + `UpdatePrompt` : une nouvelle version est proposée, jamais imposée en pleine vente | auto-moto `components/AppStatus.tsx` |
| 0.6 | Thème : `style.css` de la maquette copié dans `src/theme/` (variables, cartes, KPI, tableaux, badges, ticket, menu réductible) ; icônes : objet `I` de `app.js` converti en composant `<Icon name="…">` | `../template/assets/style.css`, `app.js` |
| 0.7 | `AppLayout` : menu latéral, bouton rond de réduction en haut à cheval sur le bord (mémorisé), topbar et tiroir sur mobile — comportement identique à la maquette | `../template/assets/app.js` (`renderNav`) |
| 0.8 | Client HTTP `src/api/http.ts` : jeton `Authorization`, renouvellement **une seule fois** même si plusieurs requêtes reçoivent 401, erreurs problem+json converties en `ApiError`, message réseau en français | auto-moto `src/api/http.ts`, `errors.ts` |
| 0.9 | Erreurs de validation de l'API affichées sous les champs (`violations[].propertyPath`) | auto-moto `components/serverForm.ts` (`applyServerErrors`) |
| 0.10 | `main.tsx` : `QueryClient` (pas de nouvelle tentative sur 4xx, `refetchOnWindowFocus: false`) | auto-moto `src/main.tsx` |
| 0.11 | Composants : `DataTable` (pagination, recherche `q`, tri), `Kpi`, `Badge`, `Gauge`, `Toast`, `ConfirmDialog` reprenant les classes de la maquette | auto-moto `components/{DataTable,feedback}.tsx` ; rendu : maquette |
| 0.12 | `.env.example` commenté (`VITE_API_PROXY`, `VITE_API_URL`, `VITE_BASE`), `README.md` (stack, démarrage, commandes, structure) | auto-moto `portal/.env.example`, `README.md` ; qoutur (`VITE_BASE`) |

**Acceptation** : `npm run build` passe ; l'application s'installe sur un téléphone et s'ouvre sans réseau (écran de connexion) ; une nouvelle version est proposée.

---

### Lot 1 — Connexion, espaces par rôle, appareil et PIN

**API** : backend Lot 1.

| # | Étape | Source |
|---|---|---|
| 1.1 | `src/api/session.ts` : jeton (1 h) et jeton de rafraîchissement (30 j) en `localStorage`, en mémoire si le stockage est indisponible ; dépôt actif lu dans le claim du jeton | auto-moto `src/api/session.ts` (`schoolFromToken`) |
| 1.2 | Écran Connexion (téléphone au format local `97 00 00 00` → `+22997000000`, ou email) aux couleurs de `connexion.html` | auto-moto `pages/LoginPage.tsx` ; maquette `connexion.html` |
| 1.3 | `AuthProvider` : charge `/api/me`, expose `me`, `logout`, `switchDepot` ; retour à la connexion quand le jeton ne peut plus être renouvelé | auto-moto `auth/AuthProvider.tsx`, `http.ts` (`onSessionExpired`) |
| 1.4 | `auth/roles.ts` : hiérarchie **identique** au `security.yaml` du backend (`ROLE_SUPER_ADMIN → ROLE_IMPERSONATOR` ; `ROLE_PROPRIETAIRE → ROLE_GERANT → ROLE_VENDEUR, ROLE_MAGASINIER`), `hasRole`, `profileOf` | auto-moto `auth/roles.ts` |
| 1.5 | Redirection après connexion vers l'espace du rôle principal : `/admin`, `/support`, `/proprietaire`, `/gerant`, `/vente`, `/magasin` | README § Rôles et espaces ; gardes : auto-moto `App.tsx` (`RequireAuth`, `RequireRole`) |
| 1.6 | `navigation.ts` : menu par espace, entrées des lots non livrés marquées `lot: N` → « bientôt disponible » | auto-moto `src/navigation.ts`, `pages/ComingSoonPage.tsx` |
| 1.7 | Choix du dépôt actif (propriétaire multi-dépôts) : nouveau jeton par `refresh` avec `depot` | auto-moto `pages/ChooseSchoolPage.tsx`, `refreshSession(school)` |
| 1.8 | Première connexion : changement de mot de passe obligatoire | auto-moto `pages/ChangeCodePage.tsx` |
| 1.9 | **Appareil** : identifiant UUID généré à la première ouverture et gardé ; préfixe de ticket reçu de l'API à l'enregistrement par le gérant | **[nouveau]** (schéma §3.1) |
| 1.10 | **Déverrouillage par PIN hors ligne** : empreintes des PIN des utilisateurs de l'appareil téléchargées en ligne ; sans réseau, l'utilisateur choisit son nom et tape son PIN, vérifié localement ; le jeton est renouvelé au retour du réseau | **[nouveau]** (schéma §4) |
| 1.11 | Page « Mon compte » : mot de passe, PIN | auto-moto `pages/AccountPage.tsx` |
| 1.12 | Tests : `roles.test.ts` (hiérarchie), renouvellement unique du jeton | auto-moto `api/http.test.ts`, `utils.test.ts` |

**Acceptation** : chaque compte de démonstration arrive dans son espace avec son menu ; une vendeuse déjà connectée rouvre l'application sans réseau avec son PIN.

---

### Lot 2 — Données hors ligne et synchronisation

**API** : backend Lot 3 (référentiel, `updated[after]`) et Lot 6 (`/api/sync`).

| # | Étape | Source |
|---|---|---|
| 2.1 | `QueryClient` persistant dans IndexedDB (`idb-keyval` + `createAsyncStoragePersister`), `gcTime: Infinity`, `networkMode: 'always'` sur les mutations | qoutur `src/lib/queryClient.ts` |
| 2.2 | **Identité du cache** : chaque enregistrement porte le compte (et le dépôt) ; un cache d'un autre compte est ignoré au lancement ; cache vidé à la déconnexion | qoutur `cacheIdentity()`, `clearLocalCache()` |
| 2.3 | Préchargement du référentiel (produits, prix courants, clients et soldes, fournisseurs, stock) à la connexion puis toutes les 15 min en ligne ; **différentiel** par `updated[after]=<dernière synchro>` ; suppressions appliquées | qoutur `src/lib/offline.ts` (`useOfflineSync`, intervalle 15 min) ; différentiel : backend Lot 3.4 |
| 2.4 | `useOnline()` + pastille « Hors ligne » dans l'en-tête ; `requireOnline(action)` pour les actions réservées au réseau (validation d'inventaire, prix, utilisateurs) | qoutur `useOnline`, `requireOnline` ; auto-moto (pastille « Hors ligne ») |
| 2.5 | **File d'envoi** (`offline/queue.ts`) : opérations `{id (UUID), type, charge, creeLe}` dans l'ordre ; envoi groupé à `/api/sync` au retour du réseau, à la réouverture et toutes les minutes ; retrait des opérations `appliquee`, affichage des `rejetee` / `conflit` | auto-moto `src/offline/queue.ts` (`enqueue`, `flushQueue`) — **[adaptation]** : stockage IndexedDB au lieu de `localStorage` (volume des ventes) et envoi par lot |
| 2.6 | **Stock local** = dernier stock serveur + opérations locales non envoyées (affiché partout) | schéma §4 ; **[nouveau]** |
| 2.7 | Brouillons (ticket ou inventaire en cours) gardés dans IndexedDB : survivent à la fermeture de l'application | schéma §4 ; **[nouveau]** |
| 2.8 | Indicateur « N opérations en attente · dernière synchro à HH:MM » dans le menu | qoutur `useOfflineSyncedAt` |
| 2.9 | Tests : une opération envoyée deux fois n'est retirée qu'une fois ; un cache d'un autre compte n'est pas relu | — |

**Acceptation** : en mode avion, l'application affiche catalogue, clients et stock ; les opérations faites partent seules au retour du réseau.

---

### Lot 3 — Espace Vendeur (`/vente`)

**API** : backend Lots 5 et 6.

| # | Étape | Source |
|---|---|---|
| 3.1 | Écran **Nouvelle vente** : grille de produits (recherche, pastilles de couleur), ticket (client, lignes ±, vides rapportés, emballages manquants « payer la consigne / au compte », sous-total, consigne, total), modes de paiement, crédit et « au compte » désactivés pour le client comptoir | maquette `vente.html` + `app.js` (`initVente`) |
| 3.2 | Calculs identiques côté PWA (affichage) et côté API (vérité) : consigne = casiers manquants × `consigneCasier` du dépôt | maquette `app.js` ; backend Lot 5.3 |
| 3.3 | Validation : en ligne → `POST /api/ventes` ; hors ligne → file d'envoi (`vente.creer`) avec UUID et numéro de ticket `C1-000231` tirés sur l'appareil ; stock local mis à jour aussitôt | schéma §5 ; backend Lots 5.2 et 6 |
| 3.4 | Impression du ticket 80 mm : feuille d'impression dédiée (`@media print`) ; PDF de l'API quand le réseau est là | auto-moto `layout/print.css` ; backend Lot 5.8 |
| 3.5 | Ouverture de caisse (fond de caisse) au début de l'équipe | maquette `caisse.html` |
| 3.6 | **Ma caisse** : attendus par mode, saisie des espèces comptées, écart affiché (juste / manquant / excédent), justification, clôture (file d'envoi si hors ligne) | maquette `caisse.html` + `app.js` (`initCaisse`) |
| 3.7 | Consultation du solde d'un client (lecture seule) | README § Vendeur |
| 3.8 | Mise en page tablette / téléphone : ticket sous la grille sur petit écran | maquette (`.split-r` responsive) |
| 3.9 | Tests : total de la vente de la maquette (10 Beaufort + 5 Coca, 12 vides) ; crédit refusé au comptoir | maquette `app.js` |

**Acceptation** : une vendeuse enchaîne 10 ventes en mode avion, imprime les tickets, et tout remonte sans doublon au retour du réseau.

---

### Lot 4 — Espace Magasinier (`/magasin`)

**API** : backend Lots 4, 7 et 8.

| # | Étape | Source |
|---|---|---|
| 4.1 | **Réception fournisseur** : fournisseur, numéros du document (selon la question 40 du questionnaire), photo du document (caméra), quantités comptées **sans voir la facture**, vides rendus | maquette `appro.html` ; téléversement / caméra : auto-moto `components/ImageCropUpload.tsx` ; backend Lot 7 |
| 4.2 | **Inventaire** : comptage pleins + vides, mode aveugle (théorique masqué), saisie hors ligne possible, envoi pour validation | maquette `inventaire.html` + `app.js` (`initInventaire`) |
| 4.3 | **Casse** : produit, quantité, motif | maquette `stocks.html` (mouvement « Casse ») |
| 4.4 | **Stock** : pleins et vides par produit, sans valeurs financières | maquette `stocks.html` ; groupes de sérialisation du backend |
| 4.5 | Mise en page tablette, gros boutons (saisie debout dans le magasin) | maquette (`.numin`, `.seg`) |

**Acceptation** : un magasinier compte une réception et un inventaire sur tablette, sans réseau, sans jamais voir les quantités théoriques.

---

### Lot 5 — Espace Gérant (`/gerant`)

**API** : backend Lots 4 à 9 et 11.

| # | Étape | Source |
|---|---|---|
| 5.1 | **Tableau de bord** : KPI du jour, CA 7 jours (barres), « À traiter aujourd'hui » (alertes), dernières ventes, niveaux de stock | maquette `index.html` + `app.js` (`initDash`) ; backend Lot 11.1 |
| 5.2 | **Stocks & emballages** : onglets stock plein / vides / mouvements, recherche, statut (OK, stock bas, rupture proche) | maquette `stocks.html` (`initStocks`) |
| 5.3 | **Clients & crédits** : liste, fiche (dette, emballages dus, plafond, retard, historique), encaisser un paiement, retour d'emballages, relance | maquette `clients.html` (`initClients`) ; backend Lot 9 |
| 5.4 | **Caisse** : sessions de l'équipe, clôture, rapport PDF | maquette `caisse.html` ; backend Lot 5.7 |
| 5.5 | **Validations** : réceptions et inventaires en attente, motifs d'écart, validation (en ligne uniquement) | maquette `inventaire.html` (validation) ; backend Lots 7.5 et 8.3 |
| 5.6 | Accès aux écrans Vente et Magasin (le gérant hérite des deux rôles) | README § Gérant |
| 5.7 | **Utilisateurs** (vendeurs, magasiniers) et **Appareils** (enregistrement, préfixe de ticket, désactivation, état de synchro) | maquette `parametres.html` (onglets Utilisateurs, Paiements & matériel) |
| 5.8 | **Paramètres** du dépôt : informations, consigne, catalogue et prix, alertes WhatsApp, paiements | maquette `parametres.html` (`initParametres`) |

**Acceptation** : le gérant retrouve chaque écran de la maquette, alimenté par l'API.

---

### Lot 6 — Espace Propriétaire (`/proprietaire`)

**API** : backend Lots 10, 11 et 2.7.

| # | Étape | Source |
|---|---|---|
| 6.1 | Tableau de bord consolidé (tous ses dépôts) et par dépôt | maquette `index.html` ; backend Lot 11.3 |
| 6.2 | **Rapports** : période (7 jours, mois, trimestre), CA, marge, casiers, pertes, évolution, modes de paiement, ventes par produit, bilan emballages, vendeurs, journal des pertes ; export CSV | maquette `rapports.html` (`initRapports`) ; backend Lot 11.2 |
| 6.3 | Validation des écarts importants ; paramètres sensibles (prix, consigne, alertes) | README § Propriétaire |
| 6.4 | **Interventions du support** sur ses dépôts (qui, quand, motif, durée) | backend Lot 2.7 |
| 6.5 | Pensé pour le téléphone (consultation à distance) | README § Propriétaire |

**Acceptation** : un propriétaire de deux dépôts compare leurs rapports depuis son téléphone.

---

### Lot 7 — Espace Support et impersonation (`/support`)

**API** : backend Lot 2.

| # | Étape | Source |
|---|---|---|
| 7.1 | Recherche d'un dépôt puis d'un utilisateur | qoutur `features/impersonation/{CompanySelectPage,TailorSelectPage}.tsx` |
| 7.2 | Fiche diagnostic : appareils, dernière synchro, opérations en attente / rejetées | backend Lot 6.6 |
| 7.3 | « Se connecter en tant que » : motif obligatoire (et case « écriture » pour le Super-admin) → jeton d'impersonation en **`sessionStorage`**, prioritaire sur le jeton normal, sans jeton de rafraîchissement ; à l'expiration, retour à la recherche | qoutur `lib/tokenStore.ts` (`saveImpersonation`, `isImpersonating`) |
| 7.4 | **Bandeau rouge permanent** « Vous êtes connecté en tant que … — Quitter » ; « Quitter » appelle `DELETE` puis rend le jeton d'origine | qoutur `ImpersonationBanner.tsx` |
| 7.5 | En impersonation : **aucune persistance hors ligne** (cache d'identité `imp:` jamais relu, file d'envoi désactivée), actions d'écriture masquées en lecture seule | qoutur `cacheIdentity()` (préfixe `imp:`) ; README § Impersonation |
| 7.6 | Historique de ses propres sessions | backend Lot 2.7 |

**Acceptation** : un Support voit exactement l'écran d'une vendeuse, ne peut rien modifier, et rien de cette session ne reste sur l'appareil.

---

### Lot 8 — Espace Super-admin (`/admin`)

**API** : backend Lot 13.

| # | Étape | Source |
|---|---|---|
| 8.1 | Dépôts : liste, création avec propriétaire, suspension | auto-moto `pages/admin/AdminSchoolsPage.tsx` |
| 8.2 | Abonnements et modules (Essentiel, Contrôle, Premium) | `../docs/propositions-innovation-depot-boissons.md` §5 |
| 8.3 | Appareils de tous les dépôts, supervision de la synchro (retards, conflits) | backend Lot 13.1 |
| 8.4 | Comptes plateforme (Support, Super-admin) et dépôts confiés à chaque Support | backend Lot 2.1 (`SupportDepot`) |
| 8.5 | Journal d'audit global, journal des impersonations | qoutur portail admin (`/api/admin/impersonation-logs`) |
| 8.6 | Accès au Support (hérite d'`ROLE_IMPERSONATOR`) | README § Hiérarchie |

**Acceptation** : le Super-admin crée un dépôt et son propriétaire, qui se connecte aussitôt.

---

### Lot 9 — Qualité, installation et mise en production

| # | Étape | Source |
|---|---|---|
| 9.1 | Page / bandeau d'installation (Android : invite native ; iOS : mode d'emploi « Partager → Sur l'écran d'accueil ») | qoutur `features/install/{InstallBanner,InstallPage}.tsx`, `lib/install.ts` |
| 9.2 | Tests Vitest : calculs de vente et d'inventaire, file d'envoi, rôles, client HTTP | auto-moto (`*.test.ts`) |
| 9.3 | Essai terrain : coupures réseau réelles, imprimante 80 mm, tablette du magasin | `../docs/questionnaire-visite-depot-boissons.md` (relevé technique) |
| 9.4 | Build de production, déploiement (racine ou sous-dossier avec `VITE_BASE`), HTTPS obligatoire (service worker) | qoutur `vite.config.ts`, `Dockerfile`, `nginx.conf` |
| 9.5 | `README.md` : démarrage, commandes, structure, comptes de démonstration | auto-moto `portal/README.md` |

**Acceptation** : installation sur un téléphone Android et un iPhone de test, une journée de ventes simulée avec coupures, aucune perte.

---

## 3. Points à valider (non couverts par un projet existant)

| # | Point | Proposition | Lot |
|---|---|---|---|
| 1 | Bibliothèque d'interface | Garder **les styles de la maquette** (déjà validés visuellement) plutôt que Mantine (auto-moto) ou Tailwind (qoutur). Alternative : Mantine avec un thème aux couleurs de la maquette | 0 |
| 2 | File d'envoi en IndexedDB et envoi par lot | auto-moto garde sa file en `localStorage` et envoie action par action ; une caisse peut accumuler beaucoup de ventes | 2 |
| 3 | PIN hors ligne | Empreintes téléchargées, vérifiées localement (dépend du backend Lot 1.9) | 1 |
| 4 | Stock local calculé (serveur + opérations en attente) | Nécessaire pour ne pas vendre « à l'aveugle » hors ligne | 2 |
| 5 | Impression du ticket hors ligne | `window.print()` avec feuille 80 mm ; à tester sur l'imprimante du dépôt | 3 |

## 4. Jalons (alignés sur le backend)

| Jalon | Lots frontend | Lots backend | Ce qu'on peut montrer |
|---|---|---|---|
| J1 | 0, 1 | 0 à 3 | Application installable, connexion par rôle, espaces et menus, PIN hors ligne |
| J2 | 2, 3 | 4 à 6 | Vente et caisse hors ligne, synchronisation sans doublon |
| J3 | 4, 5 | 7 à 9 | Réception, inventaire à l'aveugle, espace gérant complet |
| J4 | 6, 7, 8, 9 | 10 à 13 | Propriétaire, support et impersonation, super-admin, mise en production |
