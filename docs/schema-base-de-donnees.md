# DépôtPro : schéma de la base de données

Ce document décrit comment les données sont organisées côté serveur (MySQL / MariaDB, via Doctrine et API Platform) et côté téléphone (IndexedDB, dans la PWA), et comment les deux se synchronisent pour que **l'application fonctionne hors ligne**.

---

## 1. Les choix qui rendent le hors-ligne possible

Le hors-ligne impose quatre règles, appliquées à toutes les tables.

| Règle | Pourquoi |
|---|---|
| **Identifiants UUID générés par l'appareil** (UUID v7, triables par date) | Une vente créée sans réseau a déjà son identifiant définitif. Deux tablettes ne peuvent pas créer le même. Pas de renumérotation à la synchronisation. |
| **Les stocks et les soldes sont des journaux, pas des compteurs modifiés** | Un appareil hors ligne n'écrit jamais « stock = 38 ». Il envoie « −10 casiers, vente V-xxx ». Le serveur additionne les mouvements : deux ventes hors ligne simultanées ne s'écrasent pas. Les tables `stock` et les soldes clients ne sont qu'un cache recalculable. |
| **Chaque envoi est idempotent** | Si le réseau coupe pendant l'envoi, l'appareil renvoie la même opération ; le serveur la reconnaît (`operation_sync`) et ne la compte pas deux fois. |
| **Deux dates sur chaque opération** | `cree_le` = heure réelle sur l'appareil (ce qui s'est passé), `recu_le` = heure d'arrivée au serveur (preuve, audit, détection d'heures trafiquées). |

Le serveur reste **la seule source de vérité** : il recalcule les montants, la consigne et les écarts, et crée une alerte si un contrôle fait hors ligne s'avère faux (plafond de crédit dépassé, stock négatif…).

---

## 2. Vue d'ensemble (diagramme entité-relation)

```mermaid
erDiagram
    DEPOT ||--o{ UTILISATEUR : emploie
    DEPOT ||--o{ APPAREIL : equipe
    DEPOT ||--o{ SITE_PRODUCT : "a un catalogue"
    DEPOT ||--o{ CLIENT : sert
    CATEGORIE ||--o{ PRODUIT : classe
    PRODUIT ||--o{ SITE_PRODUCT : "est propose"

    UTILISATEUR ||--o{ SESSION_CAISSE : ouvre
    APPAREIL ||--o{ SESSION_CAISSE : "sert de caisse"
    SESSION_CAISSE ||--o{ VENTE : contient
    SESSION_CAISSE ||--o{ PAIEMENT : encaisse

    CLIENT ||--o{ VENTE : achete
    VENTE ||--|{ LIGNE_VENTE : comporte
    PRODUIT ||--o{ LIGNE_VENTE : "est vendu"
    VENTE ||--o{ PAIEMENT : "est reglee par"
    CLIENT ||--o{ PAIEMENT : regle
    CLIENT ||--o{ ECRITURE_CLIENT : "a un compte"

    FOURNISSEUR ||--o{ RECEPTION : livre
    RECEPTION ||--|{ LIGNE_RECEPTION : comporte
    PRODUIT ||--o{ LIGNE_RECEPTION : "est recu"

    INVENTAIRE ||--|{ LIGNE_INVENTAIRE : comporte
    PRODUIT ||--o{ LIGNE_INVENTAIRE : "est compte"

    PRODUIT ||--o{ MOUVEMENT_STOCK : bouge
    DEPOT ||--o{ MOUVEMENT_STOCK : enregistre
    DEPOT ||--o{ ALERTE : declenche
    APPAREIL ||--o{ OPERATION_SYNC : envoie
    UTILISATEUR ||--o{ SESSION_IMPERSONATION : "impersonne"
    UTILISATEUR ||--o{ SESSION_IMPERSONATION : "est impersonne"
    DEPOT ||--o{ ABONNEMENT : souscrit
    UTILISATEUR ||--o{ SUPPORT_DEPOT : assiste
    DEPOT ||--o{ SUPPORT_DEPOT : "est assiste"
```

**Lecture :** une vente, une réception, un inventaire ou une casse produit des lignes dans `mouvement_stock` (pleins et vides). Une vente à crédit, un paiement ou un casier non rendu produit des lignes dans `ecriture_client`. Les tables `stock` et les soldes de `client` sont recalculés à partir de ces deux journaux.

---

## 3. Les tables

Conventions : clé primaire `id` en `BINARY(16)` (UUID v7) ; montants en **FCFA entiers** (`INT`, pas de centimes) ; quantités en **casiers** entiers ; `cree_le` / `modifie_le` en `DATETIME`. Les tables de référence portent `version INT` (verrou optimiste) et `supprime_le` (suppression logique, pour que les appareils hors ligne apprennent la suppression).

### 3.1 Référentiel (lu par les appareils, modifié par le gérant en ligne)

**`depot`**

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| nom, ville, telephone | varchar | « Dépôt Fifadji », « Cotonou » |
| ifu, rccm | varchar | imprimés sur les tickets |
| consigne_casier | int | 3 600 FCFA par défaut |
| delai_retour_jours | int | délai avant relance emballages |
| horaires_equipes | json | `{"jour":"07:00-19:00","soir":"19:00-23:00"}` |
| proprietaire_id | uuid → utilisateur | un propriétaire peut avoir plusieurs dépôts |

**`utilisateur`**

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| depot_id | uuid → depot | **remplacé par la table `membership`** (voir ci-dessous) : un utilisateur peut appartenir à plusieurs dépôts |
| nom, telephone | varchar | le téléphone sert d'identifiant de connexion |
| mot_de_passe | varchar | haché (Symfony PasswordHasher) |
| code_pin | varchar | haché ; déverrouillage rapide **hors ligne** sur un appareil déjà connecté |
| roles | json | dépôt : `ROLE_SELLER`, `ROLE_STOREKEEPER`, `ROLE_MANAGER`, `ROLE_OWNER` ; plateforme : `ROLE_IMPERSONATOR`, `ROLE_SUPER_ADMIN` |
| plateforme | bool | vrai pour les comptes Super-admin et Support : jamais rattachés à un dépôt, jamais impersonnables |
| equipe | enum | `jour`, `soir` |
| actif | bool | |

**`membership`** — rattachement d'un utilisateur à un dépôt, avec son rôle dans ce dépôt (modèle `am_membership` d'auto-moto)

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| utilisateur_id, depot_id | uuid | unique ensemble |
| role | enum | `proprietaire`, `gerant`, `vendeur`, `magasinier` |
| statut | enum | `actif`, `suspendu` |

Le jeton JWT porte le **dépôt actif** ; le rôle appliqué est celui de la ligne `membership` de ce dépôt. `utilisateur.roles` ne garde que les rôles plateforme.

**`appareil`** — chaque tablette ou téléphone enregistré

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | généré à la première installation de la PWA |
| depot_id | uuid → depot | |
| libelle | varchar | « Caisse 1 », « Tablette magasin » |
| prefixe_ticket | varchar(4) | « C1 » : numéros de ticket uniques même hors ligne (`C1-000231`) |
| dernier_compteur_ticket | int | |
| derniere_synchro_le | datetime | |
| actif | bool | un appareil volé est désactivé ici |

**`categorie`**

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| libelle, slug | varchar | slug unique (minuscules, sans accents) |
| ordre, actif | int, bool | |
| cree_par_depot_id | uuid, null | null = Super-admin |
| traces | json | créations et modifications |

**`produit`** — générique, commun à toute la plateforme

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| nom, format | varchar | « Beaufort », « 65 cl · casier 12 » |
| categorie_id | uuid → catégorie | |
| unites_par_casier | int | 12, 24, 6 |
| consigne | bool | l'eau en pack n'est pas consignée |
| code_barres | varchar | facultatif |
| couleur, abreviation, image | varchar | affichage |
| actif, version, supprime_le | | |
| cree_par_depot_id | uuid, null | null = Super-admin |

**`site_product`** — catalogue, prix et stock du dépôt

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | |
| depot_id, produit_id | uuid | clé unique |
| nom_personnalise | varchar | facultatif |
| prix_achat, prix_vente | int | par casier |
| pleins, vides | int | cache du journal |
| seuil_alerte, ordre, actif | int, bool | |
| traces | json | réglages (pas le stock) |
| version | int | verrou optimiste |
| maj_le | datetime | |

**`client`**

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | peut être créé hors ligne par le gérant |
| depot_id | uuid | |
| nom, type, quartier, telephone | varchar / enum | type : `maquis`, `bar`, `hotel`, `buvette`, `boutique`, `evenementiel` |
| plafond_credit | int | FCFA |
| solde_argent | int | cache : somme de `ecriture_client.montant` |
| solde_casiers | int | cache : somme de `ecriture_client.casiers` |
| plus_ancienne_dette_le | date | pour calculer le retard |
| version, supprime_le | | |

**`fournisseur`** : `id`, `nom` (SOBEBRA…), `telephone`, `jours_livraison`.

### 3.2 Opérations (créées sur l'appareil, même hors ligne)

Toutes ces tables partagent les colonnes : `id` (uuid créé sur l'appareil), `depot_id`, `appareil_id`, `utilisateur_id`, `impersonateur_id` (null sauf écriture d'un Super-admin en impersonation), `cree_le` (heure appareil), `recu_le` (heure serveur), `statut`.

**`session_caisse`**

| Colonne | Type | Remarque |
|---|---|---|
| ouverte_le, fermee_le | datetime | |
| fond_de_caisse | int | |
| attendu_especes, attendu_mtn, attendu_moov | int | calculés par le serveur |
| compte_especes | int | saisi par le vendeur |
| ecart | int | calculé par le serveur |
| justification | text | |
| statut | enum | `ouverte`, `fermee`, `validee` |

**`vente`**

| Colonne | Type | Remarque |
|---|---|---|
| numero | varchar | `C1-000231` (préfixe appareil + compteur local) |
| session_caisse_id | uuid | |
| client_id | uuid, null | null = client comptoir |
| sous_total | int | |
| casiers_consignes | int | casiers consignés sortis |
| vides_rendus | int | rapportés par le client |
| mode_emballage | enum | `payer_consigne`, `au_compte` |
| montant_consigne | int | |
| total | int | |
| statut | enum | `valide`, `annulee` (une vente n'est jamais supprimée) |
| annulee_par, motif_annulation | | réservé au gérant |

**`ligne_vente`** : `vente_id`, `site_product_id`, `quantite` (casiers), `prix_unitaire` (figé au moment de la vente, donc valable même si le prix a changé pendant le hors-ligne), `prix_achat_unitaire` (pour la marge).

**`paiement`**

| Colonne | Type | Remarque |
|---|---|---|
| vente_id | uuid, null | null = remboursement d'une créance |
| client_id | uuid, null | |
| session_caisse_id | uuid | |
| mode | enum | `especes`, `mtn_momo`, `moov_money`, `credit`, `virement` |
| montant | int | |
| reference_externe | varchar | n° de transaction MoMo, pour le rapprochement |
| rapproche | bool | confirmé par l'opérateur mobile money |

**`reception`** / **`ligne_reception`**

| Colonne | Type | Remarque |
|---|---|---|
| fournisseur_id, numero_bl | | bon de livraison |
| numero_commande, numero_facture | varchar, null | selon les documents que le camion apporte réellement (question 40 du questionnaire de visite) |
| document_scan_url | varchar, null | photo ou scan du document présenté par le chauffeur |
| immatriculation_camion | varchar | |
| vides_rendus | int | casiers vides remis au chauffeur |
| montant_consigne | int | vides manquants × consigne |
| ligne : quantite_facturee | int | lue sur la facture |
| ligne : quantite_comptee | int | saisie **à l'aveugle** par le magasinier |
| ligne : ecart | int | calculé par le serveur |
| statut | enum | `brouillon`, `comptee`, `validee` |

**`inventaire`** / **`ligne_inventaire`**

| Colonne | Type | Remarque |
|---|---|---|
| a_l_aveugle | bool | |
| compte_par, valide_par | uuid → utilisateur | deux personnes différentes |
| ligne : pleins_theoriques, vides_theoriques | int | photographiés **par le serveur** à la validation, jamais envoyés à l'appareil en mode aveugle |
| ligne : pleins_comptes, vides_comptes | int | |
| ligne : ecart_pleins, ecart_vides, valeur_ecart | int | |
| ligne : motif | enum | `casse`, `perte_vol`, `erreur_saisie`, `offert`, `non_justifie` |
| statut | enum | `en_cours`, `compte`, `valide` |

### 3.3 Journaux (la vérité comptable, jamais modifiés)

**`mouvement_stock`**

| Colonne | Type | Remarque |
|---|---|---|
| id, depot_id, site_product_id | uuid | |
| type | enum | `vente`, `reception`, `retour_client`, `retour_fournisseur`, `casse`, `inventaire`, `annulation` |
| delta_pleins | int | ex. −10 |
| delta_vides | int | ex. +6 |
| source_type, source_id | varchar, uuid | la vente, réception ou inventaire d'origine |
| utilisateur_id, appareil_id | uuid | qui, sur quel appareil |
| impersonateur_id | uuid, null | intervenant réel si le mouvement a été fait en impersonation |
| cree_le, recu_le | datetime | |
| video_url | varchar, null | extrait vidéo rattaché (option « preuve vidéo ») |

`site_product.pleins = SUM(delta_pleins)` et `site_product.vides = SUM(delta_vides)` pour une fiche du catalogue.

**`ecriture_client`**

| Colonne | Type | Remarque |
|---|---|---|
| id, client_id | uuid | |
| type | enum | `vente_credit`, `paiement`, `casiers_au_compte`, `retour_casiers`, `consigne_payee`, `ajustement` |
| montant | int | + le client doit plus, − il a payé |
| casiers | int | + casiers dus, − casiers rendus |
| source_type, source_id | | |
| utilisateur_id, cree_le, recu_le | | |

### 3.4 Système

**`operation_sync`** — garantit qu'une opération envoyée deux fois n'est traitée qu'une fois

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | identifiant de l'opération, choisi par l'appareil |
| appareil_id, utilisateur_id | uuid | |
| type | varchar | `sale.create`, `receipt.count`, `stock_count.count`, `cash.close`… |
| charge | json | contenu envoyé |
| statut | enum | `appliquee`, `rejetee`, `conflit` |
| message | text | raison d'un rejet, affichée sur l'appareil |
| recu_le, traite_le | datetime | |

**`alerte`** : `id`, `depot_id`, `type` (`stock_bas`, `ecart_inventaire`, `ecart_reception`, `ecart_caisse`, `plafond_depasse`, `hors_horaires`, `stock_negatif`, `heure_appareil_suspecte`), `gravite`, `message`, `source_type`, `source_id`, `envoyee_whatsapp_le`, `lue_le`.

**`journal_audit`** : qui a fait quoi (connexion, modification de prix, annulation de ticket, désactivation de compte, début et fin d'impersonation), avec l'ancienne et la nouvelle valeur. Colonnes : `utilisateur_id` (identité utilisée), `impersonateur_id` (personne réelle, null hors impersonation), `depot_id`, `action`, `ressource`, `avant`, `apres`, `ip`, `cree_le`.

**`session_impersonation`** — chaque « se connecter en tant que »

| Colonne | Type | Remarque |
|---|---|---|
| id | uuid | repris dans la revendication `imp_session` du jeton JWT |
| impersonateur_id | uuid → utilisateur | Super-admin ou Support |
| cible_id | uuid → utilisateur | jamais un compte `plateforme` |
| depot_id | uuid → depot | dépôt de la cible |
| motif | varchar | obligatoire (n° de ticket d'assistance…) |
| ecriture_autorisee | bool | faux par défaut ; vrai seulement si l'impersonateur est Super-admin |
| debut_le, expire_le, fin_le | datetime | 30 minutes au maximum |
| ip, user_agent | varchar | |

**`support_depot`** : `utilisateur_id` (Support), `depot_id` — les dépôts confiés à chaque membre du support ; inutile pour le Super-admin.

**`abonnement`** : `depot_id`, `pack` (`essentiel`, `controle`, `premium`), `modules` (json), `debut_le`, `fin_le`, `statut` (`essai`, `actif`, `suspendu`) — géré par le Super-admin.

---

## 3 bis. Schéma réel (généré depuis la base)

Les noms ci-dessus (§ 2 et 3) sont ceux de la conception, en français. Le code, les tables et l'API sont en anglais (dépôt = **site**). Cette section est générée depuis la base `depotprodb` : c'est la référence.

| Table | Ancien nom (conception) |
|---|---|
| `dp_alert` | `dp_alerte` |
| `dp_audit_log` | `dp_journal_audit` |
| `dp_cash_session` | `dp_session_caisse` |
| `dp_country` | `dp_pays` |
| `dp_customer` | `dp_client` |
| `dp_customer_ledger_entry` | `dp_ecriture_client` |
| `dp_device` | `dp_appareil` |
| `dp_impersonation_session` | `dp_session_impersonation` |
| `dp_media_object` | — |
| `dp_membership` | — |
| `dp_messenger_messages` | — |
| `dp_payment` | `dp_paiement` |
| `dp_product` | `dp_produit` |
| `dp_category` | `dp_categorie` |
| `dp_site_product` | `dp_site_product` |
| `dp_purchase_receipt` | `dp_reception` |
| `dp_purchase_receipt_line` | `dp_ligne_reception` |
| `dp_refresh_token` | — |
| `dp_sale` | `dp_vente` |
| `dp_sale_line` | `dp_ligne_vente` |
| `dp_scheduled_task` | — |
| `dp_sequence` | — |
| `dp_site` | `dp_depot` |
| `dp_stock_count` | `dp_inventaire` |
| `dp_stock_count_line` | `dp_ligne_inventaire` |
| `dp_stock_movement` | `dp_mouvement_stock` |
| `dp_subscription` | `dp_abonnement` |
| `dp_supplier` | `dp_fournisseur` |
| `dp_support_assignment` | `dp_support_depot` |
| `dp_sync_operation` | `dp_operation_sync` |
| `dp_user` | `dp_utilisateur` |

### `dp_alert`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| type | varchar(40) |  |
| severity | varchar(20) |  |
| message | longtext |  |
| source_type | varchar(30) | facultatif |
| source_id | varchar(36) | facultatif |
| occurred_at | datetime |  |
| whatsapp_sent_at | datetime | facultatif |
| read_at | datetime | facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_audit_log`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| user_id | binary(16) | facultatif |
| user_name | varchar(200) | facultatif |
| impersonator_id | binary(16) | facultatif |
| impersonator_name | varchar(200) | facultatif |
| action | varchar(50) |  |
| resource | varchar(60) | facultatif |
| resource_id | varchar(36) | facultatif |
| old_values | json | facultatif |
| new_values | json | facultatif |
| ip | varchar(45) | facultatif |
| occurred_at | datetime |  |
| site_id | binary(16) | → `dp_site` ; facultatif |

### `dp_cash_session`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| opened_at | datetime |  |
| closed_at | datetime | facultatif |
| opening_float | int |  |
| expected_cash | int |  |
| expected_mtn | int |  |
| expected_moov | int |  |
| expected_transfer | int |  |
| total_credit | int |  |
| counted_cash | int | facultatif |
| discrepancy | int | facultatif |
| justification | longtext | facultatif |
| status | varchar(20) |  |
| occurred_at | datetime |  |
| received_at | datetime |  |
| closed_by_id | binary(16) | → `dp_user` ; facultatif |
| validated_by_id | binary(16) | → `dp_user` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_country`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| iso | varchar(2) |  |
| name | varchar(100) |  |
| dial_code | varchar(4) |  |
| lengths | json |  |
| example | varchar(30) | facultatif |
| currency | varchar(3) |  |
| active | tinyint |  |
| sort_order | smallint |  |

### `dp_customer`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(150) |  |
| type | varchar(20) |  |
| district | varchar(100) | facultatif |
| phone | varchar(25) | facultatif |
| credit_limit | int |  |
| money_balance | int |  |
| crate_balance | int |  |
| oldest_debt_at | date | facultatif |
| version | int |  |
| deleted_at | datetime | facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_customer_ledger_entry`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| type | varchar(30) |  |
| amount | int |  |
| crates | int |  |
| source_type | varchar(30) | facultatif |
| source_id | varchar(36) | facultatif |
| label | varchar(255) | facultatif |
| occurred_at | datetime |  |
| received_at | datetime |  |
| customer_id | binary(16) | → `dp_customer` |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_device`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| label | varchar(100) |  |
| ticket_prefix | varchar(4) |  |
| last_ticket_counter | int |  |
| last_sync_at | datetime | facultatif |
| active | tinyint |  |
| site_id | binary(16) | → `dp_site` |

### `dp_impersonation_session`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| impersonator_id | binary(16) |  |
| impersonator_name | varchar(200) |  |
| target_id | binary(16) |  |
| target_name | varchar(200) |  |
| target_role | varchar(30) |  |
| reason | varchar(255) |  |
| write_allowed | tinyint |  |
| starts_at | datetime |  |
| expires_at | datetime |  |
| ends_at | datetime | facultatif |
| ip | varchar(45) | facultatif |
| user_agent | varchar(255) | facultatif |
| site_id | binary(16) | → `dp_site` ; facultatif |

### `dp_media_object`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| path | varchar(255) |  |
| mime_type | varchar(100) |  |
| size | int |  |
| original_name | varchar(255) | facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_membership`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| role | varchar(20) |  |
| status | varchar(20) |  |
| user_id | binary(16) | → `dp_user` |
| site_id | binary(16) | → `dp_site` |

### `dp_messenger_messages`

| Colonne | Type | Remarque |
|---|---|---|
| id | bigint |  |
| body | longtext |  |
| headers | longtext |  |
| queue_name | varchar(190) |  |
| created_at | datetime |  |
| available_at | datetime |  |
| delivered_at | datetime | facultatif |

### `dp_payment`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| mode | varchar(20) |  |
| amount | int |  |
| external_reference | varchar(100) | facultatif |
| reconciled | tinyint |  |
| reconciled_at | datetime | facultatif |
| status | varchar(20) |  |
| occurred_at | datetime |  |
| received_at | datetime |  |
| sale_id | binary(16) | → `dp_sale` ; facultatif |
| customer_id | binary(16) | → `dp_customer` ; facultatif |
| cash_session_id | binary(16) | → `dp_cash_session` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_category`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| label | varchar(80) |  |
| slug | varchar(80) | unique |
| sort_order | int |  |
| active | tinyint |  |
| traces | json |  |
| created_by_site_id | binary(16) | → `dp_site` ; facultatif |

### `dp_product`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(120) |  |
| format | varchar(80) | facultatif |
| category_id | binary(16) | → `dp_category` |
| units_per_crate | int |  |
| deposit | tinyint |  |
| barcode | varchar(50) | facultatif |
| color | varchar(7) | facultatif |
| text_color | varchar(7) | facultatif |
| abbreviation | varchar(4) | facultatif |
| image | varchar(255) | facultatif |
| active | tinyint |  |
| version | int |  |
| deleted_at | datetime | facultatif |
| created_by_site_id | binary(16) | → `dp_site` ; facultatif |

### `dp_site_product`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| custom_name | varchar(120) | facultatif |
| sale_price, purchase_price | int | par casier |
| full_crates, empty_crates | int | cache du journal |
| alert_threshold | int |  |
| sort_order | int |  |
| active | tinyint |  |
| traces | json |  |
| version | int |  |
| product_id | binary(16) | → `dp_product` |
| site_id | binary(16) | → `dp_site` |

### `dp_purchase_receipt`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| number | varchar(20) |  |
| delivery_note_number | varchar(50) | facultatif |
| order_number | varchar(50) | facultatif |
| invoice_number | varchar(50) | facultatif |
| truck_plate | varchar(20) | facultatif |
| returned_empty | int |  |
| deposit_amount | int |  |
| goods_amount | int |  |
| status | varchar(20) |  |
| comment | longtext | facultatif |
| validated_at | datetime | facultatif |
| occurred_at | datetime |  |
| received_at | datetime |  |
| supplier_id | binary(16) | → `dp_supplier` ; facultatif |
| document_id | binary(16) | → `dp_media_object` ; facultatif |
| validated_by_id | binary(16) | → `dp_user` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_purchase_receipt_line`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| counted_quantity | int |  |
| invoiced_quantity | int | facultatif |
| discrepancy | int | facultatif |
| unit_purchase_price | int |  |
| receipt_id | binary(16) | → `dp_purchase_receipt` |
| site_product_id | binary(16) | → `dp_site_product` |

### `dp_refresh_token`

| Colonne | Type | Remarque |
|---|---|---|
| id | int unsigned |  |
| refresh_token | varchar(128) |  |
| username | varchar(180) |  |
| valid | datetime |  |

### `dp_sale`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| number | varchar(20) |  |
| subtotal | int |  |
| deposited_crates | int |  |
| returned_empty | int |  |
| crate_mode | varchar(20) |  |
| deposit_amount | int |  |
| total | int |  |
| status | varchar(20) |  |
| cancelled_at | datetime | facultatif |
| cancellation_reason | varchar(255) | facultatif |
| override_reason | varchar(255) | facultatif |
| occurred_at | datetime |  |
| received_at | datetime |  |
| cash_session_id | binary(16) | → `dp_cash_session` ; facultatif |
| customer_id | binary(16) | → `dp_customer` ; facultatif |
| cancelled_by_id | binary(16) | → `dp_user` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_sale_line`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| quantity | int |  |
| unit_price | int |  |
| unit_purchase_price | int |  |
| returned_empty | int |  |
| sale_id | binary(16) | → `dp_sale` |
| site_product_id | binary(16) | → `dp_site_product` |

### `dp_scheduled_task`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(60) |  |
| command | varchar(120) |  |
| expression | varchar(60) |  |
| active | tinyint |  |
| last_run_at | datetime | facultatif |
| last_code | int | facultatif |
| last_outflow_at | longtext | facultatif |

### `dp_sequence`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(40) |  |
| value | int |  |
| site_id | binary(16) | → `dp_site` |

### `dp_site`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(150) |  |
| city | varchar(100) | facultatif |
| phone | varchar(25) | facultatif |
| tax_id | varchar(30) | facultatif |
| trade_register | varchar(50) | facultatif |
| crate_deposit | int |  |
| return_delay_days | int |  |
| shift_hours | json |  |
| alert_preferences | json |  |
| status | varchar(20) |  |
| country_id | binary(16) | → `dp_country` ; facultatif |

### `dp_stock_count`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| number | varchar(20) |  |
| blind | tinyint |  |
| status | varchar(20) |  |
| validated_at | datetime | facultatif |
| comment | longtext | facultatif |
| occurred_at | datetime |  |
| received_at | datetime |  |
| validated_by_id | binary(16) | → `dp_user` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_stock_count_line`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| counted_full | int |  |
| counted_empty | int | facultatif |
| expected_full | int | facultatif |
| expected_empty | int | facultatif |
| discrepancy_full | int | facultatif |
| discrepancy_empty | int | facultatif |
| discrepancy_value | int | facultatif |
| reason | varchar(20) | facultatif |
| stock_count_id | binary(16) | → `dp_stock_count` |
| site_product_id | binary(16) | → `dp_site_product` |

### `dp_stock_movement`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| type | varchar(30) |  |
| delta_full | int |  |
| delta_empty | int |  |
| source_type | varchar(30) | facultatif |
| source_id | varchar(36) | facultatif |
| label | varchar(255) | facultatif |
| video_url | varchar(255) | facultatif |
| occurred_at | datetime |  |
| received_at | datetime |  |
| site_product_id | binary(16) | → `dp_site_product` |
| user_id | binary(16) | → `dp_user` ; facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| impersonator_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_subscription`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| plan | varchar(20) |  |
| modules | json | facultatif |
| starts_at | date |  |
| ends_at | date | facultatif |
| status | varchar(20) |  |
| site_id | binary(16) | → `dp_site` |

### `dp_supplier`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(150) |  |
| phone | varchar(25) | facultatif |
| delivery_days | varchar(100) | facultatif |
| version | int |  |
| deleted_at | datetime | facultatif |
| company_id | binary(16) | → `dp_company` |

### `dp_supplier_ledger_entry`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| type | varchar(20) | `purchase`, `payment` ou `adjustment` |
| amount | int | signé : + = dû au fournisseur, − = payé |
| occurred_at | datetime |  |
| supplier_id | binary(16) | → `dp_supplier` |
| purchase_receipt_id | binary(16) | → `dp_purchase_receipt` ; facultatif |
| supplier_payment_id | binary(16) | → `dp_supplier_payment` ; facultatif |
| created_by_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_supplier_payment`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| mode | varchar(20) | `cash`, `mtn_momo`, `moov_money`, `bank_transfer` |
| amount | int |  |
| external_reference | varchar(100) | facultatif |
| occurred_at | datetime |  |
| supplier_id | binary(16) | → `dp_supplier` |
| purchase_receipt_id | binary(16) | → `dp_purchase_receipt` ; facultatif |
| created_by_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_support_assignment`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| user_id | binary(16) | → `dp_user` |
| site_id | binary(16) | → `dp_site` |

### `dp_sync_operation`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| type | varchar(40) |  |
| payload | json |  |
| status | varchar(20) |  |
| message | longtext | facultatif |
| resource_id | varchar(36) | facultatif |
| occurred_at | datetime | facultatif |
| received_at | datetime |  |
| processed_at | datetime | facultatif |
| device_id | binary(16) | → `dp_device` ; facultatif |
| user_id | binary(16) | → `dp_user` ; facultatif |
| site_id | binary(16) | → `dp_site` |

### `dp_user`

| Colonne | Type | Remarque |
|---|---|---|
| id | binary(16) |  |
| created | datetime |  |
| updated | datetime |  |
| name | varchar(100) |  |
| first_name | varchar(100) | facultatif |
| phone | varchar(25) | facultatif |
| email | varchar(180) | facultatif |
| password | varchar(255) | facultatif |
| pin_hash | varchar(255) | facultatif |
| roles | json |  |
| platform | tinyint |  |
| shift | varchar(10) | facultatif |
| active | tinyint |  |
| must_change_password | tinyint |  |
| last_login_at | datetime | facultatif |
| code_requested_at | datetime | facultatif |

---

## 4. Côté PWA : ce qui est stocké dans le téléphone

La PWA garde une copie locale dans **IndexedDB** (via `idb-keyval` et le cache persistant de TanStack Query, comme la PWA qoutur) :

| Magasin IndexedDB | Contenu | Mise à jour |
|---|---|---|
| `referentiel` | dépôt, catalogue du site (produits, prix, stock), catégories, clients et leurs soldes, fournisseurs, utilisateurs de l'appareil (avec PIN haché) | téléchargé à la connexion, puis en **différentiel** (`?modifie_le[after]=<dernière synchro>`) |
| `stock` | pleins et vides par produit | recalculé localement : dernier stock serveur + opérations locales non envoyées |
| `file_envoi` | opérations créées hors ligne (ventes, paiements, comptages, clôtures), dans l'ordre | vidée au retour du réseau |
| `brouillons` | ticket ou inventaire en cours | survit à une fermeture de l'application |

Le **Service Worker** met en cache l'application elle-même (HTML, JS, CSS, icônes) : elle s'ouvre sans réseau. L'utilisateur déjà connecté sur l'appareil se déverrouille avec son **code PIN**, vérifié localement ; le jeton JWT est renouvelé au retour du réseau.

---

## 5. Déroulement d'une vente hors ligne

```mermaid
sequenceDiagram
    participant V as Vendeur (PWA)
    participant DB as IndexedDB
    participant SW as Service Worker
    participant API as API Platform
    participant SQL as MySQL

    V->>DB: Vente C1-000231 (uuid créé sur l'appareil), prix figés
    DB-->>V: Ticket imprimé, stock local −10 Beaufort
    Note over V,DB: Pas de réseau : la vente attend dans file_envoi
    SW->>API: Réseau revenu : POST /sync (lot d'opérations)
    API->>SQL: operation_sync déjà connue ? Non
    API->>SQL: vente + lignes + paiement + mouvement_stock + ecriture_client (1 transaction)
    API->>SQL: Contrôles : plafond client, stock négatif, heure de l'appareil
    API-->>SW: appliquee (ou conflit + alerte au gérant)
    SW->>DB: Retire de file_envoi, met à jour stock et soldes
```

### Ce qui se passe en cas de conflit

| Situation | Décision |
|---|---|
| Deux caisses vendent le dernier casier hors ligne | Les deux ventes sont acceptées (les casiers sont déjà partis). Le stock devient négatif, une alerte `stock_negatif` part au gérant pour vérification. |
| Client vendu à crédit hors ligne au-delà de son plafond | Vente acceptée, alerte `plafond_depasse`. |
| Prix modifié par le gérant pendant que la caisse était hors ligne | La vente garde le prix affiché au client (`prix_unitaire` figé). Le rapport montre l'écart. |
| Heure de l'appareil très différente de `recu_le` | Opération acceptée, alerte `heure_appareil_suspecte`. |
| Appareil désactivé ou utilisateur désactivé | Opération `rejetee`, alerte au gérant. |
| Fiche client modifiée sur deux appareils | Verrou optimiste (`version`) : la seconde modification est en `conflit` et le gérant choisit. |

### Ce qui reste réservé au mode en ligne

Toute session d'impersonation (le jeton emprunté n'est jamais gardé dans le téléphone et aucune opération n'est mise en file sous une identité empruntée), Validation d'un inventaire ou d'une réception (le stock théorique ne quitte jamais le serveur en mode aveugle), modification des prix et des utilisateurs, rapports consolidés, rapprochement mobile money, envoi des alertes WhatsApp.

---

## 6. Correspondance avec API Platform

| Ressource API | Table | Particularité |
|---|---|---|
| `GET /site_products`, `/categories`, `/clients`, `/suppliers` | référentiel | filtre `updated[after]` pour la synchro différentielle |
| `POST /sync` | `operation_sync` puis tables d'opérations | opération personnalisée (State Processor) ; traite un lot dans l'ordre, une transaction par opération |
| `GET /site_products` | `dp_site_product` | lecture seule ; prix d'achat, stock et seuil jamais renvoyés au vendeur ni au magasinier |
| `POST /ventes` | `vente` | utilisée en ligne ; même processeur que `/sync` |
| `PATCH /inventaires/{id}/valider` | `inventaire` | gérant ou propriétaire uniquement |
| `GET /rapports/ventes?periode=` | requêtes sur `ligne_vente`, `mouvement_stock` | ressource sans entité (State Provider) |
| `POST /impersonations`, `DELETE /impersonations/{id}` | `session_impersonation` | `ROLE_IMPERSONATOR` ; renvoie ou révoque un JWT court portant `impersonator` et `imp_session` |
| `/admin/depots`, `/admin/abonnements`, `/admin/appareils` | `depot`, `abonnement`, `appareil` | `ROLE_SUPER_ADMIN` ; le filtrage par dépôt est levé pour ce rôle |

La sécurité suit les rôles du README : `security` sur chaque opération, et une extension Doctrine qui ajoute `depot_id = <dépôt de l'utilisateur>` à toutes les requêtes. En impersonation, c'est le dépôt de l'utilisateur ciblé qui s'applique ; un écouteur sur les écritures refuse toute modification si la session n'a pas `ecriture_autorisee`, et renseigne `impersonateur_id` sinon.
