# DépôtPro — Tutoriel par profil

Ce tutoriel explique, pas à pas, comment chaque utilisateur se sert de DépôtPro au quotidien. Commencez par la partie **« Pour tout le monde »**, puis lisez la partie de votre profil.

| Profil | Pour qui | Votre espace |
|---|---|---|
| [Caissier](#caissier) | Le caissier ou la caissière | Ventes, Ma caisse, Clients |
| [Magasinier](#magasinier) | L'agent qui reçoit, range et compte les casiers | Produits, Achats, Inventaire, Casse |
| [Gérant](#gerant) | Le responsable du dépôt sur place | Accueil, Ventes, Achats, Produits, Inventaire, Clients, Caisses, Rapports |
| [Propriétaire](#proprietaire) | Le patron, souvent à distance | Vue « Tous les sites » : Accueil, Rapports ; dans un site : menu du gérant |
| [Support](#support) | L'équipe d'assistance DépôtPro | Compagnie → site → utilisateur, « Se connecter en tant que » |
| [Super-admin](#super-admin) | L'équipe qui administre la plateforme | Compagnies, Produits, Appareils, Synchro ; Comptes, Pays, Interventions, Historique |

---

## Pour tout le monde

### 1. Se connecter

1. Ouvrez DépôtPro (l'adresse vous est donnée par votre responsable, ou l'icône installée sur votre téléphone).
2. **Téléphone ou Email** : choisissez l'onglet. En Téléphone, choisissez votre pays dans la liste (🇧🇯 +229 par défaut) puis tapez votre numéro sans l'indicatif, par exemple `97 00 00 03`.
3. **Code (4 chiffres)** : saisissez votre code personnel ; l'œil l'affiche ou le masque.
4. Touchez **Se connecter**. Vous arrivez directement dans l'espace de votre profil. Si l'identifiant ou le code est faux, le message « Identifiant ou code incorrect. » s'affiche dans la carte et disparaît dès que vous corrigez.

> **Maintenance** : pendant une mise à jour, la page « DépôtPro est en maintenance » s'affiche. Vos ventes faites hors ligne restent sur l'appareil ; touchez **Réessayer** quelques minutes plus tard. Une adresse inconnue affiche « Page introuvable », une page non prévue pour votre profil « Accès refusé » : **Aller à l'accueil** vous ramène à votre première page.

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
| Caissier, magasinier | Le gérant ou le propriétaire |
| Gérant | Le propriétaire |
| Propriétaire | L'équipe DépôtPro (Super-admin) |

Dès la réinitialisation, l'ancien code ne fonctionne plus nulle part, même hors ligne.

### 4. Changer votre code

**Menu profil** (avatar en bas du menu) → **Mon compte** → carte **Mon code** : saisissez le code actuel, le nouveau, la confirmation, puis **Modifier**.

### 5. Durée de session

Une session dure **4 heures** à partir de la connexion (environ une vacation). Ensuite, l'application vous ramène à l'écran de connexion : retapez votre code. Les ventes faites hors ligne ne sont jamais perdues, elles partent après la reconnexion.

### 6. Rouvrir l'application et travailler sans réseau

- Quand vous rouvrez l'application, un **pavé numérique** s'affiche : tapez votre code à 4 chiffres pour la déverrouiller. Cela fonctionne **sans réseau**.
- **Hors ligne**, la vente, la réception, l'inventaire et la casse restent possibles : l'opération est gardée sur l'appareil (message « Hors ligne : … enregistrée sur l'appareil ») et envoyée automatiquement au retour du réseau.
- Après 3 codes faux, ou pour changer d'utilisateur, touchez **Se reconnecter** (le réseau est alors nécessaire).

### 7. Installer DépôtPro sur le téléphone ou la tablette

**Menu profil** → **Mon compte** → carte **Installer DépôtPro sur cet appareil** → **Installer**. Une icône DépôtPro apparaît sur l'écran d'accueil ; l'application s'ouvre alors comme une application normale, même sans réseau.

### 8. Le menu et le menu profil

Le menu latéral ne garde que le travail courant : un mot par entrée, sans titre de section. En bas, le bloc **profil** (avatar, nom, rôle) ouvre le **menu profil** : **Mon compte**, puis selon votre rôle **Utilisateurs**, **Appareils**, **Paramètres** (gérant et plus), **Ma compagnie** et **Aide du support** (propriétaire), **Historique** (propriétaire, directeur), les entrées de l'équipe DépôtPro (Super-admin), et **Se déconnecter**. Le panneau se ferme au clic ailleurs ou avec Échap.

Sur ordinateur, le bouton rond au bord du menu le réduit aux icônes ; le choix est retenu au rechargement. Sur téléphone, le menu s'ouvre par **☰** et se ferme en touchant à côté.

---

<a id="caissier"></a>
<a id="vendeur"></a>
## Caissier

Votre menu : **Ventes** (liste des ventes, bouton **Nouvelle vente**), **Ma caisse**, **Clients**. Le compte et les réglages sont dans le **menu profil** (avatar en bas du menu).

### Ouvrir sa caisse (début de vacation)

1. **Ma caisse** → **Ouvrir ma caisse**.
2. **Fond de caisse (FCFA)** : la monnaie présente dans le tiroir au départ.
3. Touchez **Ouvrir ma caisse** (0 est accepté).

> Sans caisse ouverte, vous ne pouvez pas vendre : l'écran **Ventes** vous propose de l'ouvrir. Hors ligne, la vente reste possible et le gérant est prévenu.

### Faire une vente

1. **Ventes** → **Nouvelle vente**.
2. **Produits** : touchez chaque produit pour l'ajouter au ticket (ou **Rechercher un produit**). Ajustez les quantités dans le **Ticket**.
3. **Client** : laissez **Client comptoir (passage)** pour un client de passage, ou choisissez le client (maquis, bar…).
4. **Casiers vides rapportés par le client** : le nombre de casiers vides qu'il vous rend.
5. S'il manque des casiers vides, choisissez :
   - **Payer la consigne** : le client paie les casiers manquants (3 600 FCFA par casier par défaut), ajoutés au total ;
   - **Inscrire au compte** : les casiers manquants sont notés comme dus par le client (impossible pour un client comptoir).
6. **Paiement** : Espèces, MTN MoMo, Moov Money ou À crédit (crédit : seulement pour un client enregistré, dans la limite de son plafond).
   - Pour MoMo / Moov, saisissez le **N° de transaction** : il sert au rapprochement automatique.
7. Touchez **Valider la vente**. Le ticket est numéroté (ex. `C1-000231`) et le stock est mis à jour.
8. Pour imprimer : **Imprimer le dernier ticket** ou **PDF**.

> **Plafond dépassé** : la vente à crédit est refusée. Seul le gérant peut la forcer, avec un motif.
> **Erreur sur un ticket** : vous ne pouvez pas l'annuler vous-même ; prévenez le gérant.

### Consulter le solde d'un client

**Clients** : ce que chaque client doit (**Doit**), la part de son plafond utilisée et son **État** (Plafond dépassé, Proche du plafond, À jour, Ne doit rien). Touchez un client pour **encaisser un paiement** (votre caisse doit être ouverte ; jamais plus que ce qu'il doit). **Nouveau client** : nom, téléphone, type (dont **Autre**, avec une précision), quartier ; il n'a pas de crédit tant que le gérant n'a pas fixé son plafond. Un téléphone déjà enregistré est refusé (« Ce client existe déjà »).

### Clôturer sa caisse (fin de vacation)

1. **Ma caisse** : vous voyez les montants attendus (**Espèces attendues** fond compris, MTN MoMo, Moov Money, à crédit) et **Ma journée**.
2. Comptez le tiroir et saisissez **Espèces comptées (FCFA)**.
3. L'application affiche **Compte juste**, **Il manque** ou **Il y a en trop**. **S'il y a un écart, expliquez-le** (5 caractères minimum).
4. Touchez **Clôturer ma caisse**. Le gérant est prévenu de tout écart et le propriétaire reçoit le rapport.
5. **Imprimer le résumé** : la fiche de clôture à imprimer ou partager.

---

<a id="magasinier"></a>
## Magasinier

Votre menu : **Produits**, **Achats**, **Inventaire**, **Casse**. Le compte est dans le **menu profil**.

Vous ne voyez jamais les prix ni les quantités facturées : vous comptez **ce que vous voyez**, c'est ce qui rend le contrôle fiable.

### Consulter le catalogue

**Produits** : le catalogue du site (produit, catégorie, format, casier consigné). Les quantités en stock et les prix ne sont pas affichés : vous comptez à l'aveugle lors des achats et des inventaires.

### Réceptionner une livraison fournisseur

1. **Achats** → **Nouvel achat**.
2. **Livraison** : choisissez le **Fournisseur**, saisissez le **N° bon de livraison**, l'**Immatriculation du camion**, et si présents le **N° commande** et le **N° facture**. Ajoutez une **Photo du document** (bon ou facture).
3. **Casiers reçus** : pour chaque produit, les **Casiers comptés** en déchargeant.
4. **Casiers vides rendus au chauffeur** : les vides que le camion repart avec.
5. **Commentaire** si besoin (casier abîmé, retard…), puis enregistrez.
6. Message : « Réception … enregistrée … En attente de validation par le gérant ». **Le stock ne bouge qu'après la validation du gérant.**

### Faire un inventaire (comptage à l'aveugle)

1. **Inventaire** → **Nouvel inventaire**. Choisissez **Inventaire complet** (tous les produits du site) ou **Inventaire partiel** (une ou plusieurs catégories), et la zone si votre dépôt en a. Touchez **Commencer le comptage**.
2. Pour chaque produit, saisissez les **Pleins** et les **Vides** (− et +, ou au clavier). Le stock attendu n'est pas affiché, c'est voulu. L'heure de chaque ligne est gardée : on peut compter pendant que le dépôt vend.
3. Touchez **Envoyer pour validation**. S'il reste des produits non comptés, l'écran les liste : **Les compter**, ou **Il n'y en a pas : envoyer** (comptés à 0).
4. Si le gérant vous renvoie des lignes, l'inventaire apparaît dans **À recompter** : touchez **Recompter**, comptez à nouveau ces produits seulement, puis **Envoyer le recomptage**.

> L'inventaire peut se faire hors ligne ; l'envoi part au retour du réseau. La validation, elle, est faite **par une autre personne** que celle qui a compté.

### Déclarer une casse

1. **Casse** : choisissez le **Produit**.
2. **Casiers pleins cassés** et/ou **Casiers vides cassés**, le **Motif** (déchargement, rangement, livraison…).
3. **Déclarer la casse** : le stock est mis à jour immédiatement.

---

<a id="gerant"></a>
## Gérant

Vous pilotez le dépôt au quotidien. Votre menu : **Accueil**, **Ventes**, **Achats**, **Produits**, **Inventaire**, **Clients**, **Caisses**, **Rapports**. Les comptes et réglages sont dans le **menu profil** : **Mon compte**, **Utilisateurs**, **Appareils**, **Paramètres**. Vous avez aussi accès aux écrans du caissier et du magasinier (vente, achats, inventaire), qui fonctionnent de la même façon.

### Chaque matin : l'accueil

**Accueil** : « Bonjour » avec le site et la date, les boutons **Nouvel achat** et **Nouvelle vente**, quatre cartes à toucher — **Ventes du jour**, **Casiers pleins** (valeur d'achat), **Les clients doivent**, **Vous devez aux fournisseurs** — puis **À traiter** (achats et inventaires à valider, produits en stock bas, clients au-delà du plafond : chaque ligne ouvre la bonne page), les **Ventes des 7 derniers jours** et les 5 **Dernières ventes**.

### Valider les réceptions et les inventaires

1. **Achats** (filtre **À valider**) et **Inventaire** (badge **N à valider**) : les réceptions et inventaires en attente.
2. **Achats** → détail de l'achat : comparez **Compté** et **Facturé** ; l'**Écart** est calculé. Touchez **Valider** : le stock est mis à jour. **Bon PDF** pour l'archive.
3. **Inventaire** → détail : pour chaque ligne, **Compté à HH:MM**, **Attendu à HH:MM** (le stock de cette heure-là : les ventes faites ensuite ne créent pas d'écart) et l'**Écart**. Pour chaque écart, choisissez le **Motif** — casse, perte / vol, erreur de saisie, offert, non justifié — ou cochez **À recompter** si le chiffre vous semble faux (**Envoyer en recomptage**). Touchez **Valider l'inventaire** : le stock est ajusté. **Rapport PDF** pour l'archive.

> Vous ne pouvez pas valider un inventaire que vous avez compté vous-même. Seul le propriétaire peut valider son propre comptage (marqué « compté et validé par la même personne »).

### Suivre et valider les caisses

**Caisses** :

- Cartes **Espèces encaissées**, **Mobile money**, **À crédit**, **Écarts de caisse**, puis les caisses du jour (ouverte à, état, espèces attendues, écart). Touchez une caisse pour voir l'explication du caissier ; **Valider** une caisse clôturée après contrôle ; **Imprimer** sa fiche.
- **Encaissé hors caisse** : ce que vous (ou le propriétaire) avez encaissé sans caisse aujourd'hui, par personne et par mode. Pour annuler un ticket erroné : **Ventes** → la vente → **Annuler la vente** (motif obligatoire).

### Gérer les clients et le crédit

**Clients** : cartes **Tous**, **Doivent**, **Plafond dépassé** (nombre et total dû), jauge du plafond par client.

- **Nouveau client** : nom, téléphone, type (maquis, bar, hôtel… ou **Autre** avec une précision), quartier, **Plafond de crédit (FCFA)**. Un téléphone déjà enregistré est refusé.
- **Encaisser un paiement** : un client vient régler sa dette ; montant, mode de paiement (référence pour MoMo / Moov).
- **Plafond de crédit** : modifiable dans le détail du client, par le gérant seulement. Les casiers vides rapportés se saisissent dans une vente (vides en trop = retour de casiers).
- **Relancer (WhatsApp)** : envoie un rappel au client en retard.
- Les clients créés par un caissier arrivent avec un plafond à 0 : fixez-le dans leur fiche.

### Stocks et seuils d'alerte

**Produits** → **État du stock** : cartes **Tous**, **Stock suffisant**, **Stock bas**, **Rupture** ; pleins, vides, seuil, prix d'achat et de vente, statut, valeur d'achat en pied de tableau. Touchez un produit pour changer ses **prix** et son **seuil d'alerte** (les nouveaux prix s'appliquent aux prochaines ventes et aux prochains achats de ce site). **Nouveau produit** ajoute un produit au catalogue ; l'onglet **Mouvements** montre le journal (ventes, achats, inventaires, casse, retours de vides).

### Alertes

La **cloche** en haut de l'écran : stock bas, écarts (caisse, inventaire, réception), plafond dépassé, activité hors horaires, opérations hors ligne rejetées, **demandes de nouveau code**… Touchez **Marquer lue** une fois traitée.

### Rapports

**Rapports** : choisissez **Aujourd'hui**, **7 derniers jours** ou **Ce mois**. Cartes **Chiffre d'affaires** (casiers vendus), **Marge brute** (% du chiffre d'affaires), **Les clients doivent**, **Pertes (casse, écarts)** ; ventes par heure, par jour ou par semaine ; **Modes de paiement** (montant et part) ; **Ventes par produit** (casiers, chiffre d'affaires, marge, taux, total) ; **Pertes et écarts d'inventaire** (inventaire, produit, casiers, valeur, motif, validé par). **Exporter** : fichier CSV qui s'ouvre dans Excel.

### Utilisateurs : créer les comptes et réinitialiser un code

**Menu profil** → **Utilisateurs** :

1. **Nouveau compte** : prénom, nom, téléphone, **Rôle** (caissier ou magasinier ; gérant si vous êtes propriétaire), **Équipe** (jour / soir). Un **Code provisoire (4 chiffres)** est proposé : gardez-le ou changez-le, puis **Créer**. Le code est envoyé par WhatsApp à la personne ; donnez-le-lui aussi de vive voix si besoin.
2. **Code perdu** : la ligne de la personne porte le badge **Code demandé**. Touchez **Réinitialiser le code** → **Réinitialiser** : le code provisoire est **2508**. Le code s'affiche : communiquez-le à la personne.
3. **Suspendre** / **Rétablir** : couper ou rendre l'accès d'un membre (départ, sanction…).

> Vous ne pouvez pas réinitialiser le code du propriétaire, ni le vôtre (le vôtre se change dans **Mon compte**).

### Appareils (caisses et tablettes)

**Menu profil** → **Appareils**. Sur **chaque** téléphone ou tablette du dépôt :

1. Connectez-vous sur l'appareil, puis **Appareils** → **Enregistrer cet appareil**.
2. **Libellé** (ex. « Caisse 1 ») et **Préfixe des tickets** (1 à 4 caractères, ex. `C1`).
3. **Enregistrer**, puis reconnectez-vous sur cet appareil : les tickets porteront le préfixe.

Dans la liste : **Dernière synchro**, **Dernier ticket**, **Synchro** (opérations reçues), et la désactivation d'un appareil perdu ou volé (il ne peut plus se connecter ni envoyer d'opérations).

### Paramètres

**Menu profil** → **Paramètres**, quatre onglets et un seul bouton **Enregistrer** : **Site** (nom, ville et quartier, téléphone, N° IFU ; heures d'ouverture et de fermeture : une vente en dehors déclenche une alerte), **Paiements** (modes proposés à la vente — les espèces toujours — et fond de caisse habituel proposé au caissier), **Crédit et consigne** (bloquer ou non la vente au-delà du plafond, délai de relance, consigne d'un casier), **Alertes** (types d'alertes WhatsApp, numéros du propriétaire et du gérant, heure du résumé). Les prix se changent dans **Produits**.

---

<a id="proprietaire"></a>
## Propriétaire

Vous avez tous les droits du gérant sur vos dépôts, plus le contrôle.

- En vue **Tous les sites** : votre menu est **Accueil**, **Rapports**.
- Une fois entré dans un site : vous retrouvez le menu du gérant (**Accueil**, **Ventes**, **Achats**, **Produits**, **Inventaire**, **Clients**, **Caisses**, **Rapports**).
- **Menu profil** : **Mon compte**, **Utilisateurs**, **Appareils**, **Paramètres**, **Ma compagnie**, **Aide du support**, **Historique** (le directeur n'a ni Ma compagnie ni Aide du support).

- **Plusieurs dépôts** : le bloc du site en haut du menu permet d'entrer dans un site ou de revenir à la vue **Tous les sites**. L'accueil et les rapports présentent la vue consolidée de vos dépôts.
- **Dans un site** : tous les écrans opérationnels (ventes, achats, produits, inventaire, clients, caisses, rapports), comme le gérant.
- **Achats** et **Inventaire** : vous pouvez valider les écarts importants (réception, inventaire, caisse).
- **Utilisateurs** : vous créez aussi les **gérants**, et vous réinitialisez le code de n'importe quel membre de votre dépôt, gérant compris (voir la partie Gérant).
- **Paramètres** : prix, consigne, seuils, horaires, et les **alertes WhatsApp** que vous recevez (cochez les types, dont « Code oublié », et indiquez les numéros destinataires).
- **Aide du support** (menu profil) : chaque fois que l'équipe DépôtPro est entrée dans votre dépôt pour aider : **Intervenant**, **En tant que** (quel utilisateur), **Motif**, **Début**, **Durée**, **Mode** (lecture seule ou écriture).
- **Historique** (menu profil) : qui a fait quoi, avec l'ancienne et la nouvelle valeur (prix modifié, ticket annulé, code réinitialisé…). Filtrez par **Action**.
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
6. **Interventions** : l'historique de vos sessions.

Toujours interdit pendant une intervention : changer un code ou un mot de passe, modifier les comptes et les rôles, ouvrir une autre intervention. Tout est tracé et visible par le propriétaire.

> **Code perdu d'un utilisateur** : ce n'est pas au Support de le réinitialiser. Orientez la personne vers **« Code oublié ? »** ; son gérant ou son propriétaire s'en charge (le Super-admin pour un propriétaire).

---

<a id="super-admin"></a>
## Super-admin

Vous administrez la plateforme, toutes compagnies confondues. Vous n'effectuez aucune opération de dépôt et vous **ne vous connectez jamais en tant qu'un client** : c'est le rôle du Support. Vous consultez les chiffres d'une compagnie ou d'un site (récapitulatif) et le diagnostic d'un site.

Menu : **Compagnies**, **Produits**, **Appareils**, **Synchro**. Menu profil : **Comptes**, **Pays**, **Interventions**, **Historique**, **Mon compte**. À la connexion, vous arrivez sur **Compagnies**. Tout ce qui concerne une compagnie part de sa ligne : un clic ouvre la compagnie et ses sites ; le menu **Actions** à droite propose **Sites**, **Récapitulatif**, **Abonnement**, **Ajouter un site**, **Suspendre / Réactiver**. Pour un site : ouvrez sa compagnie, puis le menu **Actions** du site (**Récapitulatif**, **Diagnostic**, **Suspendre**).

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

### Comptes et demandes de code

**Comptes** (menu profil) :

- **Demandes de nouveau code** (en haut, s'il y en a) : tous les comptes qui ont signalé un code perdu, en particulier les **propriétaires**. Touchez **Réinitialiser le code**, puis communiquez le code provisoire.
- **Nouveau compte** : un Support ou un Super-admin, avec un **mot de passe** provisoire (8 caractères minimum), à changer à la première connexion.
- **Mot de passe** : réinitialiser le mot de passe d'un membre de l'équipe. **Désactiver** / **Réactiver**.
- **Dépôts confiés** : pour chaque Support, **+ Confier un dépôt** ou retirer un dépôt (×).

### Autres écrans

- **Appareils** et **Synchro** : tous les appareils et les opérations reçues (rejets et conflits en tête).
- **Produits** (catalogue commun) : marques et formats proposés à toutes les compagnies (chaque site fixe ses prix). **Nouveau produit**, puis sur chaque ligne **Modifier** et **Désactiver / Réactiver** ; un même nom avec le même format est refusé.
- **Pays** (menu profil) : pays proposés dans les champs téléphone (indicatif, nombre de chiffres du numéro, exemple affiché). Ajoutez un pays avant d'y ouvrir un dépôt ; désactiver un pays le retire des listes sans bloquer les comptes existants. À la création d'un dépôt, choisissez son pays (sinon celui du téléphone du propriétaire).
- **Interventions** (menu profil) : toutes les sessions « en tant que » ouvertes par le Support (consultation).
- **Historique** (menu profil) : global.
