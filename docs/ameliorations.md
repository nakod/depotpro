# Améliorations à prévoir

Points relevés en revue, à corriger plus tard (pas urgents). Chaque point indique ce qui existe aujourd'hui et ce qui est attendu.

> **Pour implémenter** : commencer par le **point 22**, qui donne l'ordre des lots, la correspondance entre les maquettes `docs/template/` et la PWA, et ce qui sera contrôlé.

| # | Sujet | Statut |
|---|---|---|
| 1 | Afficher la date d'expiration (Super-admin : liste des compagnies ; métier : liste des sites) | À faire |
| 2 | Support : session « en tant que » en écriture, pour aider le client à renseigner des informations | À faire |
| 3 | Motif d'une intervention du Support : liste de motifs au lieu d'un texte libre | À faire |
| 4 | Œil pour afficher / masquer le mot de passe ou le code saisi | À faire |
| 5 | Menu latéral : le bouton profil (en bas) ouvre un sous-menu avec les « Réglages » | À faire |
| 6 | Type de client : ajouter l'option « Autre » | Fait (lot 7) |
| 7 | « Approvisionnement » devient « Achats » : liste des achats, bouton « Nouvel achat » en haut à droite | À faire |
| 8 | « Ventes » : liste des ventes, bouton « Nouvelle vente » (choix des produits, puis paiements) | À faire |
| 9 | Maquettes des pages « Nouvelle vente » et « Nouvel achat » à partir de captures d'écran | Maquettes faites (`docs/template/`), à valider |
| 10 | Catalogue simplifié : produit générique + catalogue par site (`dp_site_product`), prix et stock par site, catégories en table (`dp_category`) | Fait (lot 1) ; fusion Super-admin à faire |
| 11 | Vente et caisse : le caissier ouvre sa caisse avant de vendre ; le gérant (et plus) vend directement, sans caisse | Fait (lots 2 et 8) |
| 12 | Menu latéral simplifié : un mot par entrée, sans sections, réglages dans le menu profil | Décidé le 4 décembre 2026, à faire |
| 13 | Personnes sur plusieurs sites : sites cochés à la création, « Tous les sites », numéro déjà connu, réaffectation | Décidé le 4 décembre 2026, à faire |
| 14 | Abonnement : « Achats » dans le pack Essentiel | À décider |
| 15 | Prix : appliquer un changement de prix à plusieurs sites | À décider |
| 16 | Caissier sur plusieurs sites : une seule caisse ouverte à la fois | À décider |
| 17 | Fournisseurs et clients partagés : qui crée, qui modifie ; création d'un client par le caissier | Clients faits (lot 7) ; fournisseurs : page à dessiner |
| 18 | Création d'un produit : en ligne seulement | À décider |
| 19 | Inventaire : validation par le propriétaire seul dans un petit dépôt | Fait (lot 5) : propriétaire seul, pas le directeur |
| 20 | Consigne par produit (question terrain) | À vérifier sur le terrain |
| 21 | Inventaire : stock attendu à l'heure du comptage, complet ou partiel, recomptage, zones | Fait (lot 5) |
| 25 | Paiement d'une vente : présentation « Pavé numérique » pour tablette et téléphone | Maquette faite (7 décembre 2026) ; PWA à faire |
| 26 | Vente : mettre un panier en attente et servir un autre client | Maquette et PWA faites (7 décembre 2026) ; journal du gérant : appareil seul pour l'instant, serveur à décider |
| 22 | **Implémentation des nouvelles interfaces** (`docs/template/`) : cahier de réalisation par lots, à suivre pour les points 4 à 21 | Lots 0 et 1 faits ; lots 2 à 12 à faire |
| 23 | Menu latéral à sous-menus (Ventes, Achats, Produits) ; pages Fournisseurs et Catégories | Maquettes et PWA faits (7 décembre 2026) |
| 24 | Création d'un produit : catégorie en recherche avec liste, création de la catégorie dans un panneau, retour au produit | Maquette et PWA faites (7 décembre 2026) |

---

## 1. Afficher la date d'expiration

**Demande.** Voir d'un coup d'œil quand un abonnement expire :

- **Super-admin** : une colonne **Expiration** dans la liste des compagnies (page d'arrivée `/admin`).
- **Métier** : la date limite visible quand on arrive sur la liste de ses sites.

**Aujourd'hui.**

- L'expiration est portée par l'**abonnement de la compagnie** (`dp_subscription.ends_at`, vide = sans fin), pas par chaque site. Tous les sites d'une compagnie ont donc la même date.
- La date n'apparaît que dans la fenêtre « Abonnement » du Super-admin et sur la page `/admin/abonnements`. La liste des compagnies ne l'affiche pas ; les comptes métier ne la voient nulle part.
- Une nouvelle compagnie démarre avec un **essai de 3 mois** : sa date d'expiration existe dès la création.

**Attendu.**

- **Liste des compagnies (Super-admin)** : colonne **Expiration** = date de fin de l'abonnement, avec un badge :
  - « Sans fin » si aucune date ;
  - **orange** « Expire dans N j » à moins de 30 jours ;
  - **rouge** « Expirée » une fois la date passée ;
  - tri possible sur cette colonne, pour traiter d'abord les échéances proches.
- **Métier, liste des sites** : rappel de la date limite de l'abonnement :
  - écran **Choisir le site** (après la connexion) : une ligne « Abonnement valable jusqu'au … » au-dessus de la liste ;
  - tableau de bord consolidé (**Par site · aujourd'hui**) du propriétaire et du directeur : même rappel en tête de tableau ;
  - à moins de 30 jours de l'échéance, un bandeau d'avertissement (« Votre abonnement expire le … : contactez DépôtPro ») pour le **propriétaire** et le **directeur**.

**Avis / points à décider.**

- **Qui voit la date côté métier** : je propose propriétaire, directeur et gérant ; pas les vendeurs ni les magasiniers, pour qui l'information n'est pas utile.
- **Une date par compagnie ou par site** : aujourd'hui une seule par compagnie, ce qui suffit si l'abonnement est facturé par compagnie. Une date par site (comme `expiredAt` dans Nassina) ne serait utile que si chaque site est facturé séparément.
- **Après l'expiration** : décider ce qui se passe (lecture seule, blocage comme une suspension, ou simple avertissement pendant un délai de grâce). Aujourd'hui, seule la suspension bloque les modules.
- Rappel automatique possible plus tard (WhatsApp au propriétaire à J-30, J-7, J-1), via la commande `app:cron`.

**Fichiers concernés.** Serveur : exposer la date de fin et le statut de l'abonnement dans la liste des compagnies (`GET /api/admin/companies`) et dans `GET /api/me` (compagnie active) pour le métier. PWA : `src/pages/admin/Depots.tsx` (colonne), `src/pages/auth/ChoisirSite.tsx`, `src/pages/gerant/TableauDeBord.tsx` (rappel et bandeau).

---

## 2. Support : session « en tant que » en écriture

**Demande.** Le Support doit pouvoir **écrire** quand il se connecte en tant qu'un client, pour l'aider à renseigner certaines informations (par exemple saisir une réception, créer des clients, compléter des paramètres).

**Aujourd'hui.**

- Le Support ouvre l'espace d'un client en **lecture seule** : il voit ce que voit l'utilisateur, sans rien pouvoir modifier.
- La session **en écriture** (`entry`) était réservée au Super-admin. Depuis que seul le Support se connecte « en tant que », plus personne ne peut l'ouvrir.
- Le mécanisme existe déjà côté serveur : en écriture, chaque opération porte aussi l'identifiant de l'intervenant (`impersonator_id`), et la session est tracée (motif, IP, début, fin), visible par le propriétaire.

**Attendu.**

- **Serveur** (`src/State/Processor/ImpersonationStartProcessor.php`) : autoriser `entry: true` au Support (`ROLE_IMPERSONATOR`), toujours sur les seuls sites qui lui sont confiés.
- **PWA** (`src/pages/support/Recherche.tsx`, fenêtre « Se connecter en tant que ») : une case **« Session en écriture »**, décochée par défaut, avec le rappel « Chaque modification portera votre nom en plus de celui de l'utilisateur ».
- Bandeau rouge de la session : indiquer **« en écriture »** ou **« lecture seule »**.
- Restent **toujours interdits**, même en écriture : changer un code ou un mot de passe, modifier les comptes et les rôles, ouvrir une autre intervention, `/api/sync`, back-office.
- **Interventions** (propriétaire, Super-admin, « Mes interventions ») : afficher si la session était en écriture, et pouvoir retrouver les opérations faites par l'intervenant.
- Mettre à jour `REGLES-METIERS.md` (§ Impersonation), le tutoriel (profil Support) et les tests (`ImpersonationTest` : une vente faite par le Support en écriture porte `impersonator_id` = le Support ; le changement de code reste refusé).

**À décider.**

- Faut-il un **motif plus précis** pour une session en écriture (par exemple n° de ticket obligatoire) ?
- Faut-il **prévenir le propriétaire** (WhatsApp) à l'ouverture d'une session en écriture sur son dépôt ?

---

## 3. Motif d'une intervention du Support : liste de motifs

**Question.** Quand le Support se connecte « en tant que » un client, la fenêtre demande un **motif**. Quelle table l'alimente ?

**Aujourd'hui.**

- **Aucune table de référence** : le motif est un **texte libre** saisi à chaque fois (« Motif (obligatoire : n° de ticket ou explication) », 5 caractères minimum).
- Il est enregistré tel quel dans la session : table `dp_impersonation_session`, colonne `reason` (255 caractères), et repris dans le journal d'audit (`impersonation.start`).
- Conséquence : des motifs écrits chacun à sa façon, difficiles à regrouper (statistiques des demandes d'assistance, motifs les plus fréquents).

**Attendu.**

- **Nouvelle table de référence** des motifs, par exemple `dp_support_reason` : libellé (« Problème de caisse », « Aide à la saisie d'une réception », « Synchronisation bloquée », « Formation », « Paramétrage du site », « Autre »…), ordre d'affichage, actif / inactif, et éventuellement « exige un n° de ticket ».
- **Gérée par le Super-admin** (nouvelle page, à côté de « Pays et indicatifs ») : ajouter, renommer, réordonner, désactiver un motif. Un motif déjà utilisé n'est jamais supprimé, seulement désactivé.
- **Fenêtre « Se connecter en tant que »** : une **liste déroulante** des motifs actifs, plus un champ **précision / n° de ticket** (obligatoire si le motif est « Autre » ou s'il exige un ticket).
- **Session** : garder le lien vers le motif (`dp_impersonation_session.reason_id`) **et** le texte au moment de l'intervention (la trace survit au renommage ou à la désactivation d'un motif), plus la précision.
- **Historiques d'interventions** (propriétaire, Super-admin, « Mes interventions ») : afficher le motif et la précision ; filtre par motif côté Super-admin.
- Motifs de départ installés par une migration ; les sessions existantes gardent leur texte libre (sans motif rattaché).

**Lien avec le point 2.** Un motif peut indiquer s'il autorise une session **en écriture** (par exemple « Aide à la saisie » oui, « Consultation » non).

**Fichiers concernés.** Serveur : nouvelle entité et ressource (`SupportReason`), `src/Dto/ImpersonationInput.php`, `src/State/Processor/ImpersonationStartProcessor.php`, `src/Entity/ImpersonationSession.php`, migration. PWA : `src/pages/support/Recherche.tsx` (fenêtre), nouvelle page Super-admin, pages d'interventions.

---

## 4. Œil pour afficher / masquer le mot de passe ou le code saisi

**Demande.** Pouvoir vérifier ce qu'on a tapé dans un champ mot de passe ou code, grâce à une icône **œil** dans le champ.

**Aujourd'hui.** Les champs sont masqués (`type="password"`) sans moyen de les afficher : une faute de frappe ne se voit qu'au refus de connexion.

**Attendu.**

- Un composant unique, par exemple `PasswordInput` (`src/components/`), à utiliser partout : champ masqué par défaut, bouton **œil** à droite du champ qui bascule entre masqué et visible (icône œil barré quand le texte est visible).
- Accessibilité : bouton avec libellé « Afficher le mot de passe » / « Masquer le mot de passe » (ou « le code »), `aria-pressed`, utilisable au clavier ; il ne doit pas soumettre le formulaire (`type="button"`).
- Le texte **repasse en masqué** après l'envoi du formulaire et quand on quitte la page.
- Garder les réglages actuels des champs : pavé numérique et 4 chiffres pour les codes, `autoComplete` (`current-password`, `new-password`).
- Ajouter l'icône œil / œil barré dans `src/theme/icons.tsx`.

**Écrans concernés.**

- Connexion des dépôts `/connexion` (code à 4 chiffres) : `src/pages/auth/Connexion.tsx`.
- Connexion de l'équipe DépôtPro `/admin/connexion` (mot de passe) : `src/pages/auth/AdminSignin.tsx`.
- Première connexion, choix du code (nouveau code et confirmation) : `src/pages/auth/ChangerCode.tsx`.
- Mon compte (actuel, nouveau, confirmation) : `src/pages/auth/MonCompte.tsx`.
- Réinitialisation du mot de passe d'un compte plateforme : `src/components/ReinitialiserCode.tsx`.
- Création d'un compte plateforme (Super-admin) : `src/pages/admin/Comptes.tsx`. Le mot de passe y est aujourd'hui **affiché en clair** : le masquer par défaut, avec l'œil.
- Déverrouillage hors ligne (`src/pages/auth/Deverrouiller.tsx`) : vérifier le champ et appliquer le même composant.

---

## 5. Menu latéral : le bouton profil ouvre un sous-menu « Réglages »

**Demande.** En bas du menu latéral, un clic sur le **bouton profil** (avatar, nom, rôle) ouvre un **sous-menu latéral** qui regroupe les boutons de la partie **« Réglages »**. Le menu principal ne garde que le travail courant.

**Aujourd'hui** (`frontend/src/navigation.ts`, `frontend/src/layout/AppLayout.tsx`).

- Le menu du **gérant** a une section « Réglages » : **Utilisateurs**, **Appareils**, **Paramètres**, **Mon compte**.
- En bas du menu, le bloc profil affiche l'avatar, le nom, le rôle et le lien **Se déconnecter** ; il n'est pas cliquable.
- Les autres profils ont des rubriques équivalentes dans d'autres sections : « Contrôle » pour le propriétaire et le directeur (Ma compagnie, Paramètres du site, Utilisateurs, Interventions support, Journal d'audit, Mon compte), « Compte » pour le vendeur, le magasinier et le Support, « Équipe » pour le Super-admin.

**Attendu.**

- **Bouton profil cliquable** (avatar, nom, rôle, petite flèche) : il ouvre un **panneau latéral** qui s'affiche à côté du menu (ou par-dessus sur téléphone), avec :
  - en tête : nom, rôle, compagnie et site actifs ;
  - les entrées de la section « Réglages » : Utilisateurs, Appareils, Paramètres, Mon compte ;
  - en bas : **Se déconnecter**.
- La section « Réglages » **disparaît du menu principal**.
- Le panneau se ferme au choix d'une entrée, à un clic ailleurs ou sur Échap ; l'entrée de la page affichée y est mise en évidence, et le bouton profil aussi quand on est sur l'une de ces pages.
- Menu replié (icônes seules) : le bouton profil reste l'avatar, le panneau s'ouvre de la même façon.
- Les **droits ne changent pas** : chaque entrée reste visible seulement pour les profils qui y ont accès.

**Décidé (4 décembre 2026, avec le point 12).** Contenu du menu profil, pour tous les profils :

- Mon compte (tous) ;
- Utilisateurs, Appareils, Paramètres (gérant, directeur, propriétaire) ;
- Ma compagnie, Aide du support (propriétaire) ;
- Historique, ex-« Journal d'audit » (propriétaire, directeur) ;
- Équipe DépôtPro : Comptes, Pays, Interventions, Historique (Super-admin) ;
- Se déconnecter (tous).

Le panneau n'a pas de titre « Réglages » : il s'ouvre sous le nom et le rôle de la personne. Le menu principal ne garde plus que le travail courant (point 12).

**Fichiers concernés.** `src/navigation.ts` (marquer les entrées du sous-menu, par exemple `reglage: true`), `src/layout/AppLayout.tsx` (bouton profil et panneau, réutiliser la logique de fermeture de `src/components/MenuActions.tsx`), `src/theme/style.css`.

---

## 6. Type de client : ajouter l'option « Autre »

**Demande.** Pouvoir classer un client qui n'entre dans aucun type existant, avec une option **« Autre »**.

**Aujourd'hui.**

- Le type est enregistré dans `dp_customer.type` (texte), mais la liste des valeurs est **figée dans le code** : `backend/src/Enum/CustomerType.php` (le serveur refuse toute autre valeur) et `frontend/src/lib/format.ts` (`TYPES_CLIENT`, libellés).
- 7 types : Maquis (par défaut), Bar, Hôtel, Buvette, Boutique, Événementiel, Particulier. Pas d'« Autre ».

**Attendu.**

- **Serveur** : ajouter `case OTHER = 'other'` (libellé « Autre ») à `CustomerType`. La colonne est déjà un texte de 20 caractères : pas de changement de structure ; mettre à jour la documentation de l'enum dans la migration initiale si elle la décrit.
- **PWA** : ajouter `other: 'Autre'` à `TYPES_CLIENT`, en **dernière position** de la liste déroulante (fiche client, filtre par type des clients).
- **Précision facultative** : quand « Autre » est choisi, un champ « Précisez » (ex. « Cantine scolaire ») enregistré avec le client (nouvelle colonne `dp_customer.type_detail`, facultative), affiché à côté du type dans la liste des clients.
- Rapports et filtres par type : « Autre » apparaît comme les autres types.
- Mettre à jour `openapi.json` / `schema.d.ts`, `REGLES-METIERS.md` (§ Référentiel, si la liste y figure) et les tests (création d'un client de type « Autre »).

**Plus tard, si la liste doit pouvoir évoluer sans redéployer.** Remplacer l'enum par une table de référence des types (gérée par le Super-admin pour toutes les compagnies, ou par chaque compagnie), en reprenant les 8 types comme valeurs de départ.

---

## 7. « Approvisionnement » devient « Achats » (liste + nouvel achat)

**Demande.**

1. **Des mots simples** : remplacer **« Approvisionnement »** par **« Achats »** partout (menu, titres de page, abonnement, textes d'aide, tutoriel).
2. **Un clic sur « Achats »** affiche la **liste de tous les achats**.
3. **Un bouton « Nouvel achat » en haut à droite** de la liste ouvre une **nouvelle page** où l'on saisit les informations de l'achat.

**Aujourd'hui.**

- L'entrée **Approvisionnement** du gérant (`/gerant/reception`) et **Réception** du magasinier (`/magasin/reception`) ouvrent directement le **formulaire de réception** (`src/pages/magasin/Reception.tsx`, comptage à l'aveugle, photo du bon) : on ne voit pas les achats déjà saisis.
- Les réceptions existantes ne se voient que dans **Validations** (`src/pages/gerant/Validations.tsx`), filtrées par statut, pour la validation du gérant (quantités facturées, bon PDF).
- Le serveur sait déjà lister les réceptions : `GET /api/purchase_receipts` (filtre `status`), table `dp_purchase_receipt`.

**Attendu.**

- **Libellés** : « Achats » remplace « Approvisionnement » dans le menu du gérant, les titres, le nom du module dans l'abonnement (`receipts` → libellé « Achats ») et la documentation (tutoriel, README). Côté magasinier, « Réception » peut devenir « Achats » aussi, ou rester « Réception » (voir À décider).
- **Menu** : l'entrée **« Achats »** (gérant ; propriétaire et directeur une fois entrés dans un site, voir point 12) mène à `/gerant/achats`.
- **Liste des achats** (page d'arrivée) : date, fournisseur, n° de bon / facture, nombre de casiers, montant (si validé), saisi par, **statut** (à valider, validé, écart) ; recherche et filtres par période, fournisseur et statut ; plus récents en premier, pagination.
- **Bouton « Nouvel achat »** en **haut à droite** de la liste : ouvre une **page dédiée** (`/gerant/achats/nouveau`) avec le formulaire de saisie (même logique qu'aujourd'hui, brouillon hors ligne conservé) et un bouton Retour ; après l'enregistrement, retour à la liste avec l'achat en tête.
- **Clic sur une ligne** : détail de l'achat (lignes produit, quantités comptées et facturées, écarts, photo du bon, bon PDF)  ; le gérant **valide depuis ce détail** (bouton **Valider**). La page « Validations » disparaît (point 12) : les achats à valider se retrouvent par le filtre « À valider » de la liste et le badge « N à valider » du menu.
- Totaux de la période en bas de liste (casiers, montant).
- Les droits ne changent pas : le magasinier saisit, le gérant valide. Le module `receipts` (libellé « Achats ») passe dans le pack **Essentiel** (point 14).

**Décidé (4 décembre 2026, avec le point 12).**

- Le magasinier a lui aussi l'entrée **« Achats »** : même liste, même bouton « Nouvel achat ».
- Il voit les achats du site, **sans** quantités facturées, écarts ni montants (comptage à l'aveugle) ; il ne valide pas.

**Fichiers concernés.** PWA : `src/navigation.ts`, `src/App.tsx` (routes `achats`, `achats/nouveau`, `achats/:id`), nouvelle page `src/pages/gerant/Achats.tsx`, `src/pages/magasin/Reception.tsx` (formulaire réutilisé). Serveur : vérifier les filtres de `GET /api/purchase_receipts` (période, fournisseur) et les champs exposés selon le rôle (pas de quantités facturées pour le magasinier).

---

## 8. « Ventes » : liste des ventes, puis « Nouvelle vente »

**Demande.** Même logique que les achats (point 7) :

1. Un clic sur **« Ventes »** affiche la **liste des ventes**.
2. Un bouton **« Nouvelle vente »** (en haut à droite) ouvre la page de saisie.
3. Sur cette page : on **sélectionne les produits**, puis on **affiche les paiements** (espèces, MTN MoMo, Moov Money, crédit client) avant de valider.

**Aujourd'hui.**

- L'entrée du menu s'appelle **« Nouvelle vente »** (vendeur `/vente`, gérant `/gerant/vente`) et ouvre directement l'écran de saisie (`src/pages/vente/Vente.tsx`) : on ne voit pas les ventes déjà faites.
- Les ventes passées ne se retrouvent qu'indirectement : **Ma caisse** (vendeur, `/vente/caisse`), **Caisse** (gérant, `/gerant/caisse`), rapports.
- Le serveur sait déjà lister les ventes : `GET /api/sales` (table `dp_sale`).

**Attendu.**

- **Menu** : l'entrée devient **« Ventes »** (caissier, gérant, et propriétaire / directeur dans un site). L'ouverture et la clôture de caisse restent à part : **« Ma caisse »** pour le caissier, **« Caisses »** pour le gérant (points 11 et 12).
- **Caisse** : le caissier doit avoir ouvert sa caisse avant de vendre (l'écran le lui propose) ; le gérant, le directeur et le propriétaire vendent **sans caisse** (point 11).
- **Liste des ventes** (page d'arrivée) : n° de ticket, date et heure, client, nombre de casiers, montant, mode de paiement, reste à payer (crédit), vendeur, statut (payée, à crédit, annulée) ; recherche, filtres par période, client, vendeur et mode de paiement ; plus récentes en premier ; totaux de la période en bas.
  - **Vendeur** : ses ventes du jour par défaut.
  - **Gérant** : toutes les ventes du site.
- **Bouton « Nouvelle vente »** en **haut à droite** : ouvre une page dédiée (`/vente/nouvelle`, `/gerant/ventes/nouvelle`) en deux temps :
  1. **Produits** : choix des produits (recherche, catégories, quantités en casiers / bouteilles), emballages rendus et consigne, client ;
  2. **Paiement** : total, mode(s) de paiement, montant reçu, monnaie à rendre ou reste en crédit ; puis **Valider** (avec le spinner, point déjà fait).
  Après validation : ticket (impression / WhatsApp) et retour à la liste avec la vente en tête. Le brouillon hors ligne et la file d'envoi actuels sont conservés.
- **Clic sur une ligne** : détail de la vente (lignes, emballages, paiements, ticket à réimprimer), et les actions déjà prévues par les règles (annulation avec motif, selon les droits).
- La mise en page exacte de « Nouvelle vente » sera reprise des captures d'écran (point 9).

**Fichiers concernés.** PWA : `src/navigation.ts`, `src/App.tsx` (routes liste / nouvelle / détail), nouvelle page de liste, `src/pages/vente/Vente.tsx` (saisie en deux étapes). Serveur : vérifier les filtres de `GET /api/sales` (période, client, vendeur, mode de paiement) et la restriction du vendeur à ses propres ventes.

---

## 9. Maquettes « Nouvelle vente » et « Nouvel achat » à partir de captures d'écran

**Fait (4 décembre 2026).** Toutes les maquettes sont dans `docs/template/` ; leur implémentation est décrite au **point 22**. Captures rangées dans `docs/achat-vente/` (logiciels de facturation Abby et Indy). Maquettes HTML dans `docs/template/` : `ventes.html`, `nouvelle-vente.html`, `achats.html`, `nouvel-achat.html`, ouvrables depuis `docs/template/index.html` ; leur organisation est décrite dans `docs/template/LISEZMOI.md`. Reste à les valider, puis à les implémenter dans la PWA (points 7 et 8).

**Demande.** L'utilisateur va fournir des **captures d'écran** d'écrans de vente et d'achat existants, à exploiter pour concevoir les pages **« Nouvelle vente »** (point 8) et **« Nouvel achat »** (point 7).

**À faire quand les captures seront disponibles.**

- Les ranger dans `docs/captures/` (ventes et achats séparés).
- En tirer la disposition retenue : zone de choix des produits, panier, zone de paiement, boutons, ce qui est visible sur téléphone et sur tablette.
- Mettre à jour la maquette de référence (`template/`) puis implémenter les points 7 et 8 en s'appuyant dessus.
- Ne pas reprendre la marque, les logos ni les textes d'un autre logiciel : seulement l'organisation de l'écran.

---

## 10. Catalogue simplifié : produit générique + catalogue par site

**Demande** (4 décembre 2026). Le schéma produit / prix / stock est jugé trop complexe. On le simplifie sur le modèle des mesures de Qoutur (`measure` générique + `company_measure`), mais **par site** :

- le **produit est générique**, commun à toute la plateforme ;
- chaque **site incorpore** dans son propre catalogue les produits qu'il vend, avec **son prix** et **son stock**.

**Aujourd'hui** : trois tables et deux règles de priorité pour lire « ce que le site vend, à quel prix, combien il en a ».

- `dp_product` : catalogue commun (`company_id` NULL, Super-admin) **ou** propre à une compagnie ;
- `dp_product_price` : prix historisés, de la compagnie (`site_id` NULL) **ou** du site, le prix du site remplaçant celui de la compagnie ;
- `dp_stock` : stock par site et par produit (cache du journal).

**Comparaison avec Doqita (module stock).** Doqita met tout sur une fiche par site (`StockArticle` : produit, prix, stock), recopiée sur chaque site, sans produit générique ni journal des mouvements (stock écrasé, historique en JSON), avec une chaîne de documents lourde (commande → livraison → facture → paiement, à l'achat comme à la vente). On **reprend** l'idée « une ligne = un produit sur un site, avec son prix et son stock » ; on **ne reprend pas** la chaîne de documents : un achat reste une réception (`dp_purchase_receipt`), une vente reste un ticket (`dp_sale`), et le journal `dp_stock_movement` est conservé.

### Modèle cible

```
dp_product            produit générique (toute la plateforme)
  id, name, format, category_id, units_per_crate, deposit,
  barcode, abbreviation, color, text_color, image, active,
  created_by_site_id (NULL = créé par le Super-admin)

dp_category           catégorie (toute la plateforme)
  id, label, slug UNIQUE, sort_order, active,
  created_by_site_id (NULL = créée par le Super-admin),
  traces              JSON : création et modifications

dp_site_product       catalogue du site
  id, site_id, product_id            UNIQUE(site_id, product_id)
  custom_name         facultatif (« Castel petit »)
  sale_price, purchase_price         prix du site, en FCFA (entiers)
  full_crates, empty_crates          stock du site (cache du journal)
  alert_threshold, sort_order, active
  traces              JSON : historique de création et de modification
  + created, updated, version (verrou optimiste)
```

| Table | Changement |
|---|---|
| `dp_product` | plus de `company_id` : tous les produits sont génériques ; `category` (liste figée) devient `category_id` |
| `dp_category` | **nouvelle** : catégories communes à la plateforme (voir ci-dessous) |
| `dp_site_product` | **nouvelle** : catalogue, prix et stock du site |
| `dp_product_price` | **supprimée** : historique des prix dans `traces` (et le journal d'audit) ; prix figés sur les lignes de vente et d'achat |
| `dp_stock` | **supprimée** : remplacée par les colonnes de stock de `dp_site_product` |
| `dp_stock_movement`, `dp_sale_line`, `dp_purchase_receipt_line`, `dp_stock_count_line` | `product_id` remplacé par `site_product_id` |
| `dp_supplier`, `dp_customer` | inchangées (compagnie) |

### Règles

- **Ajouter au catalogue** (gérant, propriétaire, directeur, dans le site actif) : recherche dans les produits génériques, puis ajout avec prix de vente, prix d'achat et seuil d'alerte. Un produit ne figure qu'une fois par site (422).
- **Produit introuvable** : le site **le crée** ; en une seule opération, le produit est ajouté à `dp_product` (générique, visible ensuite par tous les sites) **et** au catalogue du site (`dp_site_product`). Avant la création, le formulaire montre les produits proches (même nom, même format, même code-barres) pour éviter les doublons ; un même nom + format (comparés sans casse ni espaces) ou un même code-barres est refusé (422).
- **Fiche générique** : modifiable par le Super-admin ; le site qui l'a créée ne modifie que ses propres réglages (`dp_site_product`). Le Super-admin peut **fusionner** deux produits en double (les lignes du catalogue des sites passent sur le produit conservé).
- **Prix par site uniquement** : un changement de prix met à jour `dp_site_product` et ajoute une trace (ancien → nouveau). Les ventes et les achats figent toujours le prix sur la ligne : les marges restent justes.
- **Retirer un produit** du catalogue : `active = false` (jamais supprimé s'il a des mouvements) ; il disparaît de la vente et des listes, l'historique reste.
- **Stock** : `full_crates` / `empty_crates` restent un cache, mis à jour par `StockService` seul, dans la même transaction que le mouvement ; `app:stock:rebuild` le recalcule depuis le journal.
- **Copier le catalogue d'un autre site** (propriétaire, directeur) : ajoute au site les produits de l'autre site, avec ses prix et seuils, stock à zéro.
- **Lecture** : le prix d'achat et les marges restent invisibles pour le vendeur et le magasinier. Les rapports consolidés regroupent par `product_id` (via `dp_site_product`).

### Colonne `traces`

Tableau JSON, une entrée par création ou modification, ajoutée par le serveur (jamais envoyée par l'appareil) :

```json
[
  {"at": "2026-12-04T09:12:00+01:00", "by": 12, "byName": "Koffi A.", "action": "created",
   "changes": {"salePrice": [null, 7500], "purchasePrice": [null, 6450], "alertThreshold": [null, 10]}},
  {"at": "2026-12-10T15:40:00+01:00", "by": 12, "byName": "Koffi A.", "action": "updated",
   "changes": {"salePrice": [7500, 7800]}}
]
```

- Seuls les champs de réglage sont tracés (nom personnalisé, prix, seuil, ordre, actif) ; **pas le stock**, déjà tracé mouvement par mouvement dans `dp_stock_movement`.
- `impersonator` ajouté à l'entrée si la modification vient d'une session Support en écriture.
- Affichage : onglet « Historique » de la fiche produit du site (gérant et plus), avec l'historique des prix.

### Catégories : table `dp_category`

**Aujourd'hui.** La catégorie est une liste figée dans le code (`App\Enum\ProductCategory` : Bière, Sans alcool, Sucrerie, Eau), rangée dans la colonne `dp_product.category`. Ajouter une catégorie demande un développeur et une mise en production.

**Besoin.** Les dépôts vendent plus que ces quatre familles (jus, énergisants, vins, mousseux, spiritueux…). Les maquettes laissent le gérant créer une catégorie en créant un produit (« + Nouvelle catégorie… »), et l'inventaire partiel se fait par catégorie (point 21). Une liste figée ne le permet pas.

**Choix : une table commune à toute la plateforme**, comme `dp_product`. Un produit générique ne peut pas pointer vers des catégories propres à une compagnie. Des catégories par compagnie donneraient plus de liberté, mais aussi des doublons d'un dépôt à l'autre (« Bière », « Bières », « BIERE ») et des rapports globaux difficiles.

| Colonne | Rôle |
|---|---|
| `label` | nom affiché (« Bières ») |
| `slug` | nom normalisé, **unique** : minuscules, sans accents, sans espaces ni ponctuation, pluriel simple retiré (« bieres » → « biere ») ; sert à repérer les doublons |
| `sort_order` | ordre des catégories dans la vente, l'achat et l'inventaire |
| `active` | une catégorie retirée disparaît des choix ; ses produits restent rattachés |
| `created_by_site_id` | site qui l'a créée (NULL = Super-admin) |
| `traces` | JSON, même format que `dp_site_product.traces` |

**Règles.**

- **Créer une catégorie** : depuis « Nouveau produit » (gérant et plus, en ligne seulement), ou par le Super-admin. Le serveur calcule le `slug` ; s'il existe déjà, il **réutilise** la catégorie existante au lieu d'en créer une deuxième, et l'écran affiche le nom retenu (« Bières existe déjà : catégorie réutilisée »).
- **Modifier, fusionner, retirer** : Super-admin seulement. La fusion rattache les produits de l'une à l'autre, puis retire la catégorie en double.
- **Ordre d'affichage** : `sort_order` commun ; dans la vente, chaque site voit seulement les catégories qui ont au moins un produit actif dans son catalogue.
- **Inventaire partiel** (point 21) : `dp_stock_count.categories` garde des **identifiants** de catégorie, pas des libellés (un renommage ne casse pas l'historique).
- **Hors ligne** : les catégories sont envoyées avec le catalogue du site et gardées sur l'appareil ; la création d'une catégorie demande d'être en ligne, comme la création d'un produit.

**Migration.**

1. Créer `dp_category` et y insérer les quatre catégories actuelles (`beer` → Bières, `soft_drink` → Sans alcool, `soda` → Sucreries, `water` → Eau), dans cet ordre.
2. Ajouter `dp_product.category_id` (clé vers `dp_category`), le remplir depuis l'ancienne colonne, le rendre obligatoire, puis supprimer `dp_product.category`.
3. Supprimer l'enum `ProductCategory` et ses usages (filtres API, fixtures, tests, traductions).

**API.** Ressource `Category` en lecture pour tous les rôles connectés (`GET /api/categories`) ; création par `POST /api/categories` (gérant et plus, réponse 200 avec la catégorie existante si le `slug` est déjà pris, 201 sinon) ; filtre `category` des produits sur l'identifiant.

**Tests.** Création avec un nom déjà existant écrit autrement (« bières », « Bière ») → même catégorie ; vendeur et magasinier refusés à la création ; catégorie retirée absente des choix mais produits conservés ; migration : chaque produit garde sa catégorie ; inventaire partiel par identifiant de catégorie.

### Impact

- **Serveur** : entités `Product`, `SiteProduct` (nouvelle), `Category` (nouvelle, remplace l'enum `ProductCategory`), suppression de `ProductPrice` et `Stock` ; `ProductProvider` / `ProductProcessor`, `StockService`, `SaleService`, réception, inventaire, synchro (`SyncService` : les opérations hors ligne envoient `siteProduct`), rapports, `app:stock:rebuild`, données de démo, migration initiale réécrite (aucune donnée réelle).
- **PWA** : catalogue du site (liste, ajout, création, copie), fiche produit (prix, seuil, historique), vente / achat / inventaire sur `siteProduct`, données hors ligne (IndexedDB), `openapi.json` / `schema.d.ts`.
- **Documentation** : `REGLES-METIERS.md` § 3 et § 4, `schema-base-de-donnees.md`, `architecture-multi-sites.md`, README, tutoriel.
- **Tests** : unicité par site, création d'un produit introuvable (produit + catalogue), doublon refusé, prix et traces, produit hors catalogue refusé à la vente, isolation entre sites.

### À décider

- **Qui crée un produit introuvable** : gérant seulement, ou aussi propriétaire et directeur (proposition : les trois, dans le site actif).
- **Contrôle du Super-admin** sur les produits créés par les sites : visibles tout de suite par tous les sites (proposé), ou après vérification.

---

## 11. Vente et caisse : deux modes selon le rôle

**Demande** (4 décembre 2026). Garder des parcours courts : **Achat** = choisir les produits → montant total → règlement ; **Vente** = pareil. Le **caissier** (vendeur) travaille avec une caisse qu'il ouvre d'abord ; le **gérant** doit pouvoir vendre **directement**, sans ouvrir de caisse.

**Vocabulaire.**

- **Vente** (`dp_sale` + lignes) : un ticket, un client. C'est elle qui fait baisser le stock et bouger le compte du client.
- **Caisse** (`dp_cash_session`) : le tiroir d'un caissier, de l'ouverture (fond de caisse) à la clôture (comptage). Elle regroupe ses ventes et ses encaissements, et sert à vérifier que l'argent est là. Une caisse = beaucoup de ventes.
- **Paiement** (`dp_payment`) : rattaché à la vente et, s'il y en a une, à la caisse.

**Aujourd'hui.**

- Vendre exige `ROLE_SELLER`, hérité par le gérant, le directeur et le propriétaire : tous peuvent vendre ; le magasinier non.
- Si une vente arrive sans caisse ouverte, le serveur **ouvre une caisse en silence** au nom de la personne, avec un fond de 0 (`CashService::courante()`, `backend/src/Service/CashService.php`) : c'est vrai pour le caissier **et pour le gérant**, qui se retrouve avec une caisse ouverte qu'il n'a pas demandée et qu'il faut clôturer.

**Attendu.**

| | **Caissier (vendeur)** | **Gérant, directeur, propriétaire** |
|---|---|---|
| Avant de vendre | **Ouvre sa caisse** (fond de caisse) | Rien |
| Vente | Produits → total → règlement | Produits → total → règlement (**même écran**) |
| Rattachement | Vente et paiements liés à sa caisse | Vente **sans caisse** (`dp_sale.cash_session_id` et `dp_payment.cash_session_id` vides) |
| Fin de journée | Clôture : comptage, écart, validation du gérant | Rien à clôturer |

- **Caissier sans caisse ouverte** : la vente est refusée avec « Ouvrez votre caisse avant de vendre » (fin de l'ouverture automatique à 0). L'écran Vente propose directement d'ouvrir la caisse (saisie du fond).
- **Gérant et plus** : plus aucune caisse ouverte automatiquement. S'il a lui-même ouvert une caisse (il tient le comptoir ce jour-là), ses ventes s'y rattachent, comme pour un caissier.
- **Hors ligne** : la caisse ouverte sur l'appareil suffit pour le caissier ; une vente hors ligne d'un caissier arrivée au serveur sans caisse est acceptée, rattachée à une caisse ouverte pour lui, avec une alerte au gérant (contrôle différé, pas de rejet, comme les autres contrôles de la synchro).
- **Encaissement de créance** (remboursement d'un client) : même logique ; les espèces encaissées par un caissier exigent sa caisse ouverte, celles du gérant peuvent être sans caisse.
- **Achat** : inchangé, il ne dépend d'aucune caisse.

**Contrôle de l'argent encaissé sans caisse.** Il n'est vérifié par aucun comptage de tiroir ; pour qu'il reste visible :

- chaque paiement garde **qui a encaissé** (`created_by`) ;
- le rapport journalier et le tableau de bord affichent une ligne **« Encaissé hors caisse »** par personne et par mode de paiement ;
- stock et compte client restent tracés comme pour toute vente ; l'annulation suit les mêmes règles (gérant, motif).

**Libellés de l'interface (proposition).**

- « Caisse » au sens de l'écran où l'on vend devient simplement **« Ventes »** (liste des tickets + « Nouvelle vente », voir point 8), pour tout le monde.
- L'écran d'ouverture / clôture du caissier s'appelle **« Ma caisse »** ; le gérant garde **« Caisses »** pour suivre et valider celles de son site.
- Le rôle « Vendeur » peut s'afficher **« Caissier »** si c'est le mot employé dans les dépôts (code inchangé : `SELLER`).

**Fichiers concernés.** Serveur : `CashService` (`courante()` remplacé par une recherche sans ouverture automatique), `SaleService`, encaissement de créance, `SyncService`, rapports (`Encaissé hors caisse`), tests (`caissier sans caisse → 422`, `gérant → vente sans caisse`, `rapport hors caisse`). PWA : écran de vente (ouverture de caisse proposée au caissier), « Ma caisse », tableau de bord, rapport journalier. Documentation : `REGLES-METIERS.md` § 5 et § 6, tutoriel par profil.

**Décidé (4 décembre 2026).**

- **Fond de caisse** : le caissier le **saisit** à chaque ouverture (0 accepté).
- **Directeur et propriétaire** vendent aussi **sans caisse**, comme le gérant.
- **Pas de plafond** d'encaissement hors caisse : le suivi passe par la ligne « Encaissé hors caisse » des rapports.

---

## 12. Menu latéral simplifié

**Demande** (4 décembre 2026). Le menu actuel est trop compliqué : trop d'entrées, des titres de section, des mots techniques (« Approvisionnement », « Validations », « Opérations du site », « Journal d'audit »). Les caissiers doivent comprendre sans explication. Il faut des **mots simples**, comme **Achats** et **Ventes**.

**Règles du menu.**

- **Un mot** par entrée, le mot du métier.
- **Pas de titres de section** (« Opérations », « Gestion », « Pilotage », « Contrôle »…).
- **5 à 8 entrées au maximum** par profil.
- Compte et réglages : **menu profil** (point 5), pas dans le menu principal.

**Menu par profil.**

| Caissier | Magasinier | Gérant | Propriétaire et directeur |
|---|---|---|---|
| Ventes | Produits | Accueil | **Tous les sites** : Accueil, Rapports |
| Ma caisse | Achats | Ventes | **Dans un site** : le menu du gérant |
| Clients | Inventaire | Achats | |
| | Casse | Produits | |
| | | Inventaire | |
| | | Clients | |
| | | Fournisseurs | |
| | | Caisses | |
| | | Rapports | |

Équipe DépôtPro :

- **Super-admin** : Compagnies, Produits (catalogue générique, point 10), Appareils, Synchro ; dans le profil : Comptes, Pays, Interventions, Historique.
- **Support** : Recherche, Interventions.

**Ce qui change.**

| Aujourd'hui | Demain |
|---|---|
| Nouvelle vente | **Ventes** : liste des ventes + bouton « Nouvelle vente » en haut à droite (point 8) |
| Approvisionnement (gérant), Réception (magasinier) | **Achats** : liste + « Nouvel achat » (point 7) |
| Stocks & emballages | **Produits** : produits du site avec prix (gérant et plus), casiers pleins et vides, « Ajouter un produit » (point 10) ; le magasinier ne voit pas les prix |
| Validations | **Supprimé** : badge « N à valider » sur **Achats** et **Inventaire**, et filtre « À valider » dans ces listes |
| Alertes | **Cloche** dans l'en-tête, avec le nombre d'alertes non lues ; la liste s'ouvre depuis la cloche |
| Clients & crédits, Soldes clients | **Clients** |
| Caisse (gérant) | **Caisses** : caisses de ses caissiers, clôture et validation ; Ma caisse pour le caissier (point 11) |
| Tableau de bord | **Accueil** |
| Opérations du site (propriétaire, directeur) | **Supprimé** : on choisit un site dans l'en-tête et on a le menu du gérant |
| Utilisateurs, Appareils, Paramètres, Ma compagnie, Mon compte | **Menu profil** (point 5) |
| Interventions support (propriétaire) | **Aide du support**, menu profil |
| Journal d'audit | **Historique**, menu profil |
| Fournisseurs (dans les paramètres ou le référentiel) | **Fournisseurs**, sous-menu d'Achats (point 23) |

**Notes.**

- Les **droits ne changent pas** : chaque entrée n'apparaît que pour les profils qui y ont accès, et le serveur reste seul juge.
- **Abonnement** : une entrée dont le module n'est pas dans le pack de la compagnie est **masquée** (pas d'entrée grisée ni de cadenas : un caissier n'a pas à voir ce qui n'est pas souscrit). Le propriétaire voit la liste des modules de son pack dans « Ma compagnie ».
- Pages Ventes / Achats / Produits : même disposition partout (liste, recherche, bouton d'ajout en haut à droite), pour qu'un caissier qui sait faire une vente sache faire le reste.
- **Vocabulaire (décidé le 4 décembre 2026)** : on dit **« produit »** partout (fiche produit, « Ajouter un produit », « Produits » chez le Super-admin), jamais « article », qui est un mot de logiciel de gestion et non du comptoir. L'entrée du menu s'appelle aussi **« Produits »** : elle affiche la liste des produits du site avec leurs quantités en stock (et leurs prix pour le gérant et plus).
- À vérifier lors des visites (questionnaire, § 15 « Les mots du métier ») : si les gérants disent spontanément « boissons », afficher ce mot à la place de « produits » dans l'interface (le code garde `product`).

**Fichiers concernés.** PWA : `src/navigation.ts` (nouvelles listes, plus de `section`), `src/layout/AppLayout.tsx` (cloche d'alertes, menu profil), `src/App.tsx` (routes renommées : `achats`, `ventes`, `produits`, `fournisseurs` ; anciennes routes redirigées), pages Achats / Inventaire (badge et filtre « À valider »), tutoriel par profil et `guide-demarrage-fonctionnalites.md`.

---

## 13. Personnes sur plusieurs sites

**Demande** (4 décembre 2026). Une personne peut travailler sur un ou plusieurs sites, et être réaffectée d'un site à l'autre (par exemple un caissier envoyé sur un autre site). À la création, on doit choisir **sur quels sites** elle travaille, et faire attention au **téléphone ou à l'email déjà connu** pour ne pas créer de doublon.

**Aujourd'hui.**

- Une personne = **un seul compte** (`dp_user`, téléphone ou email uniques), avec **une ligne de rattachement par site** (`dp_membership`). Le modèle sait donc déjà gérer plusieurs sites.
- **Propriétaire** et **directeur** : rattachement sans site (`site_id` vide) = **tous les sites**, présents et à venir.
- À la connexion, plusieurs sites → écran **« Choisir un site »** ; changement de site sans se reconnecter.
- Manque :
  - la création ne propose qu'**un seul site**, le site actif ;
  - un numéro ou un email déjà utilisé donne seulement l'erreur « Ce numéro de téléphone est déjà utilisé » (`User.php`, `UniqueEntity`).

**Attendu.**

1. **Création : choix des sites.** Le formulaire demande nom, téléphone ou email, rôle, puis les sites :

   ```
   Sites :  ☐ Tous les sites (présents et à venir)
            ☐ Cotonou-Akpakpa
            ☐ Cotonou-Fidjrossè
            ☐ Porto-Novo
   ```

   - Au moins un site coché (ou « Tous les sites »).
   - **Même rôle sur tous les sites cochés.**
   - Le propriétaire et le directeur voient tous les sites de la compagnie ; un gérant ne voit et ne coche que **ses** sites, et ne peut pas cocher « Tous les sites ».
   - Propriétaire et directeur restent automatiquement sur tous les sites (pas de cases).

2. **Téléphone ou email déjà connu**, vérifié dès la saisie :
   - **Même compagnie** : « Koffi A. existe déjà (caissier à Cotonou-Akpakpa). L'ajouter aussi à ce site ? » → on **ajoute les sites** à son compte existant : pas de nouveau compte, pas de nouveau code.
   - **Autre compagnie** : « Ce numéro est déjà utilisé. Contactez le support. » Aucun détail sur la personne (elle appartient à un autre client).
   - Même règle pour l'email.

3. **Réaffecter une personne** : sur sa fiche, on coche ou décoche les sites.
   - Un site décoché = rattachement **désactivé**, jamais supprimé : ses ventes, caisses et comptages restent à son nom.
   - Refus tant qu'un **caissier a une caisse ouverte** sur le site retiré (« Clôturez d'abord sa caisse »).
   - Au moins un site doit rester coché ; sinon on désactive la personne.

4. **Nouveau site : la case « Tous les sites » décide.**
   - **« Tous les sites » coché** : la personne a automatiquement le nouveau site, comme le propriétaire.
   - **Seulement certains sites cochés** : elle n'a **pas** le nouveau site. On n'ajoute jamais quelqu'un sur un site sans l'avoir décidé.
   - Pour ne pas l'oublier, la création d'un site se termine par une étape **« Qui travaille sur ce site ? »** : liste des gérants et du personnel de la compagnie, cases **décochées** par défaut, ajout en un clic.
   - « Tous les sites » existe pour tous les rôles de site (gérant, caissier, magasinier) : un seul formulaire. En pratique, surtout pour les gérants.

5. **Connexion** (inchangé) : un seul site → il entre directement ; plusieurs sites → « Choisir un site », puis changement de site depuis l'en-tête.

**Côté technique.**

- `dp_membership` : un rattachement avec `site_id` vide, aujourd'hui réservé à OWNER et DIRECTOR, devient possible pour MANAGER, SELLER et STOREKEEPER (= « Tous les sites »). À vérifier : `SiteContext`, `SiteFilter`, choix du contexte à la connexion, droits du gérant (un gérant « tous les sites » ne gère que les rôles de site, jamais propriétaire ni directeur).
- Création : `POST /api/users` accepte une liste de sites (ou « tous ») ; nouvelle route de vérification du téléphone / email dans la compagnie (`GET /api/users/lookup?phone=…`), limitée en nombre d'appels.
- Création d'un site (`POST /api/admin/sites`, ou par le propriétaire plus tard) : étape d'affectation du personnel existant.
- PWA : formulaire Utilisateurs (cases des sites, message « existe déjà »), fiche personne (sites cochés), assistant de création de site.
- Documentation : `REGLES-METIERS.md` § 1, `architecture-multi-sites.md` (§ Membership), tutoriel par profil. Tests : création sur plusieurs sites, numéro existant même compagnie (ajout) et autre compagnie (refus sans détail), gérant qui ne coche que ses sites, « Tous les sites » et nouveau site, retrait refusé avec caisse ouverte.

---

## 14. Abonnement : « Achats » dans le pack Essentiel

**Constat** (relecture du 4 décembre 2026). Le pack **Essentiel** contient la vente, le stock, les clients et la caisse, mais **pas les achats** (`receipts` n'arrive qu'avec **Contrôle**, `backend/src/Enum/Plan.php`). Un client Essentiel vend donc, mais son stock ne peut jamais remonter. L'application étant construite autour de **Achat / Vente**, c'est incohérent.

**Proposition.**

- **Essentiel** : ventes, **achats**, stock, clients, caisse.
- **Contrôle** : + inventaire, rapports, alertes, écarts de réception.
- **Premium** : + WhatsApp, mobile money.
- Ce qui distingue encore Contrôle : le **comptage à l'aveugle** et la validation des écarts. En Essentiel, l'achat est saisi et validé en une fois (pas de comptage séparé du magasinier).
- Entrées de menu d'un module non souscrit : masquées (point 12).

**Fichiers concernés.** `Plan::modules()`, contrôle des modules (403), `REGLES-METIERS.md` § 13, `propositions-innovation-depot-boissons.md` § 5 (description des packs), page abonnement du Super-admin, tests d'abonnement.

**À décider.** Achat en Essentiel avec ou sans comptage à l'aveugle (proposé : sans, saisie et validation en une fois).

---

## 15. Prix : appliquer un changement à plusieurs sites

**Constat.** Avec un prix **par site** (point 10), un propriétaire qui a 5 dépôts doit changer le prix de la Castel 5 fois.

**Proposition.** Dans la fiche du produit, au changement de prix (propriétaire et directeur ; le gérant ne voit que ses sites) :

```
Nouveau prix de vente : 7 800 FCFA
Appliquer aussi à :  ☐ Tous mes sites   ☐ Cotonou-Fidjrossè   ☐ Porto-Novo
```

- Seuls les sites qui ont ce produit dans leur catalogue sont proposés.
- Chaque site reçoit son propre changement, avec sa trace (`traces`) : l'historique reste par site.
- Pas de « prix de la compagnie » : on ne revient pas à deux niveaux de prix, c'est seulement un raccourci de saisie.

**À décider.** Le gérant d'un seul site voit-il ces cases (non : proposé) ?

---

## 16. Caissier sur plusieurs sites : une seule caisse ouverte à la fois

**Constat.** Une caisse est rattachée à un site. Avec le point 13, un caissier peut travailler sur plusieurs sites : il pourrait aujourd'hui garder une caisse ouverte sur chacun, et l'argent de la journée serait éparpillé.

**Proposition.**

- **Une seule caisse ouverte à la fois par caissier**, tous sites confondus.
- S'il change de site avec une caisse ouverte : « Vous avez une caisse ouverte à Cotonou-Akpakpa. Clôturez-la avant de changer de site. »
- Le gérant peut clôturer à sa place (cas d'oubli), comme aujourd'hui.

**Fichiers concernés.** `CashSessionRepository::findOuvertePour()` (recherche sur tous les sites, hors filtre de site), changement de contexte (`POST /api/auth/refresh` avec `site`), ouverture de caisse, `REGLES-METIERS.md` § 6.

---

## 17. Fournisseurs et clients partagés : qui crée, qui modifie

**Constat.** Fournisseurs et clients sont **communs à tous les sites** de la compagnie. Le point 12 donne au gérant l'entrée « Fournisseurs » et au caissier l'entrée « Clients » :

- un gérant qui modifie la fiche SOBEBRA la modifie pour tous les sites ;
- aujourd'hui seul le gérant crée un client : un nouveau client qui arrive au comptoir oblige le caissier à appeler le gérant.

**Proposition.**

| | Créer | Modifier une fiche | Crédit, plafond |
|---|---|---|---|
| Caissier | Client (nom, téléphone, type) | Non | Non |
| Gérant | Client, fournisseur | Fiches utilisées **seulement par ses sites** | Oui (clients) |
| Propriétaire, directeur | Client, fournisseur | Toutes | Oui |

- « Utilisée par ses sites » : client ou fournisseur créé sur l'un de ses sites et sans opération sur un autre site.
- Un client créé par le caissier est « à crédit fermé » (plafond 0) tant que le gérant ne l'a pas réglé.
- Avant création, même vérification du téléphone que pour les personnes (point 13) : « Ce client existe déjà ».

**À décider.** Le caissier peut-il créer un client hors ligne (proposé : oui, comme une vente ; doublon signalé au gérant à la synchro) ?

---

## 18. Création d'un produit : en ligne seulement

**Constat.** Le comptoir travaille souvent hors ligne. Créer un produit introuvable (point 10) exige de vérifier qu'il n'existe pas déjà dans le catalogue générique : impossible sans réseau.

**Proposition.**

- Création d'un produit (et ajout au catalogue du site) : **en ligne seulement**. Hors ligne, le bouton « Ajouter un produit » affiche « Connectez-vous pour ajouter un produit ».
- Vente, achat et inventaire restent possibles hors ligne sur les produits **déjà** dans le catalogue du site.
- Achat d'un produit pas encore au catalogue, hors ligne : on l'ajoute en ligne avant d'enregistrer l'achat (le brouillon de l'achat est conservé).

**Fichiers concernés.** PWA (bouton et message selon l'état du réseau), `REGLES-METIERS.md` § 7 (ce qui reste réservé au mode en ligne), `schema-base-de-donnees.md` § 5.

---

## 19. Inventaire : validation dans un petit dépôt

**Constat.** Règle actuelle : l'inventaire est validé par une **autre personne** que celle qui a compté. Dans un dépôt où le propriétaire est seul (ou seul avec un caissier), il ne peut jamais valider son propre comptage.

**Proposition.**

- Le **propriétaire** peut valider un inventaire qu'il a compté lui-même.
- Cette validation est marquée **« compté et validé par la même personne »** dans le détail de l'inventaire et dans l'historique.
- La règle reste stricte pour le gérant et le magasinier (contrôle croisé).

**À décider.** Étendre au directeur (proposé : non, il n'est pas seul par définition).

---

## 20. Consigne par produit (question terrain)

**Constat.** La consigne est **une seule valeur par site** (`dp_site.crate_deposit`, 3 600 FCFA par défaut). Si les casiers de 12 et de 24, ou les emballages de marques différentes (SOBEBRA, Coca-Cola, eau), n'ont pas la même consigne, le calcul de la consigne due à la vente et à l'achat sera faux.

**À vérifier lors des visites.** Questions 75 bis et 75 ter ajoutées au `questionnaire-visite-depot-boissons.md` (§ 8, emballages vides) :

- La consigne d'un casier est-elle la même pour tous les produits ? Sinon, quelles valeurs ?
- La consigne payée au fournisseur est-elle la même que celle demandée au client ?

**Si la consigne varie** : la porter par produit dans le catalogue du site (`dp_site_product.crate_deposit`, avec la valeur du site par défaut), et figer la consigne sur chaque ligne de vente et d'achat, comme le prix.

---

## 21. Inventaire : stock attendu à l'heure du comptage, complet ou partiel, recomptage, zones

**Comparaison avec doqita.** Doqita (`StockInventory`, `StockInventoryArticle`) compte par zone et par personne (quantités cumulées dans un JSON), mais sa validation ne change que le statut : le stock n'est pas corrigé, aucun motif ni valeur d'écart. Le « théorique » vient du stock initial du produit et non du stock du moment, les noms `realQuantity` / `theoreticalQuantity` sont inversés, et chaque saisie s'ajoute à la précédente (une saisie en double compte deux fois). **On garde le mécanisme de DépôtPro** (comptage à l'aveugle, pleins et vides, validation par une autre personne, motif obligatoire, mouvement « inventaire », alerte, valeur de l'écart), avec les corrections ci-dessous. De doqita, on reprend seulement l'idée des **zones**, en plus simple.

**Défaut actuel.** `StockCountService::validate` relève le stock attendu **à la validation** (`snapshot`). Si on vend entre le comptage et la validation, l'écart est faux : 50 casiers comptés à 8 h, 10 vendus dans la journée, validation à 18 h → le système voit +10 d'écart et remet 10 casiers déjà vendus dans le stock.

**Attendu.**

1. **Stock attendu à l'heure du comptage, ligne par ligne.** Chaque ligne garde son heure de comptage (`counted_at`, prise par le téléphone, hors ligne compris). À la validation, le serveur calcule l'attendu à cette heure : stock actuel − mouvements du produit enregistrés depuis. L'écart (compté − attendu) corrige le stock **actuel**. On peut compter pendant que le dépôt vend.
2. **Inventaire complet ou partiel.**
   - **Complet** : tous les produits actifs du catalogue du site. Avant l'envoi, l'écran liste les produits **non comptés** ; le compteur les compte ou confirme « 0 ». Aucun oubli ne passe en silence.
   - **Partiel** : une ou plusieurs catégories, ou une sélection de produits (contrôle rapide du soir sur les bières, par exemple). Les produits hors du périmètre ne sont pas touchés.
3. **« À recompter » au lieu d'un motif forcé.** À la validation, le validateur peut renvoyer des lignes en recomptage. Le recomptage est à l'aveugle (si possible par une autre personne) ; l'écart et le motif sont demandés sur le nouveau chiffre. L'inventaire reste « À valider » tant qu'une ligne est à recompter.
4. **Zones (facultatif).** Le dépôt peut déclarer des zones (magasin, cour, chambre froide). Si un produit est rangé à plusieurs endroits, chaque zone a sa ligne ; les quantités s'additionnent pour l'écart. Un dépôt sans zone n'en voit rien.
5. **Plusieurs compteurs sur un même inventaire** (un par zone) : plus tard, seulement si les visites montrent des dépôts assez grands.
6. **Bouteilles à l'unité** (casier entamé) : à vérifier sur le terrain avant de l'ajouter.

**Qui fait quoi.** Magasinier et gérant comptent ; le gérant (ou plus) valide le comptage d'un autre (point 19 pour le propriétaire seul). Le magasinier ne voit ni le stock attendu, ni l'écart, ni les montants.

**Tables.** Toujours deux tables, plus les mouvements :

- `dp_stock_count` : + `scope` (`full` / `partial`), + `categories` (JSON, partiel par catégorie), + `zone_id` facultatif ;
- `dp_stock_count_line` : + `counted_at`, + `zone` facultative, + `recount` (booléen) et `first_count` (premier chiffre, gardé pour l'historique) ; `product_id` devient `site_product_id` (point 10) ;
- `dp_stock_zone` (facultatif) : `site_id`, `label`, `sort_order`.

**Correction serveur (détail).**

*Aujourd'hui.* `StockCountService::validate` verrouille le stock du produit (`StockService::verrouiller`), puis appelle `StockCountLine::snapshot($stock->getFullCrates(), $stock->getEmptyCrates(), …)` : l'attendu est le stock **au moment de la validation**. L'écart est ensuite appliqué par `StockService::mouvement(… STOCK_COUNT, discrepancyFull, discrepancyEmpty …)`.

*Correction.* Pour chaque ligne, à la validation :

1. Verrouiller le stock du produit (inchangé).
2. Calculer les mouvements du produit **après** l'heure du comptage de la ligne :
   `après = Σ delta_full, Σ delta_empty de dp_stock_movement WHERE site_id = :site AND product_id = :product AND occurred_at > :counted_at`.
   On prend `occurred_at` (heure de l'opération) et non `created_at` (heure de réception par le serveur) : une vente faite hors ligne à 10 h et synchronisée à 14 h compte bien comme faite à 10 h.
3. Attendu à l'heure du comptage = stock actuel − après (pleins et vides séparément). `snapshot()` reçoit cet attendu.
4. Écart = compté − attendu (inchangé), valeur = écart pleins × prix d'achat + écart vides × consigne (inchangé).
5. Le mouvement « inventaire » porte l'écart et s'applique au stock **actuel** (inchangé) : stock après validation = stock actuel + écart = compté + mouvements depuis le comptage.

*Exemple.* Castel : 50 comptés à 8 h ; 10 vendus entre 8 h et 18 h ; stock actuel à 18 h = 40. Après = −10 ; attendu à 8 h = 40 − (−10) = 50 ; écart = 0, aucun mouvement. Avec 48 comptés : écart −2, stock final 38.

*Cas particuliers.*

- **Heure du téléphone fausse** : `counted_at` vient de l'appareil. Le serveur la borne : pas avant l'ouverture de l'inventaire sur l'appareil (`occurredAt` de l'inventaire) − 12 h, pas après l'heure de réception. Hors de ces bornes, il prend l'heure de réception et le signale dans le détail (« heure de l'appareil corrigée »).
- **Opération faite avant le comptage mais reçue après la validation** (vente hors ligne de 7 h synchronisée à 19 h ; inventaire compté à 8 h, validé à 18 h). À 8 h, les casiers étaient déjà partis : le comptage ne les inclut pas. Mais à 18 h le serveur ne connaît pas encore la vente : l'attendu est trop haut de 10, la validation enregistre un faux écart de −10, puis la vente arrive et baisse encore le stock de 10. **Correction** : quand un mouvement arrive avec `occurred_at` ≤ `counted_at` d'une ligne d'inventaire **déjà validée** du même produit (et après l'inventaire précédent), le serveur enregistre un mouvement « correction d'inventaire » de sens contraire (+10), recalcule l'écart et la valeur de la ligne, garde l'ancien écart dans l'historique et crée une alerte « inventaire corrigé par une opération synchronisée ». Le stock final est juste.
- **Même minute** : un mouvement à `occurred_at = counted_at` est considéré comme **avant** le comptage (déjà dans ce qui a été compté). D'où le `>` strict.
- **Achat validé après le comptage** : le mouvement de réception a pour `occurred_at` l'heure de **validation** de l'achat ; si elle est après le comptage, les casiers reçus ne faisaient pas partie du comptage et ne créent pas d'écart.
- **Recomptage** : la ligne prend la nouvelle heure de comptage ; le premier chiffre est gardé (`first_count`, `first_counted_at`) pour l'historique.
- **Plusieurs zones** : les lignes d'un même produit (une par zone) sont additionnées ; l'heure retenue pour l'attendu est celle de la **dernière** ligne du produit. Les mouvements entre deux zones comptées à des heures différentes restent une limite connue (à documenter, sans effet pour un dépôt sans zones).

*Code.*

- `StockMovementRepository::sumSince(Site $site, Product $product, \DateTimeImmutable $since): array{0:int,1:int}` (une requête `SUM` indexée sur `site_id, product_id, occurred_at`).
- `StockCountService::validate` : `[$afterFull, $afterEmpty] = $this->movements->sumSince($site, $product, $line->getCountedAt());` puis `$line->snapshot($stock->getFullCrates() - $afterFull, $stock->getEmptyCrates() - $afterEmpty, $purchasePrice, $deposit);`.
- `StockCountLine` : `counted_at` (non nul ; pour les inventaires déjà enregistrés, la migration copie `occurred_at` de l'inventaire), `first_count_full`, `first_count_empty`, `first_counted_at`, `recount`.
- `StockCountInput` : `countedAt` par ligne (facultatif : à défaut, `occurredAt` de l'inventaire).
- `SyncService` (ou le service qui enregistre l'opération) : après un mouvement daté avant le comptage d'une ligne validée, appeler `StockCountService::corrigerApresSynchro()`.
- Index : `dp_stock_movement (site_id, product_id, occurred_at)` s'il n'existe pas.

*Tests (`tests/Functional`).*

1. Comptage à 8 h, vente de 10 casiers à 10 h, validation à 18 h → écart 0, aucun mouvement « inventaire ».
2. Même cas avec 48 comptés → écart −2, stock final = stock actuel − 2.
3. Achat validé après le comptage → pas d'écart.
4. Vente hors ligne faite avant le comptage, synchronisée après la validation → mouvement « correction d'inventaire », écart de la ligne recalculé, stock final juste, alerte créée.
5. Mouvement à la même minute que le comptage → compté comme avant.
6. Heure d'appareil hors bornes → heure de réception retenue et signalée.
7. Recomptage → nouvelle heure, premier chiffre gardé.
8. Non-régression : validation par la même personne refusée, motif obligatoire, alerte et valeur de l'écart.

**Maquettes.** `docs/template/inventaire.html` (liste, détail, validation, recomptage) et `docs/template/nouvel-inventaire.html` (complet ou partiel, zone, comptage à l'aveugle, contrôle des non comptés).

**Fichiers concernés.** Serveur : `StockCount`, `StockCountLine`, `StockCountInput` (heure par ligne, périmètre, zone), `StockCountService::compter` / `validate` (attendu recalculé à l'heure de chaque ligne à partir de `dp_stock_movement`, recomptage), `StockCountValidationProcessor` (lignes à recompter), migration, tests. PWA : pages Inventaire et Nouvel inventaire, file hors ligne (heure par ligne).

---

## 23. Menu latéral à sous-menus ; pages Fournisseurs et Catégories

**Demande** (7 décembre 2026). Regrouper dans le menu latéral les listes qui vont ensemble, sur le modèle d'un menu à flèche (ligne parent avec › / ⌄, sous-entrées décalées, page active surlignée), pour réduire le nombre d'entrées (point 12) sans cacher de page.

**Décisions.**

| Bloc | Sous-menu |
|---|---|
| **Ventes** | Ventes · Clients |
| **Achats** | Achats · Fournisseurs |
| **Produits** | Produits · Catégories |

- **Libellés d'un seul mot et sans icône** dans le sous-menu (« Liste des ventes » prenait trop de place dans un menu de 220 px).
- Un clic sur la ligne du bloc l'**ouvre ou le ferme** ; le bloc qui contient la page courante s'ouvre tout seul ; l'état ouvert / fermé est retenu sur l'appareil. La page active a une **barre verte à gauche**.
- **Menu réduit** (icônes seules) : un clic sur le bloc ouvre sa première page, le sous-menu n'est pas affiché. Sur téléphone, le menu s'ouvre en entier et les blocs se plient normalement.
- Le **compteur « à valider »** reste sur la ligne parent (Achats).
- **Par profil** : le gérant (et le propriétaire / directeur dans un site) a les trois blocs ; le caissier a Ventes (Ventes, Clients) et Ma caisse ; le magasinier garde Produits, Achats, Inventaire, Casse sans sous-menu (il ne gère ni fournisseurs ni catégories). Clients et Fournisseurs ne sont plus au premier niveau : le gérant passe de 9 à 7 entrées.

**Nouvelles pages (gérant).**

- **Fournisseurs** : cartes Tous / Dû, recherche, tableau (téléphone, livraison, dû, état), fiche modifiable (nom, téléphone, jours de livraison), **règlement d'une dette** (mode, référence hors espèces, jamais plus que la dette), création avec contrôle du doublon de téléphone. Création aussi depuis « Nouvel achat » (même panneau). Serveur : `POST /api/suppliers` et `PATCH` réservés au gérant.
- **Catégories** : tableau (produits, casiers en stock, produits sous le seuil, état), panneau avec les produits de la catégorie, création avec contrôle du doublon (sans accents ni casse). **Renommer ou masquer une catégorie reste réservé à l'équipe DépôtPro** (le serveur refuse le `PATCH` aux autres rôles) : le panneau du gérant est en lecture seule ; la maquette montre le renommage tel qu'il serait si on ouvrait ce droit au gérant (à décider).

**Fichiers concernés.** Maquettes : `docs/template/assets/js/depotpro.js` (`MENU`, 5e valeur = sous-menu), `assets/css/depotpro.css` (`.nl-grp`, `.nl-sub`, `.nl-c`), `fournisseurs.html`, `categories.html`, `assets/js/pages.js`. PWA : `src/navigation.ts` (`enfants`), `src/layout/AppLayout.tsx`, `src/theme/style.css`, `src/pages/fournisseurs/Fournisseurs.tsx`, `src/pages/categories/Categories.tsx`, `src/components/NouveauFournisseurDrawer.tsx`, `src/App.tsx` (routes `fournisseurs` et `categories`). **Fait le 7 décembre 2026** (maquettes puis PWA).

---

## 24. Création d'un produit : la catégorie se cherche dans une liste

**Demande** (7 décembre 2026). Dans le panneau « Nouveau produit » (point 10), le choix de la catégorie par une liste déroulante simple devient une **recherche avec liste** (même principe que le fournisseur d'un achat ou le client d'une vente), et une catégorie qui n'existe pas se crée sans perdre ce qui est saisi.

**Comportement.**

- Champ **Catégorie \*** : on clique ou on tape ; la liste montre les catégories (avec le nombre de produits), la partie trouvée est en gras ; flèches et Entrée au clavier ; une fois choisie, la catégorie s'affiche avec un bouton « Changer ».
- Rien de trouvé, ou bouton **+** : « **Ajouter une catégorie « … »** » ouvre le panneau **Nouvelle catégorie** (nom pré-rempli) **par-dessus** le produit.
- **Annuler** (bouton, croix, clic à côté ou Échap) : on **revient au panneau du produit** avec nom, format, prix et consigne tels qu'ils étaient, comme un navigateur qui revient à la page précédente. **Créer** : retour au produit avec la nouvelle catégorie déjà choisie.
- La catégorie est obligatoire (message « Choisissez la catégorie, ou ajoutez-la. »). Le filtre « Toutes les catégories » de la liste Produits reste une liste simple.
- Droits : seul le gérant crée un produit et une catégorie (point 18 : en ligne seulement).

**Fichiers concernés.** Maquette : `docs/template/assets/js/saisie.js` (`newProduct`, `newCategory`, option `all` du champ de recherche), `assets/js/depotpro.js` (`openDrawer` accepte une fonction de retour appelée à la fermeture sans validation). PWA : `src/components/NewProductDrawer.tsx` (champ `Combo` avec liste complète au clic, sous-panneau « Nouvelle catégorie » dont l'annulation ramène au produit) et `src/components/Combo.tsx` (option `tout`). **Fait le 7 décembre 2026.** La nouvelle catégorie est créée avec le produit (`newCategory`), comme avant.

---

## 25. Paiement d'une vente : pavé numérique

**Constat** (7 décembre 2026). Sur tablette ou téléphone, taper un montant dans un champ ouvre le clavier de l'appareil, qui cache la moitié de l'écran et oblige à viser de petites zones. Les logiciels de caisse (références : caisses sur tablette dans `D:\APPLICATIONS\WARICA\CAISSE`) donnent un **pavé de grosses touches** à côté du montant et du mode de paiement.

**Proposition.** Deux présentations de la même étape « Paiement » (mêmes montants, mêmes règles : monnaie seulement sur les espèces, référence MTN / Moov, plafond de crédit) :

- **Pavé numérique** (par défaut sur écran tactile) : à gauche les **modes** (Espèces, MTN MoMo, Moov Money, À crédit) comme des touches avec leur montant ; le mode touché est « actif ». À droite le bandeau **À payer / montant du mode actif**, les **montants rapides** en espèces (exact, billets suivants), le pavé **7 8 9 / 4 5 6 / 1 2 3 / C 0 00**, **⌫** et une grande touche **Le reste** (met dans le mode actif ce qui manque). Touches de 64 px minimum, aucun clavier système. « Monnaie à rendre » ou « Reste à payer » sous le pavé ; la référence d'une transaction MTN / Moov et le détail du crédit s'affichent sous le pavé.
- **Clavier** (par défaut sur ordinateur) : une ligne par mode, comme avant.
- Un interrupteur « Pavé numérique | Clavier » en haut de l'étape ; le choix est retenu sur l'appareil. Sur téléphone, les modes passent en grille de deux colonnes au-dessus du pavé.

**Fichiers concernés.** Maquette : `docs/template/assets/js/ventes.js` (`step2`, `stepPad`, `step2Clavier`), `assets/css/depotpro.css` (`.pp-*`). PWA (à faire) : `src/components/PaymentRows.tsx` (variante pavé, vente seulement dans un premier temps ; l'achat suit si le gérant le demande).

---

## 26. Vente : paniers en attente (mettre de côté, servir un autre client, reprendre)

**Constat** (7 décembre 2026). Un client oublie quelque chose (un casier à rapporter, de la monnaie, un produit), ou un autre arrive pendant qu'il cherche. Aujourd'hui il n'y a **qu'un brouillon par caissier** : pour servir quelqu'un d'autre, il faut vider la vente. Les caisses des supermarchés ont un mécanisme connu : **mise en attente du ticket** (hold / recall).

**Décisions** (appareil seul, avec suivi pour le gérant).

- **Mettre en attente** : bouton dans la barre du bas de « Nouvelle vente » (étape Produits, panier non vide). Le panier est rangé avec son client, ses vides rendus et son mode de consigne ; l'écran repart sur une vente vide. Nom automatique : le client choisi, sinon « Client 1 », « Client 2 »…
- **Pastille « En attente (n) »** dans l'en-tête (visible à l'étape Produits quand il y a au moins un panier) : panneau avec la liste (nom, casiers, total, heure de mise de côté), **Reprendre** et **corbeille** (confirmation en deux clics).
- **Reprendre** recharge le panier. Si une vente est déjà en cours, elle part **en attente à son tour** : rien n'est perdu. À la reprise, le stock est revérifié (message « Stock insuffisant maintenant : … »).
- **Limites** : 5 paniers au plus par appareil ; seulement **avant le paiement** (une fois les montants saisis, on valide ou on revient à l'étape Produits). Un panier en attente **ne réserve pas le stock** (la vente suivante peut le prendre).
- **Stockage** : sur l'appareil (comme le brouillon, point 8 et 22.6), donc **hors ligne**. Pas de partage entre caisses dans cette version.
- **Clôture de caisse** : la page Ma caisse prévient (« N paniers en attente… ») ; à la clôture, les paniers restants sont **supprimés et signalés au gérant**.
- **Suivi du gérant** (page Caisses) : journal des mises en attente, reprises et suppressions sans vente (heure, caissier, panier, casiers, montant), avec le total des paniers supprimés. Un panier créé puis supprimé peut cacher une vente encaissée à côté : à surveiller chez un même caissier.
- **Achats** : le magasinier qui compte deux livraisons en parallèle pourrait avoir le même mécanisme (à voir après la vente).

**Fichiers concernés.** Maquette : `docs/template/assets/js/ventes.js` (`park`, `recall`, `drop`, `openWait`), `assets/js/saisie.js` (`attente`, `journal`, `logAttente`), `assets/js/pages.js` (bandeau et clôture de Ma caisse, journal de Caisses), `assets/css/depotpro.css` (`.wait-*`). PWA (**faite le 7 décembre 2026**) : `src/offline/paniers.ts` (paniers par compte et journal), `src/components/PaniersAttenteDrawer.tsx`, `src/pages/vente/NouvelleVente.tsx` (bouton, pastille, reprise), `src/layout/EditorLayout.tsx` (emplacements `enteteDroite` et `avantVider`), `src/pages/vente/MaCaisse.tsx` (bandeau, suppression à la clôture), `src/pages/gerant/Caisses.tsx` (journal) ; **limite actuelle** : le journal est gardé sur l'appareil, donc le gérant ne voit que les événements faits sur son propre appareil. Pour qu'il voie ceux des caisses des caissiers, il faut les envoyer au serveur (proposition : table `dp_basket_event` rattachée au site, ouverte en écriture au caissier et au gérant, en lecture au gérant, envoyée par la file hors ligne `basket_event.create`) : **à décider**.

---

## 22. Implémentation des nouvelles interfaces (maquettes `docs/template/`)

**But.** Faire passer dans la PWA (`frontend/`) et l'API (`backend/`) les écrans validés dans `docs/template/`, avec les décisions des points 4 à 21. Ce point est le **cahier de réalisation** : un développeur (ou un autre modèle) doit pouvoir le suivre lot par lot sans autre information. Chaque lot sera ensuite **contrôlé** avec la liste de la fin (§ 22.9).

### 22.1 À lire avant de commencer

**Ordre de priorité des sources**, en cas de contradiction :

1. les **décisions** écrites dans ce fichier (points 4 à 21, paragraphes « Décidé » et « Attendu ») ;
2. le **comportement** des maquettes `docs/template/` (ce qui se passe quand on clique, ce qui est visible selon le profil) ;
3. le **code existant** de `frontend/` et `backend/`.

Si un point n'est tranché par aucune des trois : prendre le choix « par défaut » indiqué au § 22.8, le noter dans le compte rendu du lot, ne rien inventer d'autre.

**Ouvrir les maquettes.** Double-clic sur `docs/template/index.html` (aucune installation). Le profil se change avec `?profil=caissier`, `?profil=magasinier` ou `?profil=gerant` à la fin de l'adresse. Tout tester avec les trois profils, et en largeur téléphone (390 px) dans les outils du navigateur. L'organisation des fichiers est décrite dans `docs/template/LISEZMOI.md`.

**Ce qu'il faut reprendre des maquettes :** la disposition, les libellés exacts, l'ordre des champs, les règles de visibilité par profil, les messages d'erreur et d'aide, les états vides, le comportement sur téléphone, les classes et variables CSS (`docs/template/assets/css/depotpro.css`, mêmes couleurs que `frontend/src/theme/style.css`).

**Ce qu'il ne faut PAS reprendre :**

- le JavaScript des maquettes tel quel : tout est réécrit en React + TypeScript, avec les composants du § 22.3 ;
- les **données** de `docs/template/assets/js/depotpro.js` (produits, clients, ventes…) : elles viennent de l'API ;
- le changement de profil par `?profil=` et `localStorage` (`dp-tpl-role`, `dp-tpl-cash`…) : le profil vient de la session (`src/auth/`), l'état de la caisse de `GET /api/cash_sessions/current` ;
- les messages « … : bientôt disponible » (`data-soon`) : soit la fonction existe et on la branche, soit l'entrée est masquée ;
- la logique de `connexion.html` : la PWA garde sa connexion actuelle (identifiant + **code à 4 chiffres**, appareil, `src/pages/auth/Connexion.tsx`, `CodeOublie.tsx`) ; seule la mise en page est reprise (carte centrée, logo, œil du point 4, message d'erreur dans la carte) ;
- les numéros fictifs (`C1-000232`, `A-000062`, `I-000014`) : ils viennent de `NumberingService`.

**Règles du projet (rappel).**

- URL et libellés en **français**, code (classes, variables, tables, colonnes, routes d'API, valeurs d'enum) en **anglais** (`backend/CLAUDE.md`).
- « **Produit** », jamais « article » ; un mot par entrée de menu (point 12).
- Pas de marque, logo ni texte repris d'un autre logiciel.
- Serveur : les règles métier vont dans `src/Service/*Service.php` ; une seule porte d'écriture par journal (`StockService`, `CustomerLedgerService`) ; processeurs et synchro délèguent aux services. Toute nouvelle règle dans `REGLES-METIERS.md`, toute ressource dans `backend/README.md`, puis réexporter `frontend/openapi.json` et régénérer `src/api/schema.d.ts` (`npm run api:types`).
- Migrations : suivre `backend/CLAUDE.md` et `backend/docs/MIGRATIONS.md` (une seule migration initiale tant que le projet n'est pas en production : la régénérer, données de départ comprises, puis `doctrine:schema:validate`).
- Hors ligne : la vente, l'achat et l'inventaire doivent continuer à marcher sans réseau sur les produits déjà connus (brouillon sur l'appareil, file d'envoi `src/offline/queue.ts`, synchro `/api/sync`). La création d'un produit, d'une catégorie ou d'un fournisseur reste **en ligne seulement** (point 18).
- Commits : un lot = un ou plusieurs commits propres, message en français, **sans aucune mention de l'outil ou du modèle qui a écrit le code**.

### 22.2 Correspondance maquette → PWA

| Maquette | Profils | Route PWA | Composant (à créer ou reprendre) | API principale | Points |
|---|---|---|---|---|---|
| `accueil.html` | gérant (+ propriétaire, directeur dans un site) | `/gerant` | `pages/gerant/Accueil.tsx` (remplace `TableauDeBord.tsx`) | `GET /api/dashboard` | 12 |
| `ventes.html` | caissier, gérant | `/vente`, `/gerant/ventes` | `pages/vente/Ventes.tsx` (nouveau) | `GET /api/sales`, `POST /api/sales/{id}/cancel` | 8, 11 |
| `nouvelle-vente.html` | caissier, gérant | `/vente/nouvelle`, `/gerant/ventes/nouvelle` | `pages/vente/NouvelleVente.tsx` (reprend `Vente.tsx`) | `POST /api/sales` (ou `/api/sync` hors ligne) | 8, 11, 18 |
| `achats.html` | magasinier, gérant | `/magasin/achats`, `/gerant/achats` | `pages/achats/Achats.tsx` (nouveau) | `GET /api/purchase_receipts`, `POST /api/purchase_receipts/{id}/validate` | 7, 14 |
| `nouvel-achat.html` | magasinier, gérant | `/magasin/achats/nouveau`, `/gerant/achats/nouveau` | `pages/achats/NouvelAchat.tsx` (reprend `magasin/Reception.tsx`) | `POST /api/purchase_receipts`, paiement fournisseur (§ 22.6, lot 4) | 7, 10, 18 |
| `inventaire.html` | magasinier, gérant | `/magasin/inventaire`, `/gerant/inventaire` | `pages/inventaire/Inventaires.tsx` (nouveau) | `GET /api/stock_counts`, `POST /api/stock_counts/{id}/validate` | 19, 21 |
| `nouvel-inventaire.html` | magasinier, gérant | `…/inventaire/nouveau`, `…/inventaire/nouveau?recompter={id}` | `pages/inventaire/NouvelInventaire.tsx` (reprend `magasin/Inventaire.tsx`) | `POST /api/stock_counts` | 21 |
| `produits.html` | magasinier, gérant | `/magasin/produits`, `/gerant/produits` | `pages/produits/Produits.tsx` (remplace `Stocks.tsx` et `magasin/Stock.tsx`) | catalogue du site (point 10), `GET /api/stock_movements` | 10, 12 |
| `clients.html` | caissier, gérant | `/vente/clients`, `/gerant/clients` | `pages/clients/Clients.tsx` (remplace `gerant/Clients.tsx` et `vente/SoldesClients.tsx`) | `GET/POST/PATCH /api/customers`, `POST /api/payments` | 6, 17 |
| `caisse.html` (caissier) | caissier | `/vente/caisse` | `pages/vente/MaCaisse.tsx` (refait) | `/api/cash_sessions/current`, `…/close` | 11 |
| `caisse.html` (gérant) | gérant | `/gerant/caisses` | `pages/gerant/Caisses.tsx` (remplace `Caisse.tsx`) | `GET /api/cash_sessions`, `…/validate` | 11 |
| `rapports.html` | gérant | `/gerant/rapports` | `pages/gerant/Rapports.tsx` (refait) | `GET /api/reports/sales`, `/api/cash-report` | 11 |
| `parametres.html` | gérant | `/gerant/parametres` (menu profil) | `pages/gerant/Parametres.tsx` (refait) | `PATCH /api/sites/{id}` | 5 |
| `connexion.html` | tous | `/connexion` | `pages/auth/Connexion.tsx` (mise en page seulement) | inchangée | 4 |
| `maintenance.html` | tous | page statique servie par le serveur web | `frontend/public/maintenance.html` | — | — |
| `erreur.html` | tous | `*` (404) dans la PWA ; 403 / 500 affichés par la PWA | `pages/Erreur.tsx` + `frontend/public/erreur.html` | — | — |

Anciennes routes à **rediriger** (pas d'erreur 404 pour un favori) : `/gerant/vente` → `/gerant/ventes/nouvelle`, `/gerant/reception` et `/magasin/reception` → `…/achats/nouveau`, `/gerant/stocks` et `/magasin` → `…/produits`, `/gerant/validations` → `/gerant/achats?statut=a_valider`, `/gerant/caisse` → `/gerant/caisses`, `/gerant/alertes` → `/gerant` (la cloche ouvre la liste), `/vente` (ancienne saisie) → `/vente` devient la **liste** des ventes.

Pas encore dessinées (garder l'écran actuel, avec le nouveau menu) : Casse, Utilisateurs, Appareils, Mon compte, Choisir un site, écrans du propriétaire « Tous les sites », de l'équipe DépôtPro. **Ne pas les inventer** ; l'entrée Fournisseurs a été ajoutée depuis (point 23).

### 22.3 Socle commun (lot 0, à faire en premier)

**Styles.** Reporter dans `frontend/src/theme/style.css` les blocs de `docs/template/assets/css/depotpro.css` (mêmes variables) : menu latéral et menu réduit (`nav-mini`), barre du haut (`appbar`, `site-name`, `net`, `bell`), listes (`stats`/`stat`, `toolbar`, `tbl`, `badge`, `main-t`/`sub-t`, `nores`), panneau latéral (`drawer`), écrans de saisie plein écran (`editor`, `ed-top`, `ed-title`, `ed-main`, `ed-side`, `paper`, `bottombar`), saisie (`tiles`/`tile`, `qty`, `chips-box`, `combo`, `pay-row`, `amt-wrap`/`clr`, `change`, `seg`, `steps`), pages (`kpis`/`kpi`, `split`, `tabs`/`tab`, `bars`, `hbars`, `gauge`), pages centrées (`center-page`, `center-box`, `center-card`). Garder les mêmes noms de classes : le contrôle compare maquette et PWA côte à côte.

**Mise en page** (`src/layout/AppLayout.tsx`, `src/navigation.ts`) :

- **Menu par profil** exactement comme le tableau du point 12 (un mot, icône, sans titre de section). Badges : nombre d'achats à valider sur « Achats », d'inventaires à valider sur « Inventaire » (gérant) ; masqués à 0.
- **Bloc du site** en haut du menu : nom du site, compagnie en petit, icône d'échange ; clic = `/choisir-site` si la personne a plusieurs sites, sinon rien (pas de bouton).
- **Barre du haut** : bouton ☰ (téléphone seulement), **nom du site en simple texte** (`site-name`), état réseau « En ligne / Hors ligne » (`src/offline/useOnline.ts`), cloche des alertes (gérant et plus) avec le nombre non lu.
- **Menu profil** (point 5) : clic sur le bloc en bas (avatar, nom, rôle) ; panneau avec nom, rôle et site, puis Mon compte, (gérant et plus) Utilisateurs, Appareils, Paramètres, puis Se déconnecter. Fermeture au clic dehors et à Échap.
- **Menu réductible** (ordinateur, ≥ 861 px) : bouton rond au bord du menu, icônes seules, libellé au survol, pastille orange à la place des badges ; choix gardé dans `localStorage` (`dp-nav-mini`) ; menu profil en `position: fixed` en mode réduit. Sur téléphone : menu en tiroir par ☰, fermé au clic dehors.
- **Accès refusé** : une page interdite au profil affiche le bloc `noaccess` (cadenas, « Vous n'avez pas accès à cette page », lien vers la première page de son menu). Le serveur reste seul juge (403).

**Composants partagés** (`src/components/`), chacun avec un test Vitest :

| Composant | Rôle | Comportement à respecter (maquette) |
|---|---|---|
| `StatCards` | cartes de filtre en haut des listes | carte active entourée de vert, compteur en pastille, valeur en dessous ; clic = filtre ; `aria-pressed` |
| `ListPage` | en-tête (titre, sous-titre, bouton principal en haut à droite), cartes, barre de recherche et filtres, tableau | ligne cliquable et activable à la touche Entrée ; état vide (`nores`) ; totaux en pied de tableau |
| `Drawer` | panneau latéral (détail, création) | titre, corps défilant, pied avec boutons ; Échap ferme ; focus dans le panneau ; plein écran sur téléphone |
| `Combo` | recherche avec liste sous le champ (Select2) | liste dès **3 caractères** (nom ou téléphone, sans accents), flèches + Entrée, bouton (+) à droite pour créer, ligne « Ajouter … » si rien trouvé, création pré-remplie avec le texte tapé (nom ou téléphone selon ce qui a été tapé), option `noNew` (pas de création) |
| `CategoryChips` | catégories des écrans de saisie | une ligne qui défile au doigt et à la molette ; « Tous » fixé à gauche ; la catégorie choisie défile pour rester visible (sans revenir au début) ; dégradé à droite ; bouton ☰ « Catégories » qui ouvre un panneau avec le nombre de produits par catégorie ; seules les catégories qui ont des produits sur le site |
| `ProductTiles` | grille de produits | un appui = +1 casier ; pastille de quantité sur la tuile ; prix (masqué au magasinier) ; « Stock bas : N » en rouge (vente) ; état vide avec bouton « Créer le produit « … » » (§ 22.4) |
| `QtyStepper` | − quantité + | saisie directe au clavier numérique ; 0 retire la ligne |
| `Steps` | étapes de l'en-tête | « Produits → Paiement → Terminé » ; masquées sur téléphone |
| `AmountInput` | montant en FCFA | clavier numérique, séparateur de milliers pendant la saisie **sans perdre la position du curseur**, bouton **✕** à gauche quand le champ n'est pas vide (vide le champ et y remet le focus) |
| `PaymentRows` | paiement sur une seule page | voir § 22.5 ; utilisé par la vente et l'achat avec des options différentes |
| `PasswordInput` | œil du point 4 | voir point 4 |
| `NewProductDrawer` | création d'un produit | voir § 22.4 |
| `BarChart`, `HBars` | graphiques simples | une seule série, en vert ; barre la plus récente foncée ; valeur au survol et au focus clavier (infobulle) ; libellé texte (`aria-label`) qui donne toutes les valeurs |

**Écrans de saisie plein écran** (vente, achat, inventaire) : pas de menu latéral ; en-tête = croix (retour à la liste), **nom du site**, étapes à droite. Le **titre** (« Nouvelle vente », « Nouvel achat », « Nouvel inventaire ») et l'état du brouillon (« Brouillon gardé sur l'appareil » / « Enregistré sur l'appareil à HH:MM:SS ») sont **dans la page**, juste au-dessus de la première section. Colonne de droite = document en direct (ticket, bon d'achat, feuille de comptage) ; sur téléphone, il s'ouvre par un bouton de la barre du bas. Barre du bas fixe : total, bouton du document, « Vider », bouton principal.

**Critères d'acceptation du lot 0.** Menu identique au point 12 pour caissier, magasinier, gérant ; menu profil et menu réduit conformes ; anciennes routes redirigées ; tous les composants testés ; `npm run lint` et `npm test` verts ; rendu à 390 px sans défilement horizontal.

**Fait (4 décembre 2026).** Socle livré : styles des maquettes reportés dans `style.css`, menu par profil, bloc du site, barre du haut (réseau, cloche), menu profil, menu réduit, accès refusé, écran de saisie plein écran (`EditorLayout`), composants partagés avec leurs tests et redirections des anciennes routes. En attendant les lots 2, 3 et 6, les routes cibles réutilisent les écrans actuels (Ventes, Achats, Produits) ; l'entrée **Fournisseurs** reste masquée (pas encore de page, choix par défaut du § 22.8).

### 22.4 Création d'un produit et d'une catégorie (lot 1, avec le point 10)

**Serveur.** Réaliser le point 10 (`dp_product` générique, `dp_site_product`, suppression de `dp_product_price` et `dp_stock`) et sa partie « Catégories : table `dp_category` ». Ressources :

- `GET /api/categories` (tous les rôles connectés), `POST /api/categories` (gérant et plus ; **200** + catégorie existante si le `slug` existe, **201** sinon) ;
- `GET /api/site_products` (catalogue du site actif, avec `category`, prix, stock ; prix d'achat et stock **retirés** de la réponse pour le caissier et le magasinier selon le point 10 — le magasinier ne reçoit pas les quantités, § 22.6 lot 7) ;
- `POST /api/site_products` avec soit `product` (produit générique existant), soit `newProduct` { `name`, `format`, `category` (id) ou `newCategory` (libellé), `deposit` (consigné oui / non) } + `salePrice`, `purchasePrice`, `alertThreshold` ; refus **409** « Ce produit est déjà dans le catalogue : … » si le même nom + format (normalisés) existe déjà sur le site ; si le produit générique existe déjà ailleurs, il est **réutilisé** (pas de doublon dans `dp_product`) ;
- `PATCH /api/site_products/{id}` (prix, seuil, actif ; gérant et plus ; trace dans `traces`).

**Panneau « Nouveau produit »** (`NewProductDrawer`, maquette : chercher « Flag » dans `nouvel-achat.html?profil=gerant`, puis « Créer le produit « Flag » ») :

- **Pas** de liste de produits communs à choisir : le panneau affiche **directement les champs** (décision du 4 décembre 2026 : le choix dans la liste commune compliquait l'écran ; c'est le serveur qui rattache à un produit existant).
- Champs, dans cet ordre : **Nom \*** (pré-rempli avec le texte cherché), **Format \*** (« Ex. 65 cl · casier 12 »), **Catégorie** (liste des catégories, dernière option « + Nouvelle catégorie… » qui fait apparaître un champ « Nom de la nouvelle catégorie »), **Prix d'achat \*** et **Prix de vente \*** côte à côte (FCFA, clavier numérique), case **Casier consigné** (cochée par défaut).
- Focus sur « Format » si le nom est pré-rempli, sinon sur « Nom ».
- Erreurs **dans le panneau** (bandeau rouge sous les champs), une à la fois, dans cet ordre : « Le nom est obligatoire. », « Le format est obligatoire. », « Donnez un nom à la nouvelle catégorie. », « Les deux prix sont obligatoires. », puis le doublon renvoyé par le serveur. Le bandeau disparaît dès qu'on modifie un champ.
- Boutons du pied : « Annuler », « **Créer et ajouter** ». Après création : panneau fermé, recherche vidée, produit ajouté à la vente / à l'achat avec **1** casier, message « Flag créé et ajouté à l'achat. » (ou « à la vente. »).
- Hors ligne : bouton désactivé et message « Connectez-vous pour ajouter un produit. » (point 18).

**Où se trouve le bouton** (vente, achat ; décision du 4 décembre 2026) :

1. un bouton **(+)** à droite du champ de recherche des produits (`combo-row` + `combo-add`), toujours visible ;
2. quand la recherche ne trouve rien : à la place des tuiles, « Aucun produit ne correspond à « … ». » puis un bouton pleine largeur « **+ Créer le produit « … »** » ;
3. pas de tuile « Produit absent ? » en fin de grille.

**Qui peut créer** : gérant, directeur, propriétaire. **Caissier et magasinier** : pas de bouton (+) ; quand la recherche ne trouve rien, « Demandez au gérant de l'ajouter au catalogue. ». Le même panneau sert dans **Produits** (bouton « Nouveau produit » en haut à droite, sans ajout à une vente).

**Tests.** Serveur : création avec nouvelle catégorie ; catégorie « bières » réutilisée pour « Bières » ; doublon refusé 409 ; produit générique existant réutilisé ; caissier et magasinier refusés 403. PWA : champs, ordre des erreurs, pré-remplissage, ajout avec 1 casier, boutons absents pour caissier et magasinier.

### 22.5 Paiement sur une seule page (vente et achat)

Maquettes : `nouvelle-vente.html` (étape Paiement) et `nouvel-achat.html?profil=gerant` (étape Règlement). Un seul composant `PaymentRows`, avec deux réglages.

**Disposition.** En haut, le grand bandeau sombre du montant (« À payer » / « À régler à {fournisseur} » + total). Puis une carte « Comment le client paie-t-il ? » (vente) ou « Comment payez-vous le fournisseur ? » (achat) avec, à droite, « Remplissez une ligne, ou plusieurs… ». **Une ligne par mode**, toujours affichée :

| | Vente | Achat |
|---|---|---|
| Modes | Espèces, MTN MoMo, Moov Money, À crédit | Espèces, MTN MoMo, Moov Money, Virement |
| Ce qui n'est pas payé | interdit (sauf la ligne « À crédit ») | **reste dû au fournisseur** (pas de bouton « plus tard ») |
| Trop payé | seulement en espèces = **monnaie à rendre** | interdit (« Trop saisi ») |

Chaque ligne : pastille du mode (lettre colorée), nom (« Montant reçu » sous Espèces), champ `AmountInput` aligné à droite avec ✕, bouton « **Le reste** » (met dans cette ligne ce qui manque ; désactivé quand rien ne manque). Ligne remplie = bordure et fond verts.

Sous les lignes, selon le mode rempli :

- **Espèces** (vente) : boutons rapides « Montant exact » puis jusqu'à 3 billets arrondis au-dessus (pas de 1 000 sous 20 000 FCFA, sinon 5 000 ; puis dizaines et cinquantaines de mille) ;
- **MTN MoMo / Moov Money** : « Référence de la transaction » (vente : **obligatoire, 4 caractères minimum** ; achat : facultative) ;
- **Virement** (achat) : « Référence du virement », facultative ;
- **À crédit** (vente) : désactivée pour le client comptoir (« Choisissez d'abord un client ») ; sinon, encadré « Doit déjà / Après cette vente / Plafond autorisé » ; au-delà du plafond : caissier bloqué (« Seul le gérant peut accepter cette vente à crédit ») ; gérant : motif obligatoire (5 caractères minimum).

**Bandeau de résultat** sous les lignes (`change`), rouge si quelque chose manque :

- vente : « À répartir » (rien saisi), « Reste à payer », « Monnaie à rendre », « Compte juste », « Trop saisi hors espèces » ;
- achat : « Rien payé : tout reste dû », « Reste dû au fournisseur », « Tout est payé », « Trop saisi » ; plus, s'il reste un dû, le bandeau orange « {montant} s'ajoutent à ce que vous devez à {fournisseur} ({nouveau total} au total). ».

**Validation possible** : vente = tout est réparti, rien de trop hors espèces, références MoMo / Moov présentes, crédit dans le plafond (ou motif du gérant), caisse ouverte pour le caissier ; achat = pas plus que le total (0 accepté : tout reste dû).

**Document de droite** pendant le paiement : une ligne par mode rempli (les espèces y figurent **sans** la monnaie rendue), puis « Reste dû au fournisseur » pour l'achat.

**Envoi au serveur.** Une vente = **un** `POST` avec ses lignes et **tous** ses paiements (`dp_payment`, un par mode, `mode` = `cash`, `mtn_momo`, `moov_money`, `credit`, `externalReference`). Pour l'achat, voir § 22.6 lot 4.

### 22.6 Lots, dans l'ordre

Chaque lot : serveur, puis PWA, puis tests, puis documentation (`REGLES-METIERS.md`, `backend/README.md`, `openapi.json`, `schema.d.ts`, tutoriel par profil si un écran change). Ne pas commencer un lot tant que le précédent n'est pas vert.

**Lot 0 — Socle** : § 22.3.

**Lot 1 — Catalogue, catégories, nouveau produit** : point 10 et § 22.4. Ensuite seulement, vente, achat et inventaire passent sur `siteProduct`.

**Fait (5 décembre 2026).** `dp_product` générique, `dp_category` (4 catégories installées par la migration), `dp_site_product` avec prix/stock/seuil et `traces` ; API `/categories` et `/site_products` (ajout d'un produit existant ou introuvable, catégorie réutilisée, 409 sur doublon) ; vente, achat, inventaire et casse utilisent `siteProduct` ; composant `NewProductDrawer` branché dans Paramètres → Catalogue et prix. Reste la fusion des produits/catégories par le Super-admin.

**Lot 2 — Ventes** (points 8, 11 ; maquettes `ventes.html`, `nouvelle-vente.html`) :

- *Serveur* : point 11 (fin de l'ouverture automatique de caisse ; caissier sans caisse → 422 « Ouvrez votre caisse avant de vendre » ; gérant, directeur, propriétaire → vente sans caisse) ; filtres de `GET /api/sales` (période, client, vendeur, mode de paiement, statut) ; caissier limité à ses ventes ; ligne « Encaissé hors caisse » dans le rapport du jour.
- *Liste* : cartes **Toutes / Payées / À crédit / Annulées** (compteur + montant ; « Toutes » exclut les annulées du montant) ; recherche n° de ticket ou client ; période (Aujourd'hui, Hier, 7 derniers jours, Ce mois) ; filtre vendeur (gérant seulement) ; colonnes Ticket (n° + heure), Client, Casiers, Paiement, Vendu par (gérant), Statut, Montant (barré si annulée) ; pied « N vente(s) · N casiers · total ». Caissier : « Mes ventes d'aujourd'hui », bandeau de caisse (ouverte, avec fond ; ou « Votre caisse n'est pas ouverte » + « Ouvrir ma caisse ») ; gérant : bandeau « Vous vendez sans caisse… Encaissé hors caisse ». Détail en panneau : heure, client, vendeur, paiement, statut, produits, total ; boutons Ticket, WhatsApp, et (gérant, vente non annulée) « Annuler la vente » → champ motif (5 caractères min.) → « Confirmer l'annulation ».
- *Ouvrir ma caisse* (panneau) : « Fond de caisse (FCFA) », obligatoire, 0 accepté.
- *Nouvelle vente, étape 1 « Produits »* : bandeau de caisse ; section **Client** = `Combo` (« Nom ou téléphone du client (3 caractères minimum) » ; aide « Aucun client choisi = vente au comptoir (ni crédit, ni casiers au compte) ») ; client choisi = carte nom / type / téléphone + bouton « Changer » ; création de client en panneau : Nom \*, Téléphone \* (indicatif du pays), Type (point 6, avec « Autre »), Quartier ; doublon de téléphone détecté pendant la saisie (« Ce client existe déjà : X. Le choisir ») ; caissier : bandeau « Un client créé par le caissier n'a pas de crédit… » (plafond 0, point 17). Section **Produits** : recherche + (+) (§ 22.4), `CategoryChips`, `ProductTiles` avec prix et « Stock bas ». **Ticket** à droite : lignes avec `QtyStepper` et corbeille ; bloc **Casiers vides rendus** dès qu'il y a des produits consignés (quantité de vides ; s'il en manque : choix « Payer la consigne » (montant) / « Au compte du client » (désactivé pour le comptoir) ; vides en trop = « retour de casiers ») ; pied : Produits (N casiers), Consigne N × montant, Casiers au compte du client, **Total**. Bouton principal « Continuer : paiement » (désactivé si ticket vide, ou caissier sans caisse).
- *Étape 2 « Paiement »* : § 22.5, bouton « Valider la vente » (spinner).
- *Étape 3 « Terminé »* : « Vente {n°} enregistrée », résumé, monnaie à rendre en grand si besoin, « Le stock est mis à jour (et le compte du client aussi) », boutons Imprimer le ticket, Envoyer par WhatsApp, **Nouvelle vente**, Retour aux ventes.
- *Brouillon* : gardé sur l'appareil à chaque changement ; repris à l'ouverture avec le message « Vente en cours reprise (brouillon gardé sur l'appareil). » ; supprimé à la validation.

**Fait (5 décembre 2026).** Serveur : ouverture de caisse obligatoire pour le caissier (vente et encaissement en espèces), vente hors ligne sans caisse acceptée avec ouverture automatique et alerte `cash_offline_sale`, gérant sans caisse, filtres `GET /sales` et ligne `outsideCash` du rapport. PWA : `pages/vente/Ventes.tsx` (cartes, recherche, période, vendeur, détail, annulation, ouverture de caisse) et `pages/vente/NouvelleVente.tsx` (client + création, produits, consigne, `PaymentRows`, brouillon, hors ligne) ; le tableau de bord et Rapports affichent « Encaissé hors caisse ». Tests : caisse obligatoire, gérant hors caisse, vente hors ligne, rapport ; suite backend 113 tests / 909 assertions ; PWA 99 tests.

**Lot 3 — Achats, liste et saisie** (point 7 ; maquettes `achats.html`, `nouvel-achat.html`) :

- *Liste* : cartes **À valider / Avec écart / Validés / Tous** (gérant : montant ; magasinier : casiers) ; ouverture sur « À valider » pour le gérant, « Tous » pour le magasinier ; colonnes Achat (n° + date), Fournisseur (+ n° de bon ou « Sans n° de bon »), Casiers, Montant (pas pour le magasinier), Saisi par, Statut, bouton « Valider » sur les lignes à valider ; message vide « Rien à valider. Tout est à jour. ». Magasinier : bandeau « vous ne voyez ni les montants ni les quantités facturées ».
- *Détail / validation* (panneau) : fournisseur, date, n° du bon, compté par, statut ; tableau Produit / Compté / **Facturé** (modifiable par le gérant) / **Écart** (badge) ; photo du bon ; bandeau orange « Écart de N casier(s) entre le comptage et la facture. Une alerte « écart de réception » sera envoyée. » ; montant facturé ; boutons « Plus tard », « Valider l'achat » → statut **Validé** ou **Validé avec écart**, stock mis à jour, badge du menu recalculé.
- *Nouvel achat* : section **Fournisseur** = `Combo` (comme le client ; carte du fournisseur choisi avec téléphone et jours de livraison + « Changer » ; **magasinier : pas de création** (`noNew`), message « Demandez au gérant… ») ; section **Document du chauffeur** (facultatif) : N° du bon de livraison ou de la facture, **Photo du bon** (appareil photo du téléphone) ; section **Produits reçus** (« Un appui = un casier (ou un pack) ») avec recherche + (+), catégories, tuiles. **Bon d'achat** à droite : lignes avec quantité, **prix d'achat modifiable** (gérant), corbeille ; bloc **Vides rendus au chauffeur** ; pied : Marchandises (N casiers), Consigne (N reçus − N rendus) × consigne, **Total à régler**.
- *Serveur* : aujourd'hui `POST /api/purchase_receipts` crée un achat « compté », validé ensuite par `…/validate`. Ajouter la saisie **et** la validation en une seule requête pour le gérant et plus (quantités facturées = quantités saisies, prix d'achat saisis, règlement du lot 4), dans une seule transaction ; le magasinier garde le circuit en deux temps.
- *Gérant* : Produits → **Règlement** (§ 22.5, version achat) → Terminé : « Achat {n°} validé », « Le stock est mis à jour (+N casiers pleins, −N vides). Reste dû au fournisseur : … » ; l'achat saisi par le gérant est **validé tout de suite** (pas de passage par « À valider »).
- *Magasinier* : étapes **Comptage → Envoyé** ; aucun prix ni montant ; bouton « Envoyer au gérant » ; écran final « Comptage envoyé au gérant… Le stock bougera quand le gérant aura validé l'achat. ».

**Fait (5 décembre 2026).** Le gérant crée et valide un achat en une seule requête (`POST /purchase_receipts`), prix d'achat et règlements inclus, dans la transaction ; le magasinier garde le comptage à l'aveugle. PWA : `pages/achats/Achats.tsx` (cartes, détail, validation, règlement) et `pages/achats/NouvelAchat.tsx` (fournisseur, photo du bon, comptage, prix modifiables, `PaymentRows`). Tests : achat gérant validé et réglé, prix magasinier ignoré, trop-payé annulé, règles de paiement, solde par site, achat gérant hors ligne (`purchase.create`).

**Lot 4 — Dette et paiements fournisseurs** (nouveau, demandé par l'étape Règlement et l'accueil) :

- *Aujourd'hui* : aucun suivi de ce que le dépôt doit à ses fournisseurs ; `dp_payment` ne concerne que les ventes et les clients.
- *Modèle proposé* (même principe que le compte client) : `dp_supplier_ledger_entry` (compagnie + site, `supplier_id`, `type` = `purchase` | `payment` | `adjustment`, `amount` signé, `purchase_receipt_id` ou `supplier_payment_id`, `created_by`, `occurred_at`) et `dp_supplier_payment` (`supplier_id`, `purchase_receipt_id` facultatif, `mode` = `cash` | `mtn_momo` | `moov_money` | `bank_transfer`, `amount`, `external_reference`, `created_by`). Écriture par un seul service, `SupplierLedgerService`. Solde du fournisseur = somme des écritures (affiché « Vous devez … »).
- *Règles* : la validation d'un achat ajoute une écriture `purchase` (montant facturé) ; chaque ligne du règlement crée un `dp_supplier_payment` + une écriture `payment` ; un paiement ne dépasse jamais ce qui est dû sur l'achat. Les paiements fournisseurs en espèces ne passent **pas** par la caisse d'un caissier (c'est le gérant qui paie).
- *Achat compté par le magasinier puis validé par le gérant* : après « Valider l'achat », le panneau propose le même bloc de règlement (§ 22.5, version achat) ; « Plus tard » laisse tout dû.
- *Tests* : achat payé en totalité, acompte, rien payé, deux modes, trop payé refusé, solde du fournisseur.

**Fait (5 décembre 2026).** `dp_supplier_ledger_entry` et `dp_supplier_payment` (migration initiale régénérée), `SupplierLedgerService` seule porte d'écriture, solde fournisseur par site dans `Supplier.balance` (groupe `price:purchase`), paiement plafonné au reste dû de l'achat ou au solde, refus du crédit et des achats non validés. À la validation d'un achat, une écriture `purchase` est ajoutée ; chaque ligne de règlement crée un paiement et son écriture `payment`. Tests : paiement total, acompte, trop payé refusé, solde par site, fournisseur d’une autre compagnie, achat non validé, mode crédit, caisse inchangée.

**Lot 5 — Inventaire** (points 19 et 21, y compris la « Correction serveur (détail) » du point 21 ; maquettes `inventaire.html`, `nouvel-inventaire.html`) : suivre le point 21 tel qu'écrit (périmètre complet / partiel, zones facultatives, comptage à l'aveugle avec heure par ligne, produits non comptés à confirmer avant l'envoi, recomptage, validation ligne par ligne avec motif ou « À recompter », celui qui a compté ne valide pas sauf le propriétaire). Les catégories du périmètre partiel sont des **identifiants** `dp_category`.

**Fait (6 décembre 2026).** Serveur : `dp_stock_count` (+ `scope`, `categories`, `zone_id`/`zone_label`, `self_validated`, statut `to_recount`), `dp_stock_count_line` (+ `counted_at`, `clock_corrected`, `recount`, `first_count_*`, `since_full`, `corrected_from_full`), `dp_stock_zone` ; attendu à l'heure de chaque ligne (`StockMovementRepository::sumSince`, index `site_id, site_product_id, occurred_at`), heure de l'appareil bornée, aperçu `GET /stock_counts/{id}/preview`, renvoi en recomptage et `POST /stock_counts/{id}/recount` (et `stock_count.recount` hors ligne), correction automatique par une opération synchronisée en retard (mouvement `stock_count_correction`, alerte `stock_count_corrected`), zones additionnées à la validation, propriétaire autorisé à valider son propre comptage (point 19 ; le directeur non, choix proposé). Un achat validé plus tard entre en stock à l'heure de sa validation. PWA : `pages/inventaire/Inventaires.tsx` et `NouvelInventaire.tsx` (périmètre, zone, comptage à l'aveugle, non comptés, feuille de comptage, recomptage). Tests : les 8 cas du point 21 + zones + catégories (`InventaireHeureTest`). Non fait : écran de gestion des zones (aucune maquette ; zones créées par l'API `/stock_zones`) ; le serveur n'impose pas la liste complète des produits (c'est la PWA qui fait confirmer les non comptés, pour ne pas rejeter une synchro).

**Lot 6 — Produits** (maquette `produits.html`) :

- *Gérant* : onglets **État du stock / Mouvements** ; cartes **Tous / Stock suffisant / Stock bas / Rupture** (nombre de produits + casiers) ; recherche (nom, format, catégorie) et filtre catégorie ; colonnes Produit (nom + format), Catégorie, Pleins, Vides (« — » si non consigné), Seuil, Prix d'achat, Prix de vente, Statut (Suffisant / Stock bas / Rupture) ; pied : nombre de produits, totaux pleins et vides, valeur d'achat. `?f=bas` ouvre sur « Stock bas » (lien depuis l'accueil). Détail en panneau : format, catégorie, pleins, vides, **prix d'achat, prix de vente, seuil modifiables**, rappel « Les nouveaux prix s'appliquent aux prochaines ventes et aux prochains achats de ce site. ». Bouton « Nouveau produit » (§ 22.4) et « Faire un inventaire ». Onglet Mouvements : Date, Type (Vente, Achat, Inventaire, Casse, Retour de vides), Libellé, Produit, Pleins et Vides signés (vert +, rouge −), Par.
- *Magasinier* : **catalogue seul** (Produit, Catégorie, Format, Casier consigné), **aucune quantité ni prix** (comptage à l'aveugle : il ne doit pas connaître le stock attendu), bandeau d'explication, pas d'onglet Mouvements, pas de « Nouveau produit ». Le serveur ne lui envoie pas les quantités.

**Fait (6 décembre 2026).** `pages/produits/Produits.tsx` remplace `gerant/Stocks.tsx` et `magasin/Stock.tsx` : onglets État du stock / Mouvements, cartes Tous / Stock suffisant / Stock bas / Rupture, recherche sans accents et filtre catégorie, pied avec totaux et valeur d'achat, `?f=bas`, détail avec prix et seuil modifiables, « Nouveau produit » et « Faire un inventaire » ; magasinier : catalogue seul et bandeau. Serveur : `GET /stock_movements` réservé au gérant et plus (le magasinier recevait jusqu'ici le journal). Tests : `StockTest` (403 du magasinier), `Produits.test.ts`.

**Lot 7 — Clients** (points 6, 17 ; maquette `clients.html`) : *serveur* : aujourd'hui `POST /api/customers` est réservé au gérant ; l'ouvrir au caissier (`ROLE_SELLER`), le serveur forçant alors le plafond à 0, et refuser un téléphone déjà enregistré dans la compagnie (409 avec le nom du client existant) ; `PATCH` reste au gérant. *PWA* : cartes **Tous / Doivent / Plafond dépassé** (nombre + total dû) ; recherche nom, quartier, téléphone ; colonnes Client (nom + type · téléphone), Quartier, Doit, **Plafond utilisé** (jauge verte, orange au-delà de 80 %, rouge au-delà de 100 %, « N % de plafond »), État (Plafond dépassé, Proche du plafond, À jour, Ne doit rien). Détail : type, téléphone, quartier, plafond, **Doit** ; bloc « Encaisser un paiement » (montant, mode, bouton « Tout ce qu'il doit : … » ; refus si plus que la dette) ; plafond modifiable **par le gérant seulement** ; « Relancer » (WhatsApp, `POST /api/customers/{id}/reminders`). « Nouveau client » : même panneau que dans la vente, doublon de téléphone refusé, plafond saisi par le gérant, 0 pour le caissier. Encaissement par un caissier : exige sa caisse ouverte (point 11).

**Fait (6 décembre 2026).** Serveur : `CustomerType::OTHER` et `dp_customer.type_detail`, `CustomerService` (plafond 0 pour un client créé par le caissier, téléphone déjà connu → 409 avec le nom, synchro acceptée avec alerte `duplicate_customer`, choix par défaut du § 22.8), `POST /customers` ouvert au caissier, `customer.create` hors ligne ouvert au caissier. PWA : `pages/clients/Clients.tsx` (remplace `gerant/Clients.tsx` et `vente/SoldesClients.tsx`) et `components/NouveauClientDrawer.tsx`, aussi utilisé par la vente (doublon signalé pendant la saisie, « Le choisir », pré-remplissage nom ou téléphone, création hors ligne). Tests : `ReferentielTest` (caissier, « Autre », doublon, synchro), `Clients.test.ts`. Retiré de la page Clients faute de maquette : le retour d'emballages isolé et l'historique du client (le retour de casiers se fait dans la vente).

**Lot 8 — Caisse** (point 11 ; maquette `caisse.html`) :

- *Caissier, « Ma caisse »* : cartes Espèces attendues (fond compris), MTN MoMo, Moov Money, À crédit ; carte « Compter les espèces » (montant compté avec ✕ ; bandeau « Compte juste » / « Il manque » / « Il y a en trop » ; **explication obligatoire** si écart, 5 caractères min. ; bouton « Clôturer ma caisse » désactivé tant que ce n'est pas rempli) ; carte « Ma journée » (ventes, casiers, espèces, mobile money, crédit, total) ; après clôture : « Caisse clôturée », écart signalé au gérant, Imprimer le résumé, Retour aux ventes.
- *Gérant, « Caisses »* : cartes Espèces encaissées, Mobile money, À crédit, Écarts de caisse ; tableau des caisses du jour (Caisse + caissier, Ouverte à, État Ouverte / Clôturée à HH:MM, Espèces attendues, Mobile money, À crédit, Écart) ; détail en panneau avec l'explication du caissier ; **Valider** une caisse clôturée (`/api/cash_sessions/{id}/validate`) ; ligne « Encaissé hors caisse » (ventes sans caisse du gérant).

**Fait (6 décembre 2026).** PWA : `pages/vente/MaCaisse.tsx` refait (cartes, « Compter les espèces » avec `AmountInput` et ✕, Compte juste / Il manque / Il y a en trop, explication obligatoire, « Ma journée », écran « Caisse clôturée » avec « Imprimer le résumé ») ; `pages/gerant/Caisses.tsx` remplace `Caisse.tsx` (cartes, caisses du jour et caisses encore ouvertes, détail avec l'explication, « Valider », « Encaissé hors caisse » tiré de `GET /dashboard`). Serveur : explication de **tout** écart de caisse, 5 caractères minimum (avant : au-delà de 5 000 FCFA seulement). Les caisses n'ont pas de nom (« Caisse 1 ») dans le modèle : la colonne affiche le caissier. L'annulation d'un ticket se fait désormais depuis Ventes (lot 2).

**Lot 9 — Accueil** (maquette `accueil.html`) : « Bonjour {prénom} », site et date ; boutons Nouvel achat, Nouvelle vente ; 4 cartes cliquables : Ventes du jour (montant, N ventes · N casiers → Ventes), Casiers pleins (valeur d'achat → Produits), Les clients doivent (N au-delà du plafond → Clients), Vous devez aux fournisseurs (lot 4) ; carte **À traiter** (achats à valider, inventaires à valider, chaque produit en stock bas, chaque client au-delà du plafond ; chaque ligne mène à la bonne page ; « Rien à traiter pour le moment. ») ; graphique des ventes des 7 derniers jours ; 5 dernières ventes. Données : `GET /api/dashboard` (à compléter).

**Fait (6 décembre 2026).** Serveur : `GET /dashboard` renvoie aussi `stockValue` (casiers pleins × prix d'achat), `supplierDebt` (journal fournisseurs du site) et `toHandle` (`RapportTest`). PWA : `pages/gerant/Accueil.tsx` (page d'accueil du gérant ; le tableau de bord consolidé reste pour le propriétaire, le directeur et le Super-admin), composants communs `Barres`, `Carte`, `Montant` ; Produits accepte `?f=rupture`. Tests : `Accueil.test.ts`.

**Lot 10 — Rapports** (maquette `rapports.html`) : onglets de période **Aujourd'hui / 7 derniers jours / Ce mois** ; cartes Chiffre d'affaires (casiers vendus), Marge brute (% du CA), Les clients doivent, Pertes (écarts d'inventaire validés, valeur au prix d'achat) ; graphique par heure / jour / semaine selon la période ; Modes de paiement (barres horizontales : montant et %) ; Ventes par produit (casiers, CA, marge, taux ; total) ; Pertes et écarts d'inventaire (inventaire, produit, casiers, valeur, motif, validé par). Boutons Exporter (Excel) et Envoyer au propriétaire : à brancher seulement si l'export existe, sinon masqués.

**Fait (6 décembre 2026).** Serveur : `GET /reports/sales` accepte `period=day` et `month` devient « depuis le 1er du mois » ; ajoute `chart` (par tranche de 2 h, par jour ou par semaine), `receivables` et, pour chaque perte, l'inventaire, le motif et le validateur (`RapportTest`). PWA : `pages/gerant/Rapports.tsx` refait selon la maquette (onglets, 4 cartes, barres, modes de paiement en barres horizontales, ventes par produit avec total, pertes et écarts). **Exporter** télécharge le CSV existant (ouvert par Excel) ; **Envoyer au propriétaire** est masqué (pas d'envoi à la demande côté serveur ; le résumé WhatsApp quotidien existe). Retirés de la page faute de place dans la maquette : vendeurs et bilan des emballages (toujours dans le CSV et le rapport de caisse). Tests : `Rapports.test.ts`.

**Lot 11 — Paramètres** (maquette `parametres.html`, ouvert depuis le menu profil) : onglets **Site** (nom \*, ville et quartier, téléphone, IFU ; horaires d'ouverture et de fermeture), **Paiements** (modes acceptés ; espèces toujours cochées ; numéros marchands MTN et Moov ; fond de caisse habituel), **Crédit et consigne** (bloquer au-delà du plafond ; délai de relance en jours ; consigne d'un casier), **Alertes** (cases par type d'alerte ; numéros WhatsApp du propriétaire et du gérant ; heure du résumé de la journée). Un seul bouton « Enregistrer » en haut à droite ; nom vide → retour sur l'onglet Site avec le message. Les réglages qui n'existent pas encore côté serveur : ajouter les colonnes à `dp_site` (ou une colonne JSON `settings`), en le notant dans le compte rendu.

**Fait (6 décembre 2026).** Serveur : colonne JSON `dp_site.settings` (IFU, heures d'ouverture et de fermeture, modes acceptés, fond de caisse habituel, blocage au-delà du plafond), appliquée à la vente (mode refusé, plafond non bloquant) et à l'alerte hors horaires (`ParametresTest`). « Relancer après » et la consigne reprennent `return_delay_days` et `crate_deposit`. PWA : `pages/gerant/Parametres.tsx` refait (4 onglets, un seul Enregistrer, nom vide → onglet Site) ; la vente ne propose que les modes acceptés ; « Ma caisse » propose le fond habituel. L'onglet « Catalogue et prix » est retiré (il est dans Produits). **Numéros marchands MTN / Moov non faits** : le paiement mobile money est écarté à la demande du client (6 décembre 2026).

**Lot 12 — Connexion, maintenance, erreur** :

- *Connexion* : carte centrée sous le logo ; titre « Connexion », « Entrez dans votre dépôt. » ; champs actuels (identifiant ou téléphone, **code à 4 chiffres** avec l'œil du point 4) ; erreur dans la carte (« Identifiant ou code incorrect. », effacée à la saisie) ; bouton « Se connecter » qui devient « Connexion… » ; lien « Code oublié ? » vers `/code-oublie`.
- *Maintenance* (`frontend/public/maintenance.html`, HTML autonome, sans script de la PWA) : logo, puis **encadré blanc** centré, **sans icône** : « DépôtPro est en maintenance », « Nous améliorons le service. Il sera de retour dans quelques minutes. », « Vos ventes faites hors ligne restent sur l'appareil et seront envoyées au retour du service. », bouton « Réessayer » (recharge la page). À servir par le serveur web pendant une mise à jour (réponse 503) ; la PWA l'affiche aussi si l'API répond 503.
- *Erreur* : même encadré, sans icône : code en grand (403, 404, 500), titre et texte (403 « Accès refusé » ; 404 « Page introuvable » ; 500 « Une erreur est survenue… »), boutons « Retour » et « Aller à l'accueil » (première page du menu du profil). Dans la PWA : route `*` = 404 ; erreur inattendue (erreur React) = 500.

**Fait (6 décembre 2026).** PWA : `pages/auth/Connexion.tsx` (carte centrée sous le logo, code avec l'œil, erreur dans la carte effacée à la saisie, « Connexion… »), `pages/Erreur.tsx` (403 / 404 / 500 ; route `*` = 404, `errorElement` = 500, page interdite au profil = 403 avec « Aller à l'accueil » vers la première page du menu), `public/maintenance.html` et `public/erreur.html` (HTML autonomes, sans script de la PWA, à servir par le serveur web), redirection vers la maintenance quand l'API répond 503 (« Réessayer » ramène à l'écran d'où l'on vient), pages exclues du repli du service worker. Tests : `Erreur.test.ts`, `Espace.test.tsx`. Le lien « Code oublié ? » mène à `/code-oublie` (la demande de nouveau code existe déjà), au lieu du texte de la maquette.

### 22.7 Ce qui doit marcher sur téléphone (tous les lots)

- Largeur 390 px : aucun défilement horizontal de la page (les tableaux défilent dans leur cadre).
- Écrans de saisie : étapes masquées, document de droite ouvert par un bouton de la barre du bas, barre du bas toujours visible, tuiles sur 2 colonnes.
- Paiement : ligne de mode sur deux rangées (nom + montant, puis « Le reste » à droite).
- Catégories : défilement au doigt et bouton ☰.
- Panneaux latéraux en plein écran.
- Clavier numérique pour tous les montants et quantités (`inputmode="numeric"`), téléphonique pour les téléphones.

### 22.8 Choix par défaut (à appliquer si rien d'autre n'est décidé, et à signaler)

| Question | Choix par défaut |
|---|---|
| Libellé du statut d'achat avec écart | Carte « Avec écart », badge « Validé avec écart » (comme la maquette) |
| Bouton ✕ des champs | Sur les montants seulement (paiement, comptage des espèces) |
| Caissier : créer un client hors ligne (point 17) | Oui, plafond 0 ; doublon signalé au gérant à la synchro |
| Produit créé par un site (point 10) | Visible tout de suite par les autres sites |
| Paiement fournisseur en espèces | Hors caisse, au nom du gérant |
| Consigne | Une valeur par site (point 20 en attente) |
| Exports Excel / PDF non disponibles | Boutons masqués |
| Entrées de menu sans page (Fournisseurs, Casse…) | Garder l'écran actuel s'il existe, sinon masquer l'entrée |

### 22.9 Contrôle de chaque lot (ce qui sera vérifié)

Le compte rendu de chaque lot donne : les fichiers modifiés, les commandes lancées et leur résultat, les choix par défaut utilisés (§ 22.8), ce qui n'a pas été fait. Le contrôle vérifie :

1. **Conformité à la maquette**, côte à côte, pour chaque profil (caissier, magasinier, gérant) et à 390 px : disposition, libellés exacts, ordre des champs, messages, états vides.
2. **Droits** : ce qu'un profil ne doit pas voir n'est **ni affiché ni envoyé par l'API** (prix d'achat, montants et quantités pour le magasinier ; plafond modifiable par le gérant seulement ; création de produit réservée au gérant et plus) ; tests serveur 403.
3. **Règles métier** dans les services, pas dans les processeurs ni dans la PWA (la PWA calcule pour afficher, le serveur recalcule et décide).
4. **Hors ligne** : vente, achat, inventaire saisis sans réseau, brouillon repris, envoi à la reconnexion ; création de produit refusée proprement.
5. **Tests** : `vendor/bin/phpunit`, `npm run lint`, `npm test` verts ; un test par règle nouvelle.
6. **Documentation** à jour (`REGLES-METIERS.md`, `backend/README.md`, `openapi.json`, `schema.d.ts`, tutoriel par profil) ; statut du point mis à jour dans le tableau en tête de ce fichier.
7. **Commits** propres, en français, sans mention de l'outil ni du modèle.
