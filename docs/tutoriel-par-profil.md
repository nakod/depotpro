# DépôtPro — Tutoriel par profil

Ce tutoriel explique, pas à pas, comment chaque utilisateur se sert de DépôtPro au quotidien. Commencez par la partie **« Pour tout le monde »**, puis lisez la partie de votre profil.

| Profil | Pour qui | Votre espace |
|---|---|---|
| [Vendeur](#vendeur) | Le caissier ou la caissière | Nouvelle vente, Ma caisse, Soldes clients |
| [Magasinier](#magasinier) | L'agent qui reçoit, range et compte les casiers | Stock, Réception, Inventaire, Casse |
| [Gérant](#gerant) | Le responsable du dépôt sur place | Tous les écrans du dépôt |
| [Propriétaire](#proprietaire) | Le patron, souvent à distance | Tableau de bord, rapports, contrôle |
| [Support](#support) | L'équipe d'assistance DépôtPro | Compagnie → site → utilisateur, « Se connecter en tant que » |
| [Super-admin](#super-admin) | L'équipe qui administre la plateforme | Dépôts, abonnements, comptes plateforme |

---

## Pour tout le monde

### 1. Se connecter

1. Ouvrez DépôtPro (l'adresse vous est donnée par votre responsable, ou l'icône installée sur votre téléphone).
2. **Téléphone ou Email** : choisissez l'onglet. En Téléphone, choisissez votre pays dans la liste (🇧🇯 +229 par défaut) puis tapez votre numéro sans l'indicatif, par exemple `97 00 00 03`.
3. **Code (4 chiffres)** : saisissez votre code personnel.
4. Touchez **Se connecter**. Vous arrivez directement dans l'espace de votre profil.

> **Équipe DépôtPro (Support, Super-admin)** : connectez-vous sur la page dédiée **`/admin/connexion`** (email ou téléphone, puis mot de passe de 8 caractères minimum). L'écran des dépôts n'accepte que les codes à 4 chiffres.

### 2. Première connexion : choisir votre code

Votre compte est toujours créé par votre responsable, avec le **code provisoire 2508** (vous le recevez aussi par WhatsApp).

1. Connectez-vous avec ce code provisoire.
2. L'écran **« Choisissez votre code »** s'ouvre automatiquement.
3. Saisissez votre nouveau code à 4 chiffres, puis confirmez-le.
4. Touchez **Enregistrer et continuer**.

Règles du code :

- exactement **4 chiffres** ;
- pas 4 chiffres identiques (`0000`, `7777`) ni une suite (`1234`, `9876`) ;
- différent du code provisoire ;
- **personnel** : ne le donnez à personne. Toutes vos ventes, réceptions et comptages sont enregistrés à votre nom.

Tant que vous n'avez pas choisi votre code, l'application ne vous laisse rien faire d'autre.

### 3. Code oublié

1. Sur l'écran de connexion, touchez **Code oublié ?**
2. Choisissez votre pays, saisissez votre numéro de téléphone (ou votre email), puis **Prévenir mon responsable**.
3. Votre responsable reçoit une alerte. Il réinitialise votre code : vous vous connectez avec le **code provisoire 2508** (rappelé par WhatsApp).
4. Connectez-vous avec ce code provisoire : l'application vous demande d'en choisir un nouveau (voir § 2).

Qui réinitialise votre code ?

| Vous êtes | Votre code est réinitialisé par |
|---|---|
| Vendeur, magasinier | Le gérant ou le propriétaire |
| Gérant | Le propriétaire |
| Propriétaire | L'équipe DépôtPro (Super-admin) |

Dès la réinitialisation, l'ancien code ne fonctionne plus nulle part, même hors ligne.

### 4. Changer votre code

**Mon compte** (en bas du menu) → carte **Mon code** : saisissez le code actuel, le nouveau, la confirmation, puis **Modifier**.

### 5. Durée de session

Une session dure **4 heures** à partir de la connexion (environ une vacation). Ensuite, l'application vous ramène à l'écran de connexion : retapez votre code. Les ventes faites hors ligne ne sont jamais perdues, elles partent après la reconnexion.

### 6. Rouvrir l'application et travailler sans réseau

- Quand vous rouvrez l'application, un **pavé numérique** s'affiche : tapez votre code à 4 chiffres pour la déverrouiller. Cela fonctionne **sans réseau**.
- **Hors ligne**, la vente, la réception, l'inventaire et la casse restent possibles : l'opération est gardée sur l'appareil (message « Hors ligne : … enregistrée sur l'appareil ») et envoyée automatiquement au retour du réseau.
- Après 3 codes faux, ou pour changer d'utilisateur, touchez **Se reconnecter** (le réseau est alors nécessaire).

### 7. Installer DépôtPro sur le téléphone ou la tablette

**Mon compte** → carte **Installer DépôtPro sur cet appareil** → **Installer**. Une icône DépôtPro apparaît sur l'écran d'accueil ; l'application s'ouvre alors comme une application normale, même sans réseau.

---

<a id="vendeur"></a>
## Vendeur

Votre menu : **Nouvelle vente**, **Ma caisse**, **Soldes clients**, **Mon compte**.

### Ouvrir sa caisse (début de vacation)

1. **Ma caisse** → **Ouvrir la caisse**.
2. **Fond de caisse (FCFA)** : la monnaie présente dans le tiroir au départ.
3. Touchez **Ouvrir la caisse**.

> Si vous oubliez, la caisse s'ouvre toute seule (fond 0) à la première vente.

### Faire une vente

1. **Nouvelle vente**.
2. **Produits** : touchez chaque produit pour l'ajouter au ticket (ou **Rechercher un produit**). Ajustez les quantités dans le **Ticket**.
3. **Client** : laissez **Client comptoir (passage)** pour un client de passage, ou choisissez le client (maquis, bar…).
4. **Casiers vides rapportés par le client** : le nombre de casiers vides qu'il vous rend.
5. S'il manque des casiers vides, choisissez :
   - **Payer la consigne** : le client paie les casiers manquants (3 600 FCFA par casier par défaut), ajoutés au total ;
   - **Inscrire au compte** : les casiers manquants sont notés comme dus par le client (impossible pour un client comptoir).
6. **Paiement** : Espèces, MTN MoMo, Moov Money, Virement ou Crédit (crédit : seulement pour un client enregistré, dans la limite de son plafond).
   - Pour MoMo / Moov, saisissez le **N° de transaction** : il sert au rapprochement automatique.
7. Touchez **Valider la vente**. Le ticket est numéroté (ex. `C1-000231`) et le stock est mis à jour.
8. Pour imprimer : **Imprimer le dernier ticket** ou **PDF**.

> **Plafond dépassé** : la vente à crédit est refusée. Seul le gérant peut la forcer, avec un motif.
> **Erreur sur un ticket** : vous ne pouvez pas l'annuler vous-même ; prévenez le gérant.

### Consulter le solde d'un client

**Soldes clients** : ce que chaque client doit en argent (**Doit**), en **Emballages**, son **Crédit disponible** et son **État** (à jour, en retard, plafond dépassé). Lecture seule.

### Clôturer sa caisse (fin de vacation)

1. **Ma caisse** : vous voyez les **Ventes de la session** et les montants attendus (espèces, MTN MoMo, Moov Money, ventes à crédit).
2. Comptez le tiroir et saisissez **Espèces comptées (FCFA)**.
3. L'application calcule l'écart. **Au-delà de 5 000 FCFA d'écart, une justification est obligatoire.**
4. Validez la clôture. Le gérant est prévenu de tout écart et le propriétaire reçoit le rapport.
5. **Rapport PDF** : la fiche de clôture à imprimer ou partager.

---

<a id="magasinier"></a>
## Magasinier

Votre menu : **Stock**, **Réception**, **Inventaire**, **Casse**, **Mon compte**.

Vous ne voyez jamais les prix ni les quantités facturées : vous comptez **ce que vous voyez**, c'est ce qui rend le contrôle fiable.

### Consulter le stock

**Stock** : casiers **Pleins** et **Vides** par produit, le **Seuil** d'alerte et le **Statut** (normal, bas).

### Réceptionner une livraison fournisseur

1. **Réception**.
2. **Livraison** : choisissez le **Fournisseur**, saisissez le **N° bon de livraison**, l'**Immatriculation du camion**, et si présents le **N° commande** et le **N° facture**. Ajoutez une **Photo du document** (bon ou facture).
3. **Casiers reçus** : pour chaque produit, les **Casiers comptés** en déchargeant.
4. **Casiers vides rendus au chauffeur** : les vides que le camion repart avec.
5. **Commentaire** si besoin (casier abîmé, retard…), puis enregistrez.
6. Message : « Réception … enregistrée … En attente de validation par le gérant ». **Le stock ne bouge qu'après la validation du gérant.**

### Faire un inventaire (comptage à l'aveugle)

1. **Inventaire** : le stock théorique n'est pas affiché, c'est voulu.
2. Pour chaque produit, saisissez les **Pleins comptés** et les **Vides comptés**.
3. Touchez **Envoyer pour validation**. Le gérant compare avec le théorique et explique chaque écart.

> L'inventaire peut se faire hors ligne ; l'envoi part au retour du réseau. La validation, elle, est faite **par une autre personne** que celle qui a compté.

### Déclarer une casse

1. **Casse** : choisissez le **Produit**.
2. **Casiers pleins cassés** et/ou **Casiers vides cassés**, le **Motif** (déchargement, rangement, livraison…).
3. **Déclarer la casse** : le stock est mis à jour immédiatement.

---

<a id="gerant"></a>
## Gérant

Vous pilotez le dépôt au quotidien. Vous avez aussi accès à **Nouvelle vente**, **Approvisionnement** (réception) et **Inventaire**, qui fonctionnent comme pour le vendeur et le magasinier.

### Chaque matin : le tableau de bord

**Tableau de bord** : **Ventes du jour**, **Casiers pleins**, **Emballages vides**, **Créances clients**, la courbe **Chiffre d'affaires · 7 jours**, les **Dernières ventes**, les **Niveaux de stock** et la liste **À traiter aujourd'hui**.

### Valider les réceptions et les inventaires

1. **Validations** : réceptions et inventaires en attente.
2. **Réception** : comparez **Compté** et **Facturé** ; l'**Écart** est calculé. Touchez **Valider** : le stock est mis à jour. **Bon PDF** pour l'archive.
3. **Inventaire** : pour chaque produit en écart, choisissez le **Motif** — casse, perte / vol, erreur de saisie, offert, non justifié (obligatoire). La **Valeur des écarts** est calculée. Touchez **Valider** : le stock est ajusté. **Rapport PDF** pour l'archive.

> Vous ne pouvez pas valider un inventaire que vous avez compté vous-même.

### Suivre et valider les caisses

**Caisse** :

- **Sessions de caisse** : chaque caisse ouverte ou clôturée de l'équipe, son écart ; touchez **Valider la caisse** après contrôle. **Rapport PDF** par session.
- **Tickets récents** : pour annuler un ticket erroné, touchez **Annuler** et indiquez le motif. Le stock et le compte du client sont rétablis ; rien n'est effacé, l'annulation est tracée.

### Gérer les clients et le crédit

**Clients & crédits** : **Total des créances**, **Emballages dus**, **Clients à risque**.

- **Nouveau client** : nom, type (maquis, bar, hôtel…), quartier, téléphone, **Plafond de crédit (FCFA)**.
- **Encaisser un paiement** : un client vient régler sa dette ; montant, mode de paiement (référence pour MoMo / Moov).
- **Retour d'emballages** : un client rapporte des casiers vides qu'il devait.
- **Relancer (WhatsApp)** : envoie un rappel au client en retard.
- **Derniers mouvements** : l'historique du client.

### Stocks et seuils d'alerte

**Stocks & emballages** : pleins, vides au dépôt, prix de vente, valeur du stock. Touchez **Seuil** sur un produit pour fixer le nombre de casiers sous lequel vous êtes alerté.

### Alertes

**Alertes** : stock bas, écarts (caisse, inventaire, réception), plafond dépassé, activité hors horaires, opérations hors ligne rejetées, **demandes de nouveau code**… Touchez **Marquer lue** une fois traitée.

### Rapports

**Rapports** : chiffre d'affaires, marge brute, casiers vendus, pertes ; ventes par produit, modes de paiement, vendeurs, bilan des emballages, journal des pertes. **Exporter CSV** pour Excel.

### Utilisateurs : créer les comptes et réinitialiser un code

**Utilisateurs** :

1. **Nouveau compte** : prénom, nom, téléphone, **Rôle** (vendeur ou magasinier ; gérant si vous êtes propriétaire), **Équipe** (jour / soir). Un **Code provisoire (4 chiffres)** est proposé : gardez-le ou changez-le, puis **Créer**. Le code est envoyé par WhatsApp à la personne ; donnez-le-lui aussi de vive voix si besoin.
2. **Code perdu** : la ligne de la personne porte le badge **Code demandé**. Touchez **Réinitialiser le code** → **Réinitialiser** : le code provisoire est **2508**. Le code s'affiche : communiquez-le à la personne.
3. **Suspendre** / **Rétablir** : couper ou rendre l'accès d'un membre (départ, sanction…).

> Vous ne pouvez pas réinitialiser le code du propriétaire, ni le vôtre (le vôtre se change dans **Mon compte**).

### Appareils (caisses et tablettes)

Sur **chaque** téléphone ou tablette du dépôt :

1. Connectez-vous sur l'appareil, puis **Appareils** → **Enregistrer cet appareil**.
2. **Libellé** (ex. « Caisse 1 ») et **Préfixe des tickets** (1 à 4 caractères, ex. `C1`).
3. **Enregistrer**, puis reconnectez-vous sur cet appareil : les tickets porteront le préfixe.

Dans la liste : **Dernière synchro**, **Dernier ticket**, **Synchro** (opérations reçues), et la désactivation d'un appareil perdu ou volé (il ne peut plus se connecter ni envoyer d'opérations).

### Paramètres

**Paramètres** : informations du dépôt, consigne d'un casier, délai de retour des emballages, horaires des équipes, catalogue et prix, et **Alertes envoyées au propriétaire** (types d'alertes WhatsApp et destinataires).

---

<a id="proprietaire"></a>
## Propriétaire

Vous avez tous les droits du gérant sur vos dépôts, plus le contrôle. Votre menu : **Tableau de bord**, **Rapports**, **Validations**, **Alertes**, **Espace gérant**, **Paramètres**, **Utilisateurs**, **Interventions support**, **Journal d'audit**, **Mon compte**.

- **Plusieurs dépôts** : dans le tableau de bord et les rapports, le sélecteur **Dépôt** propose chacun de vos dépôts et **Tous mes dépôts** (vue consolidée). Pour travailler dans un autre dépôt, changez de dépôt depuis le menu.
- **Espace gérant** : tous les écrans opérationnels (vente, stocks, caisse, clients…), comme le gérant.
- **Validations** : vous pouvez valider les écarts importants (inventaire, caisse, réception).
- **Utilisateurs** : vous créez aussi les **gérants**, et vous réinitialisez le code de n'importe quel membre de votre dépôt, gérant compris (voir la partie Gérant).
- **Paramètres** : prix, consigne, seuils, horaires, et les **alertes WhatsApp** que vous recevez (cochez les types, dont « Code oublié », et indiquez les numéros destinataires).
- **Interventions support** : chaque fois que l'équipe DépôtPro est entrée dans votre dépôt pour aider : **Intervenant**, **En tant que** (quel utilisateur), **Motif**, **Début**, **Durée**, **Mode** (lecture seule ou écriture).
- **Journal d'audit** : qui a fait quoi, avec l'ancienne et la nouvelle valeur (prix modifié, ticket annulé, code réinitialisé…). Filtrez par **Action**.
- **Rapport journalier** : envoyé par WhatsApp chaque soir à l'heure réglée et à chaque clôture de caisse.

> **Votre propre code perdu** : touchez « Code oublié ? » ; c'est l'équipe DépôtPro qui vous donne un code provisoire.

---

<a id="support"></a>
## Support

Vous faites partie de l'équipe d'assistance DépôtPro. Vous aidez les utilisateurs sans connaître leur code, en ouvrant leur espace **« en tant que »** eux, uniquement sur les dépôts qui vous sont confiés.

1. **Compagnie** : choisissez la compagnie (recherche par nom). Seules celles dont un site vous est confié apparaissent.
2. **Site** : choisissez le site ; le bouton **Diagnostic** montre ses appareils, sa dernière synchronisation et ses utilisateurs.
3. **Utilisateur** : choisissez la personne (recherche par nom ou téléphone), puis **Se connecter en tant que** : saisissez le **Motif (obligatoire : n° de ticket ou explication)** et confirmez. Le fil en haut de page (1 › 2 › 3) permet de revenir à une étape.
4. Un **bandeau rouge** permanent rappelle « Vous êtes connecté en tant que … ». La session dure **30 minutes**, en **lecture seule** : vous voyez ce que voit l'utilisateur, sans pouvoir encaisser, valider ni modifier.
5. Touchez **Quitter** dans le bandeau pour revenir à votre compte.
6. **Mes interventions** : l'historique de vos sessions.

Toujours interdit pendant une intervention : changer un code ou un mot de passe, modifier les comptes et les rôles, ouvrir une autre intervention. Tout est tracé et visible par le propriétaire.

> **Code perdu d'un utilisateur** : ce n'est pas au Support de le réinitialiser. Orientez la personne vers **« Code oublié ? »** ; son gérant ou son propriétaire s'en charge (le Super-admin pour un propriétaire).

---

<a id="super-admin"></a>
## Super-admin

Vous administrez la plateforme, toutes compagnies confondues. Vous n'effectuez aucune opération de dépôt et vous **ne vous connectez jamais en tant qu'un client** : c'est le rôle du Support. Vous consultez les chiffres d'une compagnie ou d'un site (récapitulatif) et le diagnostic d'un site.

À la connexion, vous arrivez sur **Compagnies**. Tout ce qui concerne une compagnie part de sa ligne : un clic ouvre la compagnie et ses sites ; le menu **Actions** à droite propose **Sites**, **Récapitulatif**, **Abonnement**, **Ajouter un site**, **Suspendre / Réactiver**. Pour un site : ouvrez sa compagnie, puis le menu **Actions** du site (**Récapitulatif**, **Diagnostic**, **Suspendre**).

### Créer une compagnie (et son premier site)

1. **Compagnies** → **Nouvelle compagnie**.
2. **Compagnie** : raison sociale, pays, ville, quartier, adresse, IFU et RCCM (facultatifs).
3. **Responsable (propriétaire)** : prénom, nom, **Téléphone (identifiant de connexion)**, email (facultatif).
4. **Créer la compagnie** : la compagnie, son **premier site** (« Raison sociale - Quartier », renommable ensuite), le compte du propriétaire (code provisoire **2508**, envoyé par WhatsApp) et un abonnement d'essai sont créés ensemble.

> Un téléphone déjà inscrit est simplement rattaché comme propriétaire de la nouvelle compagnie.

**Ajouter un site** : menu **Actions** de la compagnie, dans la limite de son abonnement. **Suspendre** / **Réactiver** une compagnie ou un site : ses membres n'y ont plus accès tant qu'il est suspendu (une confirmation est demandée).

### Abonnements

Menu **Actions** de la compagnie → **Abonnement** : **Pack** (Essentiel, Contrôle, Premium), **Modules** (ceux du pack ou sur mesure), **Sites autorisés** (0 = sans limite), dates de **début** et de **fin**, **Statut** (essai, actif, suspendu). Rien n'est modifié avant **Enregistrer** ; la suspension demande une confirmation.

| Pack | Modules |
|---|---|
| Essentiel | Vente, stock, clients, caisse |
| Contrôle | + réception, inventaire, rapports, alertes |
| Premium | + WhatsApp, mobile money |

### Comptes plateforme et demandes de code

**Comptes plateforme** :

- **Demandes de nouveau code** (en haut, s'il y en a) : tous les comptes qui ont signalé un code perdu, en particulier les **propriétaires**. Touchez **Réinitialiser le code**, puis communiquez le code provisoire.
- **Nouveau compte** : un Support ou un Super-admin, avec un **mot de passe** provisoire (8 caractères minimum), à changer à la première connexion.
- **Mot de passe** : réinitialiser le mot de passe d'un membre de l'équipe. **Désactiver** / **Réactiver**.
- **Dépôts confiés** : pour chaque Support, **+ Confier un dépôt** ou retirer un dépôt (×).

### Autres écrans

- **Appareils** et **Synchronisation** : tous les appareils et les opérations reçues (rejets et conflits en tête).
- **Catalogue commun** : marques et formats proposés à toutes les compagnies (chaque site fixe ses prix). **Nouveau produit**, puis sur chaque ligne **Modifier** et **Désactiver / Réactiver** ; un même nom avec le même format est refusé.
- **Pays et indicatifs** : pays proposés dans les champs téléphone (indicatif, nombre de chiffres du numéro, exemple affiché). Ajoutez un pays avant d'y ouvrir un dépôt ; désactiver un pays le retire des listes sans bloquer les comptes existants. À la création d'un dépôt, choisissez son pays (sinon celui du téléphone du propriétaire).
- **Impersonations** : toutes les sessions « en tant que » ouvertes par le Support (consultation).
- **Journal d'audit** : global.
