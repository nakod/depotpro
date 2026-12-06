# DépôtPro — Règles métier appliquées par l'API

Ce document liste les règles **vérifiées par le code** (et couvertes par les tests de `tests/Functional/`). La PWA les reproduit pour l'affichage, mais l'API reste la seule source de vérité.

## 1. Comptes, dépôts, rôles

- Un compte se connecte par **téléphone** ou **email** (bascule Téléphone / Email sur l'écran de connexion).
- **Multi-pays** : le téléphone se saisit en choisissant le **pays** (drapeau + indicatif, ex. 🇧🇯 +229) puis le numéro national, sans taper l'indicatif. Il est stocké au format international E.164 (`+2290197000000`).
  - Les pays pris en charge sont dans la table `dp_country` (indicatif, nombres de chiffres admis du numéro national, devise), gérée par le Super-admin (« Pays et indicatifs »). Installés : Bénin (8 ou 10 chiffres), Togo, Côte d'Ivoire, Burkina Faso, Niger, Mali, Sénégal, Guinée, Nigeria, Ghana, Cameroun, France.
  - Un numéro de compte est refusé si son indicatif n'est pas dans `dp_country` ou si sa longueur ne correspond pas au pays.
  - Désactiver un pays le retire des listes ; les comptes qui ont déjà un numéro de ce pays restent valides.
  - Chaque dépôt a un **pays** : l'indicatif proposé par défaut dans ses formulaires. À la création, s'il n'est pas choisi, c'est celui du téléphone du propriétaire.
- Rôles plateforme dans `dp_user.roles` (Super-admin, Support) ; rôles métier dans `dp_membership`. Modèle **multi-compagnies / multi-sites** : un compte appartient à une **compagnie** (`dp_company`) via `dp_membership.company_id`, et éventuellement à un **site** (`dp_membership.site_id`).
- `dp_membership` à deux niveaux : `site_id` **NULL** = rôle de compagnie (**OWNER, DIRECTOR**), valable sur tous les sites, présents et à venir ; `site_id` renseigné = rôle de site (**MANAGER, SELLER, STOREKEEPER**), et ce site appartient à la compagnie.
- Le jeton porte le **contexte actif** : `company` et `site`. Un OWNER / DIRECTOR arrive sur « **tous les sites** » (`site` vide) et entre dans un site pour toute opération (vente, réception, inventaire, caisse) ; un rôle de site arrive directement dans son site.
- Hiérarchie : `OWNER → DIRECTOR → MANAGER → SELLER, STOREKEEPER`. Les rôles plateforme **n'héritent pas** des rôles métier, le Super-admin **n'hérite pas** du Support (`IMPERSONATOR`), et `DIRECTOR` n'a pas accès à l'abonnement ni aux paramètres de la compagnie.
- **Isolation** : tables rattachées à un site filtrées en SQL par `site_id` (`SiteFilter`), tables de compagnie (produits, fournisseurs, clients, prix, membership, abonnement) par `company_id` ; une ressource d'une autre compagnie (ou d'un autre site, pour un rôle de site) répond 404.
- Le **Super-admin** crée la compagnie, son premier site et le compte du propriétaire **en une seule opération** (`POST /api/admin/companies`, modèle Nassina) : le premier site est déduit de la compagnie s'il n'est pas nommé (« Raison sociale - Quartier », ou la ville ; même ville, adresse et téléphone), le propriétaire est le responsable saisi. L'abonnement créé est un **essai de 3 mois** (`dp_subscription.ends_at`, `AdminCompanyProcessor::DUREE_ESSAI`), prolongeable par le Super-admin. Puis les sites suivants (`POST /api/admin/sites`), dans la limite du nombre de sites autorisés par l'abonnement (`dp_subscription.sites_allowed`).
- Un gérant crée des vendeurs et magasiniers de son site ; seul un OWNER / DIRECTOR crée des gérants ; un gérant ne modifie ni le propriétaire ni un directeur.
- Un compte de site est toujours créé **dans le site actif** (refus 422 en vue « Tous les sites »). Seul l'**OWNER** nomme un **DIRECTOR** (rôle de compagnie, sans site), et lui seul modifie les coordonnées de la compagnie (`PATCH /api/companies/{id}` ; le statut reste au Super-admin).
- **Vue « Tous les sites »** (OWNER / DIRECTOR sans site actif) : les lectures couvrent tous les sites de la compagnie (filtre SQL sur `site_id IN (sites de la compagnie)`) ; toute écriture rattachée à un site exige d'entrer dans un site.
- **Choix du contexte** à la connexion : plusieurs compagnies → choix de la compagnie ; plusieurs sites sans rôle de compagnie → écran « Choisir un site » ; OWNER / DIRECTOR d'une seule compagnie → directement « Tous les sites ». Le contexte se change ensuite sans se reconnecter (`POST /api/auth/refresh` avec `company` / `site`).
- **Super-admin en consultation** : il consulte le tableau de bord et les rapports de n'importe quelle compagnie (`company=…`, puis éventuellement `site=…`), en lecture seule ; les rôles plateforme n'ayant aucun rôle métier, toute écriture métier lui est refusée.
- **Transferts de stock entre sites** : reportés (décision du 3 décembre 2026). En attendant, un transfert se saisit comme une sortie sur un site et une réception sur l'autre.
- **Deux portes de connexion** : l'écran des dépôts (`/connexion`, code à 4 chiffres) pour les comptes métier, et la page de l'équipe DépôtPro (`/admin/connexion`, mot de passe, `platform: true` dans `POST /api/auth/login`) pour le Super-admin et le Support. Un compte qui passe par la mauvaise porte est refusé (401, même message qu'un secret faux), après la vérification du secret : aucune fuite sur l'existence d'un compte.
- 5 échecs de connexion (même identifiant, même IP) bloquent 15 minutes.
- **Code d'accès** : un compte dépôt se connecte avec un **code à 4 chiffres** ; un compte plateforme (Super-admin, Support) avec un **mot de passe** de 8 caractères minimum (`CodeAccesService`).
- Les comptes sont toujours créés par un responsable (gérant, propriétaire, Super-admin pour un propriétaire ou la plateforme), avec un **code provisoire**, par défaut **2508** (`AccessCodeService::CODE_PROVISOIRE`, miroir `frontend/src/auth/code.ts`) pour la création et la réinitialisation. Tant qu'il n'est pas remplacé (`mustChangePassword`), l'API ne répond qu'à `GET /api/me` et `PATCH /api/me/password` (403 sinon) ; l'ancien code n'est pas redemandé à cette étape, mais le nouveau doit être différent du provisoire.
- Un code choisi par l'utilisateur ne peut pas être 4 chiffres identiques ni une suite (`0123`, `9876`…).
- **Code perdu** : `POST /api/auth/forgot-code` (public, 5 demandes par IP / 15 min, une demande par compte / 15 min) pose `codeRequestedAt` et crée une alerte `code_request` dans chaque dépôt du compte ; la réponse est la même que le compte existe ou non.
- **Réinitialisation** par un responsable (`PATCH /api/users/{id}` ou `/api/admin/users/{id}` avec `plainPassword`) : nouveau code provisoire (envoyé par WhatsApp si le compte a un téléphone), `mustChangePassword`, empreinte hors ligne effacée, demande close, jetons de rafraîchissement révoqués. Un gérant ne réinitialise ni le propriétaire ni son propre code (il passe par Mon compte).
- **Session de 4 heures fixes** depuis la connexion (`SESSION_TTL`) : le jeton d'accès (1 h) se renouvelle, mais le renouvellement ne prolonge pas la session.
- Un **appareil désactivé** ne peut plus se connecter ; un jeton déjà émis pour lui est refusé ; ses opérations de synchro sont rejetées.
- Le **code sert aussi au déverrouillage hors ligne** : son empreinte bcrypt (`code_pin`) est téléchargée par les appareils du dépôt (jamais pendant une impersonation, jamais pour un compte plateforme) ; elle est effacée à chaque réinitialisation.
- Un dépôt suspendu par le Super-admin n'est plus accessible à ses membres.

## 2. Impersonation

- Réservée au **Support** (`ROLE_IMPERSONATOR`) ; le **Super-admin ne se connecte jamais en tant qu'un client** (403). **Motif obligatoire** (5 caractères minimum).
- Parcours du Support : la **compagnie** (`GET /api/support/companies`), puis le **site** (`GET /api/support/sites?company=`), puis l'**utilisateur** (`GET /api/support/sites/{id}/users`).
- Diagnostic d'un site (`GET /api/support/sites/{id}/diagnostic`) : Support et Super-admin ; le Super-admin consulte aussi toutes les interventions (`GET /api/admin/impersonations`).
- Cible interdite : compte plateforme ; un Support n'intervient que sur les dépôts confiés (`dp_support_assignment`).
- Jeton de **30 minutes**, sans jeton de rafraîchissement, claims `impersonator` et `imp_session` ; la session terminée ou expirée invalide le jeton.
- **Lecture seule** : une session en écriture (`entry`) n'est accordée qu'à un Super-admin, qui ne peut plus en ouvrir ; elle n'est donc plus possible pour l'instant (ouverture prévue au Support, voir `docs/ameliorations.md`).
- Toujours refusé : code ou mot de passe, comptes et rattachements, nouvelle impersonation, `/api/sync`, back-office.
- Début et fin journalisés (audit) ; le propriétaire consulte les interventions sur ses dépôts.

## 3. Référentiel

- **Catégories** : table `dp_category`, commune à toute la plateforme. Le **slug** (minuscules, sans accents, pluriel simple retiré) est **unique** ; créer une catégorie avec un libellé déjà connu (« bières », « Bière ») **réutilise** l'existante. Une catégorie retirée passe à `active = false` : elle disparaît des choix, ses produits restent rattachés. Création par le gérant et plus ; modification par le Super-admin.
- **Produits génériques** : table `dp_product`, commune à la plateforme (nom, format, catégorie, unités par casier, consigné). Plus de `company_id` : un même nom + format (comparés sans casse ni accents) ne peut exister deux fois. Le Super-admin gère la fiche générique ; le site qui l'a créée ne modifie que ses propres réglages.
- **Catalogue du site** : table `dp_site_product`, une fiche par site et produit (`UNIQUE(site_id, product_id)`), avec **prix de vente, prix d'achat, stock et seuil propres au site**. Ajouter un produit introuvable crée le produit générique **et** la fiche du site en une seule opération ; un produit générique déjà existant est réutilisé, sans doublon. Un doublon dans le catalogue du site répond **409**.
- **Prix par site uniquement** : un changement de prix met à jour `dp_site_product` et ajoute une entrée dans `traces` (ancien → nouveau) et au journal d'audit. Vente, achat et inventaire **figent** le prix sur la ligne : les marges restent justes.
- **Stock** : `full_crates` / `empty_crates` de `dp_site_product` sont un **cache** du journal `dp_stock_movement`, mis à jour par `StockService` seul, dans la même transaction ; `app:stock:rebuild` les recalcule.
- **Lecture** : le prix d'achat, les marges, le stock, le seuil et les traces ne sont **jamais** renvoyés au vendeur ni au magasinier (`GET /api/site_products`). Les rapports consolidés regroupent par produit générique.
- Suppression **logique** des produits génériques (`deleted_at`) ; une fiche du site se retire par `active = false`, jamais supprimée si elle a des mouvements.
- Verrou optimiste : la fiche du site renvoie `version` ; une modification avec une version dépassée répond 409.
- **Clients** (points 6 et 17, `CustomerService`) : types maquis, bar, hôtel, buvette, boutique, événementiel, particulier et **autre** (précision facultative `type_detail`, gardée seulement pour « Autre »). Le **caissier crée** un client (`POST /customers`, `ROLE_SELLER`) avec un **plafond forcé à 0** ; seul le gérant et plus modifient une fiche (`PATCH`). Un **téléphone déjà enregistré** dans la compagnie est refusé (**409** « Ce client existe déjà : … ») ; hors ligne, la création est acceptée à la synchro et une alerte `duplicate_customer` prévient le gérant.
- Chaque `dp_customer_ledger_entry` porte le `site_id` où l'opération a eu lieu ; la dette et les casiers dus du client se lisent au total (compagnie) et par site.

## 4. Stocks et comptes clients (journaux)

- `dp_stock_movement` et `dp_customer_ledger_entry` sont en **ajout seul** ; aucune route ne les modifie ni ne les supprime.
- Le stock de `dp_site_product` et les soldes de `dp_customer` sont des **caches** mis à jour dans la même transaction, sous verrou de ligne ; `app:stock:rebuild` les recalcule et signale tout écart (tâche nocturne).
- Un produit non consigné (eau en pack) n'a jamais de mouvement de vides.
- Écriture client : montant **+ = le client doit plus**, **− = il a payé** ; casiers **+ = dus**, **− = rendus**.
- Plus ancienne dette : date de la plus ancienne écriture de dette non couverte par les paiements (premier entré, premier soldé). État : `credit_limit_exceeded` si solde > plafond, `retard` au-delà de 10 jours, sinon `a_jour`.

## 5. Vente

- Sous-total = Σ quantité × prix unitaire. Prix **figés** sur la ligne (vente et achat) : la marge reste juste si le prix change ensuite.
- En ligne, le prix courant de la fiche du site (`dp_site_product`) s'applique ; hors ligne, le prix affiché sur l'appareil est conservé. Un produit absent ou retiré du catalogue du site est refusé.
- Casiers consignés sortis − vides rendus = **casiers manquants** :
  - « payer la consigne » : manquants × consigne du dépôt (3 600 FCFA par défaut) ajoutés au total ;
  - « au compte » : manquants inscrits en casiers dus par le client.
- Vides rendus en excès par un client : écriture « retour de casiers ».
- **Client comptoir** : ni crédit ni « au compte ».
- Paiement unique (`paymentMethod`) ou fractionné (`paiements[]`, la somme doit égaler le total) ; la part crédit est inscrite au compte du client.
- **Plafond** : en ligne, refus au-delà sauf gérant avec `exceedLimit` et motif ; hors ligne, vente acceptée et alerte.
- Journaux : pleins −, vides rendus + (répartis sur les lignes consignées), écritures client.
- Numéro de ticket : préfixe de l'appareil + compteur (`C1-000231`), tiré par l'appareil hors ligne (unique par dépôt, sinon 409) ; le compteur serveur suit le plus grand reçu. Sans appareil : `W-000001`.
- **Annulation** (gérant, motif) : mouvements et écritures inverses, paiements « annulés », alerte et audit ; rien n'est supprimé.
- Vente hors des horaires d'équipe du dépôt : alerte « activité hors horaires ».

## 6. Caisse

- Une seule caisse ouverte par vendeur. Un caissier doit l'ouvrir avant de vendre (sinon 422 « Ouvrez votre caisse avant de vendre »). Le gérant, le directeur et le propriétaire vendent sans caisse, sauf s'ils ont ouvert la leur ; leurs encaissements apparaissent alors dans « Encaissé hors caisse » du rapport du jour.
- Hors ligne, une vente de caissier sans caisse est acceptée : une caisse (fond 0) est ouverte pour elle et une alerte `cash_offline_sale` est créée.
- Attendus par mode = fond + paiements valides de la session (espèces, MTN, Moov, virement ; crédit à part).
- Clôture : écart = espèces comptées − attendu ; **explication obligatoire pour tout écart** (5 caractères minimum, lot 8) ; alerte si écart ≠ 0 (critique au-delà de 5 000).
- Aucune vente ni paiement dans une session clôturée. Un vendeur ne voit et ne clôture que sa caisse ; le gérant toutes, et les valide.
- À la clôture : paiements mobiles non rapprochés → alerte ; rapport journalier envoyé au propriétaire.
- Encaissement de créance : jamais « à crédit » ; un caissier doit avoir une caisse ouverte pour les espèces, le gérant peut encaisser hors caisse.

## 7. Synchronisation hors ligne

- Lot traité dans l'ordre, **une transaction par opération** ; une opération déjà connue renvoie son résultat précédent (idempotence par identifiant d'opération).
- Contrôles différés → **alertes**, pas de rejet : stock négatif, plafond dépassé, heure de l'appareil en avance de plus de 15 minutes.
- Rejet : appareil désactivé, opération invalide (validation, droits) ; une alerte « opération rejetée » prévient le gérant.
- Chaque type exige le rôle de l'opération en ligne (vente : vendeur ; casse, comptages : magasinier ; client : gérant).
- `lastSyncAt` de l'appareil mise à jour à chaque lot.

## 8. Réception fournisseur

- Le magasinier compte **à l'aveugle** : les quantités facturées, écarts et montants ne lui sont jamais renvoyés. Son `POST /purchase_receipts` crée un achat « compté ».
- Le gérant peut saisir l'achat, les quantités facturées, les prix d'achat et les règlements en **une seule requête** : l'achat est validé immédiatement, dans la même transaction. Il peut aussi valider ensuite un achat compté par le magasinier. Hors ligne, cette même opération passe par `/api/sync` avec le type `purchase.create`.
- Le stock ne bouge qu'à la **validation** : pleins comptés +, vides rendus au chauffeur −.
- Écart = compté − facturé ; alerte « écart de réception » s'il y en a un.
- Montant = Σ facturé × prix d'achat courant ; consigne due = (casiers consignés reçus − vides rendus) × consigne.
- Numéros de document facultatifs (question 40 du questionnaire terrain encore ouverte).
- À la validation, le montant facturé (marchandise + consigne due) est inscrit au compte fournisseur.

## 8 bis. Compte fournisseur

- `dp_supplier_ledger_entry` est en **ajout seul** et porte le solde : + = le dépôt doit au fournisseur, − = il a payé. Le solde est calculé par site (ou consolidé pour un rôle compagnie).
- Une validation d'achat crée l'écriture `purchase` ; chaque règlement crée un `dp_supplier_payment` et l'écriture `payment` correspondante. Toute écriture passe par `SupplierLedgerService`.
- Un paiement ne peut pas dépasser le **reste dû** de l'achat ciblé, ni le solde du fournisseur lorsqu'aucun achat n'est ciblé. Un achat non validé ne peut pas être réglé.
- Modes : espèces, MTN MoMo, Moov Money, virement ; pas de crédit. Les paiements fournisseurs en espèces ne passent **pas** par la caisse d'un caissier : c'est le gérant qui paie, hors caisse.
- Le solde (`balance`) n'est renvoyé qu'au gérant et plus (`price:purchase`) ; le magasinier ne le voit jamais.

## 8 bis. Produits (lot 6)

- Le **journal de stock** (`GET /stock_movements`) et les quantités du catalogue (`fullCrates`, `emptyCrates`, seuil, statut) ne sont envoyés qu'au **gérant et plus** : le magasinier compte à l'aveugle, il ne reçoit que le catalogue (nom, catégorie, format, casier consigné).
- Statut d'un produit (PWA) : **Rupture** à 0 casier plein, **Stock bas** sous le seuil, sinon **Suffisant**. Prix d'achat, prix de vente et seuil se changent par `PATCH /site_products/{id}` (gérant et plus), avec trace dans `traces` ; ils s'appliquent aux opérations suivantes.

## 9. Inventaire

- Comptage pleins + vides, à l'aveugle, hors ligne possible ; validation **en ligne**, par une **autre personne** que le compteur. Seul le **propriétaire** peut valider son propre comptage : l'inventaire est alors marqué « compté et validé par la même personne » (`selfValidated`).
- **Périmètre** : complet (tous les produits actifs du site ; la PWA montre les non comptés avant l'envoi, à compter ou à confirmer « 0 ») ou partiel (catégories `dp_category`, ou sélection). Les produits hors du périmètre ne sont pas touchés.
- **Heure par ligne** (`counted_at`, prise par l'appareil) : bornée à [ouverture de l'inventaire − 12 h ; réception + 5 min], sinon heure de réception et ligne marquée « heure de l'appareil corrigée ».
- **Attendu à l'heure du comptage** : stock actuel − mouvements du produit dont `occurred_at` est **strictement** après `counted_at` (à la même minute, l'opération est déjà comptée). L'écart (compté − attendu) corrige le stock **actuel** : on peut compter pendant que le dépôt vend. Valeur = écart pleins × prix d'achat + écart vides × consigne. Le gérant voit l'aperçu avant de valider (`GET /stock_counts/{id}/preview`, rien n'est enregistré).
- Un achat validé **après** le comptage entre en stock à l'heure de la validation (mouvement daté de la validation) : il ne crée pas d'écart. Un achat créé et validé d'un coup par le gérant garde l'heure de sa saisie.
- **Opération reçue en retard** : une opération faite avant le comptage d'une ligne déjà validée mais reçue après (vente hors ligne) corrige la première ligne validée comptée à cette heure ou après : écart et valeur recalculés (ancien écart gardé dans `correctedFromFull`), mouvement « correction d'inventaire » de sens contraire, alerte `stock_count_corrected`. Le stock final est juste.
- **Recomptage** : le validateur peut renvoyer des lignes « À recompter » au lieu de donner un motif ; l'inventaire passe « À recompter », rien ne bouge. Le recomptage est à l'aveugle ; la ligne prend la nouvelle heure ; le premier chiffre est gardé (`firstCountFull/Empty/At`, visible du gérant seulement). L'inventaire repasse « À valider ».
- **Zones** (facultatives, `dp_stock_zone`) : un inventaire peut porter une zone. À la validation, les inventaires des **autres zones** du site encore à valider, faits dans les 12 h, sont validés **ensemble** : quantités additionnées, attendu à l'heure de la dernière ligne du produit. Limite connue : un mouvement entre deux zones comptées à des heures différentes n'est pas détecté (sans effet pour un site sans zones).
- **Motif obligatoire** pour chaque écart (casse, perte / vol, erreur de saisie, offert, non justifié).
- Mouvements « inventaire » = écarts ; une alerte par produit en écart (« Écart d'inventaire de 3 casiers sur Castel 65 cl (équipe soir). Valeur : 19 350 FCFA. »).

## 10. Alertes et WhatsApp

- Les alertes sont créées dans la transaction de l'opération et envoyées **après** la réponse (Messenger).
- Envoi seulement si le type est activé dans les préférences du dépôt et s'il y a des destinataires ; une alerte n'est jamais envoyée deux fois.
- Message : « <Dépôt> · <message de l'alerte> ».
- Rapport journalier à l'heure réglée (une fois par jour) et à chaque clôture de caisse.

## 11. Rapports

- Chiffre d'affaires = Σ totaux des ventes valides (consigne comprise) ; marge = Σ quantité × (prix − prix d'achat) figés.
- Vue consolidée (`site=all`, ou par défaut sans site actif) réservée à l'OWNER et au DIRECTOR, sur les sites de leur compagnie ; le tableau de bord y ajoute les chiffres du jour **par site** (`bySite` : CA, ventes, casiers, caisses ouvertes, stocks bas, alertes non lues). Le Super-admin y accède en lecture seule avec `company=`.
- Pertes = casse + écarts d'inventaire négatifs, valorisés au prix d'achat courant et à la consigne.

## 12. Mobile money

- Un paiement MTN MoMo / Moov porte la référence de transaction ; la passerelle (PayConnect, ou simulée) confirme → `rapproche = true` (montant identique exigé si la passerelle le donne).
- Rapprochement automatique toutes les 5 minutes (`app:cron`).

## 13. Abonnements

- Packs : Essentiel (vente, stock, clients, caisse), Contrôle (+ réception, inventaire, rapports, alertes), Premium (+ WhatsApp, mobile money). L'abonnement est **par compagnie** (`dp_subscription.company_id`) et borne le nombre de **sites** (`sites_allowed`) : le Super-admin ne peut pas créer de site au-delà.
- Route d'un module non souscrit : 403 explicite ; abonnement suspendu ou expiré : 403. Une compagnie sans abonnement a accès à tout.

## Paramètres du site (lot 11)

- `dp_site.settings` (JSON) : `ifu`, `openingTime` / `closingTime`, `paymentMethods`, `defaultFloat`, `blockOverLimit`. Clés inconnues ignorées ; **espèces toujours acceptées**.
- Une vente en ligne avec un mode non accepté est refusée (422) ; une vente faite hors ligne passe.
- `blockOverLimit = false` : la vente au-delà du plafond passe sans motif, l'alerte `credit_limit_exceeded` prévient le gérant.
- Heures d'ouverture et de fermeture renseignées : elles remplacent les plages des équipes pour l'alerte « Activité hors horaires ».
- « Relancer un client après (jours) » = `return_delay_days` ; consigne = `crate_deposit`. Modifiables par le gérant et plus (`SITE_EDIT`).
