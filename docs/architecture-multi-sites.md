# Architecture multi-compagnies / multi-sites

Statut : **étapes 1, 2 et 3 réalisées ; étape 4 reportée. Tests des étapes 2 et 3 à écrire.** Ce document fixe le modèle cible avant les travaux.

## 1. Décisions prises

| Sujet | Décision |
|---|---|
| Création des compagnies | Le **Super-admin** crée la compagnie, son premier site et le compte du propriétaire. Il ajoute aussi les sites suivants. Il n'y a pas d'inscription en libre-service. |
| Rôles « tous les sites » | Deux rôles : **OWNER** (propriétaire) et **DIRECTOR** (directeur). |
| Données partagées entre les sites | **Produits, fournisseurs et clients** au niveau de la compagnie. Le prix de la compagnie peut être remplacé par un prix propre au site. Le **stock** est tenu par site. |
| Catalogue (4 décembre 2026, à réaliser) | **Produit générique** pour toute la plateforme ; chaque site l'ajoute à **son catalogue** (`dp_site_product`) avec **son prix**, son stock et un historique (`traces`). Un produit introuvable est créé par le site (générique + catalogue). `dp_product_price` et `dp_stock` disparaissent. Voir `ameliorations.md` § 10. |
| Nommage | Tables, colonnes, classes, enums et routes d'API en **anglais**. Préfixe de table **`dp_`** conservé. L'interface reste en français. |
| Données existantes | Aucune donnée réelle. On repart d'**une seule migration initiale** en anglais et la base de dev est recréée avec les données de démo, après sauvegarde. |

## 2. Modèle

```
dp_company ──< dp_site
     │              │
     └──< dp_membership >── dp_user        (dp_user n'a ni company_id ni site_id)
          user_id, company_id, site_id (NULL = tous les sites), role, status
```

### dp_company : la société cliente, abonnée
- `name`, `legal_id` (IFU), `trade_register` (RCCM), `country_id`, `currency`, `logo`, `phone`, `email`, `address`, `status` (active / suspended).
- Elle porte **l'abonnement** : `dp_subscription.company_id`, avec un nombre de sites autorisés.

### dp_site : l'actuel « dépôt »
- `company_id` (obligatoire), `name`, `city`, `address`, `phone`, `country_id`.
- `crate_deposit` (consigne d'un casier), `return_delay_days`, `team_hours`, `alert_preferences`, `status`.
- Toute l'activité est rattachée au site : stock, mouvements, ventes, caisse, inventaires, réceptions, appareils, alertes.

### dp_user : le compte de connexion
- Téléphone (E.164) ou email, plus le code à 4 chiffres (ou le mot de passe pour un compte plateforme).
- Aucun lien direct avec une compagnie ou un site : tout passe par `dp_membership`.

### dp_membership : les rattachements
- `site_id` NULL : rôle de compagnie (OWNER, DIRECTOR), valable sur **tous** les sites, y compris ceux créés plus tard.
- `site_id` renseigné : rôle de site (MANAGER, SELLER, STOREKEEPER). Un gérant peut avoir plusieurs lignes, une par site.
- Contrainte : un rôle de compagnie a `site_id` NULL ; un rôle de site a `site_id` non NULL et ce site appartient à la compagnie.

### Partage compagnie / site

| Donnée | Niveau |
|---|---|
| Produits (catalogue) | Aujourd'hui : compagnie, plus le catalogue commun de la plateforme. **Cible** : produit générique (plateforme) + catalogue par site (`dp_site_product`). |
| Prix | Aujourd'hui : prix de la compagnie (`dp_product_price.site_id` NULL), remplaçable par site. **Cible** : prix par site uniquement, dans `dp_site_product`, historique dans `traces`. |
| Fournisseurs | Compagnie : une seule fiche SOBEBRA. Les jours de livraison peuvent être précisés par site. |
| Clients | Compagnie. Chaque écriture de compte (`dp_customer_ledger_entry`) porte le `site_id`. La dette et les casiers dus se voient au total et par site. |
| Stock, mouvements, ventes, caisse, inventaires, réceptions, appareils | Site |

## 3. Rôles

| Niveau | Rôle | Droits |
|---|---|---|
| Plateforme | `ROLE_SUPER_ADMIN` | Lié à **aucune** compagnie. Administre les compagnies, sites, abonnements, pays et le catalogue commun. Consulte les récaps de toute compagnie ou de tout site en **lecture seule** : aucune opération métier. |
| Plateforme | `ROLE_SUPPORT` | Compagnies confiées (`dp_support_assignment`). Assistance par « se connecter en tant que ». |
| Compagnie | `ROLE_OWNER` | Tous les sites et toutes les opérations, plus le personnel, les paramètres de la compagnie et la consultation de l'abonnement. |
| Compagnie | `ROLE_DIRECTOR` | Tous les sites et toutes les opérations, plus le personnel des sites. Pas d'accès à l'abonnement ni aux paramètres de la compagnie. |
| Site | `ROLE_MANAGER` (gérant) | Son ou ses sites : personnel, prix du site, validations, inventaires. |
| Site | `ROLE_SELLER` (vendeur) | Ventes, encaissements, retours de casiers. |
| Site | `ROLE_STOREKEEPER` (magasinier) | Réceptions, inventaires, mouvements. |

Hiérarchie : `OWNER > DIRECTOR > MANAGER > SELLER, STOREKEEPER`. Les rôles plateforme n'héritent pas des rôles métier.

## 4. Connexion et navigation

Le jeton de connexion porte le **contexte actif** : `company` et `site`. Le `site` peut être vide pour la vue « Tous les sites ».

1. **Un seul site** : l'utilisateur entre directement dans le site.
2. **Plusieurs sites** (gérant multi-sites) :
   - l'écran **« Choisir un site »** s'affiche après le code ;
   - un sélecteur dans l'en-tête permet ensuite de changer de site sans se reconnecter, en rafraîchissant le jeton.
3. **OWNER / DIRECTOR** :
   - il arrive sur **« Tous les sites »**, une vue consolidée : chiffre d'affaires et caisse par site, stocks bas, créances clients, alertes ;
   - toute **opération** (vente, réception, inventaire, caisse) exige d'entrer dans un site, pour que chaque opération appartienne à un site.
4. **Utilisateur de plusieurs compagnies** : le choix de la compagnie s'affiche avant celui du site. C'est un cas rare, mais le modèle le permet.
5. **Super-admin** :
   - il arrive sur le tableau de bord de la plateforme, puis choisit une compagnie, éventuellement un site, et ne voit que des récaps ;
   - le serveur refuse toute écriture métier venant d'un rôle plateforme.
6. **Hors ligne** :
   - un appareil est enregistré sur **un site** ;
   - le cache hors ligne contient le site actif ;
   - changer de site demande du réseau.

## 5. Correspondance des noms (français → anglais)

| Actuel | Cible | Actuel | Cible |
|---|---|---|---|
| dp_depot | dp_site (+ dp_company) | dp_abonnement | dp_subscription |
| dp_utilisateur | dp_user | dp_membership | dp_membership |
| dp_pays | dp_country | dp_support_depot | dp_support_assignment |
| dp_produit | dp_product | dp_prix_produit | dp_product_price |
| dp_stock | dp_stock | dp_mouvement_stock | dp_stock_movement |
| dp_vente | dp_sale | dp_ligne_vente | dp_sale_line |
| dp_paiement | dp_payment | dp_session_caisse | dp_cash_session |
| dp_client | dp_customer | dp_ecriture_client | dp_customer_ledger_entry |
| dp_fournisseur | dp_supplier | dp_reception | dp_purchase_receipt |
| dp_ligne_reception | dp_purchase_receipt_line | dp_inventaire | dp_stock_count |
| dp_ligne_inventaire | dp_stock_count_line | dp_alerte | dp_alert |
| dp_appareil | dp_device | dp_operation_sync | dp_sync_operation |
| dp_sequence | dp_sequence | dp_journal_audit | dp_audit_log |
| dp_session_impersonation | dp_impersonation_session | dp_media_object | dp_media_object |
| dp_refresh_token | dp_refresh_token | dp_scheduled_task | dp_scheduled_task |

Enums (valeurs stockées) :

| Actuel | Cible |
|---|---|
| RoleDepot | Role : owner, director, manager, seller, storekeeper |
| StatutVente | SaleStatus : valid, cancelled |
| ModePaiement | PaymentMethod : cash, mtn_momo, moov_money, credit, bank_transfer |
| TypeMouvementStock | StockMovementType : sale, receipt, customer_return, supplier_return, breakage, count, cancellation, opening |
| TypeEcritureClient | LedgerEntryType : credit_sale, payment, crates_on_account, crates_return, deposit_paid, adjustment, cancellation |
| MotifEcart | DiscrepancyReason : breakage, loss_theft, input_error, gift, unexplained |
| Equipe | Shift : day, evening |
| TypeAlerte | AlertType : low_stock, count_discrepancy, receipt_discrepancy, cash_discrepancy, credit_limit_exceeded, off_hours, negative_stock, suspicious_device_time, rejected_operation, unmatched_payment, late_customer, sale_cancellation, daily_report, code_request |

Les autres enums suivent la même règle : CategorieProduit → ProductCategory, StatutInventaire → StockCountStatus, StatutReception → ReceiptStatus, StatutSessionCaisse → CashSessionStatus, TypeClient → CustomerType, Pack → Plan, etc.

Les routes d'API suivent les noms anglais : `/api/sites`, `/api/companies`, `/api/sales`, `/api/customers`… La PWA est mise à jour en même temps (types, appels, contrat OpenAPI).

## 6. Étapes de réalisation

1. **Passage à l'anglais, sans changement fonctionnel.**
   - Entités, tables, colonnes, enums, routes, tests, frontend, documentation.
   - Une migration initiale unique.
   - Les 79 tests backend et 29 tests frontend restent verts.
2. **Compagnie au-dessus du site.**
   - `dp_company`, `dp_site.company_id`, `dp_membership` à deux niveaux, abonnement par compagnie.
   - Produits, fournisseurs et clients au niveau de la compagnie, prix par site.
   - Nouvelles règles d'accès et tests d'isolation entre compagnies et entre sites.
   - Création par le Super-admin : compagnie, premier site et propriétaire, puis sites suivants.
3. **Écrans.**
   - Choix de la compagnie et du site, sélecteur dans l'en-tête.
   - Vue « Tous les sites » pour OWNER et DIRECTOR.
   - Mode consultation du Super-admin.
4. **Reporté (décision du 3 décembre 2026) : transferts de stock entre sites d'une même compagnie.** Pas prioritaire ; à reprendre plus tard. D'ici là, un transfert se saisit comme une sortie sur un site et une réception sur l'autre.
