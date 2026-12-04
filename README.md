# DépôtPro

Logiciel de gestion pour les **dépôts de boissons** (bière, sucreries, eau) au Bénin. Il suit les ventes au casier, le stock de pleins, le stock d'**emballages vides consignés**, les crédits clients (en argent et en casiers), les réceptions fournisseur, les inventaires et la caisse (espèces, MTN MoMo, Moov Money).

Le but est de **fermer les fuites** (vols, écarts de caisse, casiers non rendus) et de donner au propriétaire une vue fiable de son dépôt, même à distance.

Chaque utilisateur se connecte avec son compte et arrive sur **l'espace de son rôle** : il ne voit que les écrans et les actions qui le concernent.

---

## Contenu du dépôt

| Dossier | Contenu |
|---|---|
| `template/` | Maquette HTML/CSS/JS statique, à données fictives. C'est la référence visuelle et fonctionnelle des écrans (voir `template/LISEZMOI.txt`). |
| `docs/` | Questionnaire de visite d'un dépôt et propositions d'innovation (comptage caméra, preuve vidéo, alertes WhatsApp, comptage à l'aveugle…). |
| `backend/` | Backend **Symfony + API Platform**. Plan de réalisation : [`backend/PLAN-PAR-LOTS.md`](backend/PLAN-PAR-LOTS.md). |
| `frontend/` | Frontend **React** en **PWA** (installable sur téléphone et tablette, utilisable hors ligne). Plan de réalisation : [`frontend/PLAN-PAR-LOTS.md`](frontend/PLAN-PAR-LOTS.md). |

---

## Architecture cible

```
 ┌──────────────────────────┐        HTTPS / JSON-LD        ┌──────────────────────────────┐
 │  PWA React (frontend/)   │  ───────────────────────────► │  API Platform (backend/)     │
 │  · un espace par rôle    │  ◄─────────────────────────── │  · Symfony + Doctrine        │
 │  · Service Worker        │        jeton JWT              │  · sécurité par rôle         │
 │  · file d'attente        │                               │  · règles métier (consigne,  │
 │    hors ligne (IndexedDB)│                               │    écarts, plafonds)         │
 └──────────────────────────┘                               └──────────────┬───────────────┘
                                                                           │
                                                   MySQL / MariaDB ◄───────┤
                                                   WhatsApp (alertes) ◄────┤
                                                   MTN MoMo / Moov ◄───────┘
```

### Backend : `backend/`

- **Symfony 7** + **API Platform 4**, **Doctrine ORM**, base **MySQL / MariaDB** (WampServer en local).
- Authentification **JWT** (LexikJWTAuthenticationBundle) avec jeton de rafraîchissement.
- Les droits sont portés par les ressources : `security: "is_granted('ROLE_SELLER')"` sur les opérations, et des **extensions Doctrine** qui limitent les données au dépôt de l'utilisateur (et à sa caisse pour un vendeur). Seuls les rôles plateforme (Super-admin, Support) voient plusieurs dépôts.
- **Impersonation** par jeton JWT court et tracé (voir la section Rôles).
- Les règles métier vivent côté serveur (State Processors) : calcul de la consigne, mise à jour des stocks plein et vide, contrôle du plafond de crédit, calcul des écarts d'inventaire et de caisse. La PWA n'est jamais la source de vérité.
- Chaque mouvement est **horodaté et attribué** à un utilisateur (journal d'audit), ce qui permet plus tard d'y rattacher un extrait vidéo.
- Messenger pour les tâches asynchrones : alertes WhatsApp, rapport journalier, rapprochement mobile money.

### Frontend : `frontend/`

- **React** + **Vite** + **TypeScript**, `vite-plugin-pwa` (Service Worker, manifeste, installation).
- **React Router** : une branche de routes par rôle, protégée par un garde qui lit le rôle du jeton.
- **TanStack Query** pour les appels à l'API ; le client peut être généré à partir du schéma OpenAPI d'API Platform.
- **Mode hors ligne** pour la vente et l'inventaire : les opérations sont stockées dans IndexedDB puis envoyées au retour du réseau (coupures fréquentes sur site).
- Le style reprend la maquette `template/assets/style.css` (variables de couleur, composants carte, KPI, tableaux, ticket).

---

## Rôles et espaces

Après connexion, l'utilisateur est redirigé vers la page d'accueil de son rôle. Un rôle supérieur hérite des droits des rôles inférieurs (`role_hierarchy`).

Il y a deux niveaux :

- les **rôles plateforme** (Super-admin, Support), réservés à l'équipe qui édite et exploite DépôtPro : ils ne sont rattachés à aucun dépôt ;
- les **rôles dépôt** (Propriétaire, Gérant, Vendeur, Magasinier) : ils ne voient que les données de leur(s) dépôt(s).

| Rôle | Code Symfony | Espace PWA | Pour qui |
|---|---|---|---|
| Super-admin | `ROLE_SUPER_ADMIN` | `/admin` | L'éditeur : administre toute la plateforme |
| Support (impersonator) | `ROLE_IMPERSONATOR` | `/support` | L'équipe d'assistance : se connecte « en tant que » un utilisateur pour l'aider |
| Propriétaire | `ROLE_OWNER` | `/proprietaire` | Le patron, souvent à distance |
| Gérant | `ROLE_MANAGER` | `/gerant` | Le responsable du dépôt sur place |
| Vendeur | `ROLE_SELLER` | `/vente` | Le caissier ou la caissière |
| Magasinier | `ROLE_STOREKEEPER` | `/magasin` | L'agent qui reçoit, range et compte |

### Super-admin : `/admin`

Administration de la plateforme, tous dépôts confondus. Il n'effectue pas d'opérations de vente ou de stock en son nom : pour agir dans un dépôt, il passe par l'impersonation (voir plus bas).

- Dépôts : création, suspension, rattachement au propriétaire
- Comptes propriétaires et comptes de l'équipe plateforme (support, autres super-admins)
- Abonnements et packs (Essentiel, Contrôle, Premium), activation des modules
- Appareils enregistrés : liste, désactivation d'un appareil perdu ou volé
- Catalogue de produits commun (marques, formats), proposé aux dépôts
- Supervision : état de la synchronisation des appareils, opérations en conflit, envois WhatsApp
- Journal d'audit global, y compris toutes les sessions d'impersonation
- Hérite du rôle Support : peut se connecter « en tant que » n'importe quel utilisateur de dépôt

### Support (impersonator) : `/support`

L'assistance aux clients. Son seul pouvoir particulier est de **voir l'application exactement comme un utilisateur la voit**, pour reproduire un problème ou guider quelqu'un.

- Recherche d'un dépôt ou d'un utilisateur (nom, téléphone)
- Fiche de diagnostic : appareils, dernière synchronisation, opérations en attente ou rejetées
- Bouton **« Se connecter en tant que »** : ouvre l'espace de l'utilisateur ciblé
- Historique de ses propres sessions d'impersonation

### Propriétaire : `/proprietaire`

Consultation et contrôle, depuis son téléphone.

- Tableau de bord : CA du jour, stock, emballages, créances, alertes *(maquette : `index.html`)*
- Rapports : CA, marges, ventes par produit, bilan des emballages, pertes et écarts *(`rapports.html`)*
- Validation des écarts importants (inventaire, caisse, réception)
- Paramètres sensibles : prix, consigne, utilisateurs, alertes WhatsApp *(`parametres.html`)*

### Gérant : `/gerant`

Pilotage quotidien du dépôt ; il accède à tous les écrans opérationnels.

- Tableau de bord et alertes *(`index.html`)*
- Stocks et emballages, mouvements *(`stocks.html`)*
- Clients et crédits : plafond, relances, retours d'emballages, encaissement de créances *(`clients.html`)*
- Validation des inventaires et des réceptions, choix des motifs d'écart
- Clôture de caisse de l'équipe *(`caisse.html`)*, rapports de son dépôt
- Gestion des comptes vendeurs et magasiniers

### Vendeur : `/vente`

Un écran pensé pour la vitesse, sur tablette ou téléphone.

- Nouvelle vente : produits, ticket, vides rapportés, consigne, paiement espèces / MoMo / Moov / crédit *(`vente.html`)*
- Consultation du solde d'un client (lecture seule)
- Clôture de **sa** caisse : comptage des espèces, écart calculé par le système *(`caisse.html`)*
- Pas d'accès aux prix d'achat, aux marges ni aux rapports

### Magasinier : `/magasin`

Les flux physiques de casiers.

- Réception fournisseur : quantités reçues, vides rendus *(`appro.html`)*
- Inventaire en **comptage à l'aveugle** : il saisit ce qu'il compte sans voir le stock théorique *(`inventaire.html`)*
- Déclaration de casse
- Consultation du stock (sans valeurs financières) *(`stocks.html`)*

### Impersonation (« se connecter en tant que »)

L'impersonation permet à un membre de la plateforme d'utiliser l'application **avec l'identité et les droits d'un autre utilisateur**, sans connaître son mot de passe.

**Qui peut le faire :** `ROLE_IMPERSONATOR` et `ROLE_SUPER_ADMIN` (qui en hérite). Dans Symfony, `ROLE_IMPERSONATOR` hérite de `ROLE_ALLOWED_TO_SWITCH`.

**Fonctionnement avec JWT :** l'API étant sans session, on n'utilise pas le `switch_user` classique de Symfony. L'impersonateur appelle `POST /api/impersonations` avec l'utilisateur ciblé et un motif ; l'API renvoie un **jeton JWT court (30 minutes)** dont le sujet est l'utilisateur ciblé et qui porte une revendication `impersonator` (la personne réelle). `DELETE /api/impersonations/{id}` met fin à la session ; la PWA reprend alors le jeton d'origine.

**Garde-fous :**

- **Motif obligatoire** (numéro de ticket d'assistance ou explication), enregistré avec la session.
- **Cibles interdites :** un compte plateforme (Super-admin ou Support) ne peut pas être impersonné ; un Support n'intervient que sur les dépôts qui lui sont confiés (le Super-admin sur tous).
- **Lecture seule par défaut :** en impersonation, le Support ne peut ni encaisser, ni valider, ni modifier. Seul un Super-admin peut ouvrir une session **en écriture**, et chaque écriture porte son identifiant (`impersonateur_id`) en plus de celui de l'utilisateur ciblé.
- **Toujours bloqué** en impersonation : changer le code ou le mot de passe, modifier les rôles, ouvrir une autre impersonation.
- **En ligne uniquement :** le jeton emprunté n'est jamais gardé pour le hors-ligne, et aucune opération n'est mise en file d'attente sous une identité empruntée.
- **Traçabilité :** début, fin, motif, cible et adresse IP vont au journal d'audit ; le propriétaire peut consulter les interventions du support sur son dépôt.
- **Visibilité :** la PWA affiche un bandeau rouge permanent « Vous êtes connecté en tant que Grâce A. (vendeuse) — Quitter ».

### Matrice des droits (résumé)

| Action | Super-admin | Support | Propriétaire | Gérant | Vendeur | Magasinier |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Créer / suspendre un dépôt | ✓ | — | — | — | — | — |
| Gérer abonnements et modules | ✓ | — | — | — | — | — |
| Gérer les comptes plateforme | ✓ | — | — | — | — | — |
| Se connecter « en tant que » | ✓ (lecture ou écriture) | ✓ (lecture seule) | — | — | — | — |
| Voir l'état de synchro des appareils | ✓ | ✓ | — | ✓ (son dépôt) | — | — |
| Désactiver un appareil | ✓ | — | ✓ | ✓ | — | — |
| Encaisser une vente | — | — | — | ✓ | ✓ | — |
| Vendre à crédit (dans le plafond) | — | — | — | ✓ | ✓ | — |
| Dépasser un plafond / annuler un ticket | — | — | ✓ | ✓ | — | — |
| Réceptionner une livraison | — | — | — | ✓ | — | ✓ |
| Saisir un inventaire | — | — | — | ✓ | — | ✓ |
| Valider les écarts | — | — | ✓ | ✓ | — | — |
| Clôturer une caisse | — | — | — | ✓ | ✓ (la sienne) | — |
| Modifier prix, consigne, seuils | — | — | ✓ | ✓ | — | — |
| Voir marges et rapports | ✓ (tous dépôts) | — | ✓ | ✓ | — | — |
| Gérer les utilisateurs du dépôt | ✓ | — | ✓ | ✓ (hors propriétaire) | — | — |
| Consulter le journal d'audit | ✓ (global) | ✓ (ses sessions) | ✓ (son dépôt) | — | — | — |

Les opérations de dépôt marquées « — » pour le Super-admin restent possibles **uniquement par une impersonation en écriture**, pour qu'elles soient toujours attribuées à un utilisateur du dépôt et à l'intervenant réel.

### Hiérarchie Symfony

```yaml
# backend/config/packages/security.yaml
role_hierarchy:
    ROLE_SUPER_ADMIN:  [ROLE_IMPERSONATOR]
    ROLE_IMPERSONATOR: [ROLE_ALLOWED_TO_SWITCH]
    ROLE_OWNER: [ROLE_MANAGER]
    ROLE_MANAGER:       [ROLE_SELLER, ROLE_STOREKEEPER]
```

Les rôles plateforme n'héritent **pas** des rôles dépôt : un Super-admin n'est pas automatiquement Gérant, il ne peut donc pas agir dans un dépôt sans laisser de trace d'impersonation.

---

## Modèle de données (ressources API)

Le schéma détaillé (tables, colonnes, diagramme, fonctionnement hors ligne et synchronisation) est dans [`docs/schema-base-de-donnees.md`](docs/schema-base-de-donnees.md).

| Ressource | Rôle |
|---|---|
| `Depot` | Un dépôt (nom, ville, IFU, horaires d'équipe, consigne par casier). Prévu pour plusieurs dépôts par propriétaire. |
| `Utilisateur` | Compte, rôle, dépôt, équipe. |
| `Produit` | Nom, format, catégorie, prix d'achat et de vente, seuil d'alerte, consigné ou non. |
| `Stock` | Pleins et vides par produit et par dépôt. |
| `Client` | Type (maquis, bar, hôtel…), plafond de crédit, solde en argent, solde en casiers. |
| `Fournisseur` | SOBEBRA, etc. |
| `Vente` / `LigneVente` | Ticket, client, lignes, vides rapportés, consigne, mode de paiement. |
| `Reception` / `LigneReception` | Bon de livraison, quantités facturées et comptées, vides rendus. |
| `Inventaire` / `LigneInventaire` | Comptage pleins et vides, écarts, motifs, validation. |
| `MouvementStock` | Journal de toutes les entrées et sorties (vente, réception, casse, inventaire). |
| `MouvementEmballage` | Journal des casiers vides (client, fournisseur, dépôt). |
| `SessionCaisse` / `Paiement` | Ouverture, clôture, montants attendus et comptés, écart, paiements de créances. |
| `Alerte` | Événement à notifier (stock bas, écart, retard client, activité hors horaires). |

---

## Démarrage

### Voir la maquette

Ouvrir `template/connexion.html` dans un navigateur, ou via WampServer : `http://localhost/depotpro/template/connexion.html`.

### Backend

```bash
cd backend
composer install
cp .env.example .env              # DB_*, JWT_PASSPHRASE, APP_SECRET
php bin/console lexik:jwt:generate-keypair   # sous Windows : voir backend/README.md (openssl de WSL)
php bin/console doctrine:database:create
php bin/console doctrine:migrations:migrate
php bin/console doctrine:fixtures:load       # données de démonstration
vendor/bin/phpunit                           # 72 tests fonctionnels et unitaires
```

API servie par WampServer : `http://localhost/depotpro/backend/public/api` (documentation : `/api/docs`).

### Frontend

```bash
cd frontend
npm install
cp .env.example .env              # VITE_API_PROXY=http://localhost/depotpro/backend/public
npm run dev                       # http://localhost:5180
npm test                          # tests Vitest
```

### Comptes de démonstration

Téléphone au format local accepté. Comptes dépôt : **code à 4 chiffres** ; Super-admin et Support : **mot de passe**, sur la page dédiée **`/admin/connexion`**.

| Rôle | Téléphone | Connexion | Espace |
|---|---|---|---|
| Super-admin | `90 00 00 01` | mot de passe **`DepotPro2026!`** | `/admin` |
| Support | `90 00 00 02` | mot de passe **`DepotPro2026!`** | `/support` |
| Propriétaire (Fifadji + Calavi) | `97 00 00 01` | code **`2580`** | `/proprietaire` |
| Gérant (Fifadji) | `97 00 00 02` | code **`2580`** | `/gerant` |
| Vendeuse (Fifadji) | `97 00 00 03` | code **`2580`** | `/vente` |
| Magasinier (Fifadji) | `97 00 00 04` | code **`2580`** | `/magasin` |
| Gérante (Calavi) | `97 00 00 05` | code **`2580`** | `/gerant` |
| Vendeur (Calavi) | `97 00 00 06` | code **`2580`** | `/vente` |

Base migrée sans recharger les données de démonstration : les comptes dépôt se connectent une dernière fois avec **`DepotPro2026!`**, puis choisissent leur code. Les comptes créés dans l'application reçoivent un **code provisoire** choisi par leur responsable (voir [`backend/README.md`](backend/README.md#comptes-de-démonstration)).

## Feuille de route

1. **Socle** : API Platform, authentification JWT, rôles, ressources `Depot`, `Utilisateur`, `Produit`, `Stock` ; espace Super-admin minimal (création de dépôts et de propriétaires) et impersonation, utile dès les premiers tests.
2. **Vente et caisse** : espace Vendeur hors ligne, consigne, paiements, clôture de caisse.
3. **Magasin** : réception, inventaire à l'aveugle, casse.
4. **Clients et crédits** : plafonds, emballages dus, relances.
5. **Pilotage** : espaces Gérant et Propriétaire, rapports, alertes WhatsApp.
6. **Options** (voir `docs/`) : rapprochement automatique mobile money, comptage caméra au quai, preuve vidéo par mouvement.
