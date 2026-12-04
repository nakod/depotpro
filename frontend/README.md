# DépôtPro — PWA (frontend)

Application **React + Vite + TypeScript**, installable (PWA) et utilisable **hors ligne**, qui consomme l'API `../backend/`. Une seule application ; chaque rôle a **son espace**. Plan de réalisation : [`PLAN-PAR-LOTS.md`](PLAN-PAR-LOTS.md).

## Stack

| | |
|---|---|
| Framework | React 19, Vite 6, TypeScript 5.8 |
| Navigation | React Router 7 (une branche de routes par rôle, gardes `RequireAuth` / `Espace`) |
| Données | TanStack Query 5 + client HTTP maison (`src/api/http.ts`) |
| Hors ligne | Cache TanStack persistant dans IndexedDB, file d'envoi IndexedDB → `POST /api/sync` |
| PWA | `vite-plugin-pwa` (manifeste, service worker Workbox, mise à jour proposée) |
| Interface | Styles de la maquette (`src/theme/style.css`) et ses icônes (`src/theme/icons.tsx`) |
| Tests | Vitest + jsdom + fake-indexeddb |

## Démarrage

```bash
npm install
cp .env.example .env        # VITE_API_PROXY = adresse de l'API (WampServer par défaut)
npm run dev                 # http://localhost:5180
```

En développement, Vite relaie `/api` (et les IRI `/depotpro/backend/public/api/…` de WampServer) vers l'API : même origine, pas de CORS.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement (port 5180) |
| `npm run build` | Vérification TypeScript + build de production (`dist/`, service worker) |
| `npm run preview` | Sert le build de production |
| `npm run lint` | Vérification TypeScript |
| `npm test` | Tests Vitest |
| `npm run api:types` | Régénère `src/api/schema.d.ts` depuis `openapi.json` (exporté par le backend) |

## Comptes de démonstration

Comptes dépôt : code **`2580`** ; Super-admin et Support : mot de passe **`DepotPro2026!`** (voir `../backend/README.md`).

| Téléphone | Rôle | Arrive sur |
|---|---|---|
| `90 00 00 01` | Super-admin | `/admin` |
| `90 00 00 02` | Support | `/support` |
| `97 00 00 01` | Propriétaire (2 sites) | `/proprietaire` (« Tous les sites ») |
| `97 00 00 07` | Directrice (2 sites) | `/direction` (« Tous les sites ») |
| `97 00 00 08` | Gérant de 2 sites | « Choisir un site », puis `/gerant` |
| `97 00 00 02` | Gérant | `/gerant` |
| `97 00 00 03` | Vendeuse | `/vente` |
| `97 00 00 04` | Magasinier | `/magasin` |

## Espaces

| Route | Rôle | Écrans |
|---|---|---|
| `/vente` | Vendeur | **Ventes**, Ma caisse, Clients ; les réglages sont dans le menu profil. Lot 0 : l'écran de saisie actuel tient lieu de liste jusqu'au lot 2 |
| `/magasin` | Magasinier | **Produits**, **Achats**, Inventaire, Casse ; menu profil pour Mon compte. Lot 0 : l'écran de réception actuel tient lieu de liste et de saisie jusqu'au lot 3 |
| `/gerant` | Gérant | **Accueil**, Ventes, Achats, Produits, Inventaire, Clients, Caisses, Rapports ; réglages (Mon compte, Utilisateurs, Appareils, Paramètres) dans le menu profil. Lot 0 : les écrans actuels tiennent lieu de listes jusqu'aux lots 2, 3 et 6 |
| `/admin/connexion` | Super-admin, Support | Connexion de l'équipe DépôtPro (email ou téléphone + mot de passe), distincte de `/connexion` (code à 4 chiffres des dépôts) |
| `/choisir-site` | Tous (après la connexion) | Choix de la compagnie (si plusieurs) puis du site, ou « Tous les sites » (propriétaire, directeur) ; le bloc du site en haut du menu permet de changer ensuite de site sans se reconnecter |
| `/proprietaire` | Propriétaire | « Tous les sites » : Accueil consolidé et Rapports ; une fois dans un site, le menu du gérant. Menu profil : Mon compte, Utilisateurs, Appareils, Paramètres, Ma compagnie, Aide du support, Historique |
| `/direction` | Directeur | Mêmes écrans que le propriétaire, sans « Ma compagnie » ni l'aide du support |
| `/support` | Support | **Recherche**, Interventions ; menu profil pour Mon compte. En trois étapes : compagnie, puis site, puis utilisateur (« Se connecter en tant que », lecture seule) ; diagnostic d'un site. Seul le Support se connecte en tant qu'un client |
| `/admin` | Super-admin | Menu : Compagnies, Produits (catalogue commun), Appareils, Synchro ; menu profil : Mon compte, Comptes, Pays, Interventions, Historique. Arrivée sur la liste des **compagnies** ; menu « Actions » de chaque ligne : sites, récapitulatif, abonnement, ajout d'un site, suspension. `/admin/compagnies/:id` : la compagnie et ses sites (récapitulatif, diagnostic, suspension) ; `/admin/compagnies/:id/recap?site=` : récapitulatif en consultation. Création d'une compagnie en un formulaire (site et propriétaire créés en même temps, code 2508) |

## Boutons d'action

Tout bouton qui envoie quelque chose au serveur est un `AsyncButton` (`src/components/AsyncButton.tsx`) : dès le clic il se grise et affiche un spinner jusqu'à la réponse, et les clics suivants sont ignorés (une seule requête, pas de doublon). Son `onClick` renvoie la promesse de l'action (`onClick={() => enregistrer()}`, sans `void`) ; pour un bouton `type="submit"`, passer `busy={envoi}`.

## Hors ligne

- Le **service worker** met en cache l'application (jamais l'API) : elle s'ouvre sans réseau.
- Le **référentiel** (produits, prix, stock, clients, fournisseurs) est téléchargé à la connexion puis toutes les 15 minutes, en différentiel (`updated[after]`), et gardé dans IndexedDB. Le cache porte l'identité du compte et du dépôt : un autre compte ne le relit jamais.
- **Ventes, paiements, casses, comptages, ouverture / clôture de caisse** faits sans réseau partent dans la **file d'envoi** (UUID par opération, numéro de ticket tiré sur l'appareil `C1-000231`) ; envoi groupé à `/api/sync` au retour du réseau, à l'ouverture et toutes les minutes. Les opérations rejetées restent affichées.
- **Stock local** = stock serveur + opérations en attente (on ne vend pas « à l'aveugle »).
- **Brouillons** (ticket, inventaire, réception) gardés dans IndexedDB.
- **Connexion par code à 4 chiffres** (mot de passe pour l’équipe DépôtPro) ; premier accès et code réinitialisé : écran « Choisissez votre code » ; « Code oublié » prévient le responsable.
- **Déverrouillage par le même code** à la réouverture, vérifié localement (empreinte bcrypt) ; session de 4 h fixes.
- En **impersonation** : jeton en `sessionStorage`, bandeau rouge, aucune persistance, file d'envoi désactivée.

## Déploiement

`npm run build` puis servir `dist/` en **HTTPS** (obligatoire pour le service worker), avec repli de toutes les routes vers `index.html`. Sous-dossier : `VITE_BASE=/depotpro/`. API sur un autre domaine : `VITE_API_URL=https://api.exemple.bj` et `CORS_ALLOW_ORIGIN` côté backend.

## Structure

```
src/
├── api/          http.ts (jeton, renouvellement unique, erreurs), session.ts, errors.ts, types.ts, schema.d.ts (généré)
├── auth/         AuthProvider, roles.ts (miroir de security.yaml), device.ts (appareil, tickets, empreintes de code), code.ts (règles du code)
├── offline/      queryClient (cache persistant), queue (file d'envoi), referentiel, stockLocal, db, useOnline, useFile
├── components/   ui (Kpi, Badge, Gauge, Modal…), DataTable, Toast, AppStatus (mise à jour, hors ligne, bandeau),
│                 socle des maquettes : StatCards, ListPage, Drawer, Combo, CategoryChips, ProductTiles, QtyStepper,
│                 Steps, AmountInput, PaymentRows, PasswordInput, NewProductDrawer, BarChart, HBars
├── layout/       AppLayout (menu réductible, menu profil, tiroir mobile, cloche), EditorLayout (saisie plein écran), print.css (ticket 80 mm)
├── lib/          calculs (vente, caisse, inventaire), format, uuid
├── pages/        auth, vente, magasin, gerant, proprietaire, support, admin
├── navigation.ts menu par espace
└── App.tsx       routes et gardes
```
