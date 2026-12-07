# Pages HTML de référence de DépôtPro

Pages **statiques** (HTML, CSS, JavaScript, aucune installation) qui montrent les écrans retenus dans `docs/ameliorations.md`. Elles servent de référence pour la PWA (`frontend/`). Les données (produits, clients, ventes) sont des exemples réalistes, à remplacer par les appels à l'API.

Ouvrir `index.html` dans un navigateur (double-clic suffit). Les pages sont en **conditions réelles** : aucune mention de maquette à l'écran. Le dépôt actif est dans le menu latéral (nom, compagnie, changement de site) et son nom est rappelé en texte dans la barre du haut.

Le profil est celui de la personne connectée. Pour consulter une page avec un autre profil, le sommaire donne un lien par profil ; on peut aussi ajouter à l'adresse `?profil=caissier`, `?profil=magasinier` ou `?profil=gerant` (le choix est retenu pour les pages suivantes). Le menu et les droits s'adaptent.

> Le dossier `template/` à la racine du projet est l'**ancienne** maquette de démonstration (avant les décisions de décembre 2026). Celui-ci la remplace pour les nouveaux écrans.

## Arborescence

Toutes les pages HTML sont **dans ce même dossier**, à plat. Seuls les styles et les scripts communs sont rangés dans `assets/`.

```
docs/template/
├── index.html              Sommaire de toutes les pages (faites et à venir)
├── LISEZMOI.md
├── modele.html             Page vide avec menu, à copier pour une nouvelle page
├── connexion.html          Connexion (page centrée, sans menu)    ✅
├── maintenance.html        Maintenance (encadré centré)           ✅
├── erreur.html             Erreur 403 / 404 / 500 (?code=)        ✅
├── accueil.html            Accueil du gérant                      ✅
├── ventes.html             Ventes : liste                         ✅
├── nouvelle-vente.html     Ventes : saisie plein écran            ✅
├── achats.html             Achats : liste et validation           ✅
├── nouvel-achat.html       Achats : saisie plein écran            ✅
├── inventaire.html         Inventaire : liste, validation, recomptage ✅
├── nouvel-inventaire.html  Inventaire : comptage plein écran      ✅
├── produits.html           Produits : stock, prix, mouvements     ✅
├── categories.html         Catégories : liste, renommer, nouvelle catégorie ✅
├── fournisseurs.html       Fournisseurs : dette, fiche, règlement ✅
├── clients.html            Clients : dettes, plafond, encaissement ✅
├── caisse.html             Ma caisse (caissier) / Caisses (gérant) ✅
├── rapports.html           Rapports du gérant                     ✅
├── parametres.html         Paramètres (menu profil du gérant)     ✅
└── assets/
    ├── css/depotpro.css    Styles communs (couleurs, menu, listes, panneaux, écrans de saisie)
    ├── js/depotpro.js      Commun : icônes, données fictives, menu (point 12), menu profil (point 5), profils
    ├── js/saisie.js        Briques des écrans de saisie : tuiles produits, quantités, étapes, recherche avec liste (combo), choix dans un panneau
    ├── js/ventes.js        Script des pages ventes
    ├── js/achats.js        Script des pages achats
    ├── js/pages.js         Script des pages accueil, produits, clients, caisse, rapports, paramètres, connexion
    ├── js/inventaire.js    Script des pages inventaire
    └── img/                Images (logos, illustrations)
```

Pages à venir, même dossier : `choisir-site.html`, `casse.html`, `fournisseurs.html`, `mon-compte.html`, `utilisateurs.html`, `appareils.html`, puis les pages de l'équipe DépôtPro (`admin-*.html`, `support-*.html`).

**Implémentation dans la PWA** : suivre le point 22 de `docs/ameliorations.md` (lots, correspondance maquette → route, contrôle).

## Règles

- **Toutes les pages HTML à la racine de `docs/template/`**, pas de sous-dossier de pages. Nom en français, en minuscules avec des tirets, comme l'URL de la PWA : la liste porte le nom de la rubrique (`ventes.html`), la saisie commence par `nouvel-` / `nouvelle-` (`nouvelle-vente.html`).
- Les pages avec menu partent de `modele.html`. Les écrans de saisie plein écran (sans menu) partent de `nouvelle-vente.html`.
- **Mots simples** (point 12) : un mot par entrée de menu ; « produit », jamais « article ».
- Les données de démonstration sont dans `assets/js/depotpro.js` ; ne pas en mettre dans les pages.
- Pas de marque, de logo ni de texte repris d'un autre logiciel : seulement l'organisation des écrans.
- Ajouter chaque nouvelle page au sommaire (`index.html`) et à l'arborescence ci-dessus. Pour qu'une entrée du menu ouvre la page, l'ajouter à `PAGES` dans `depotpro.js`.

## Ce que montrent les pages Achat et Vente

Inspirées des captures de `docs/achat-vente/` (liste avec cartes de statut, bouton en haut à droite, saisie plein écran avec aperçu en direct, création dans un panneau latéral), simplifiées pour un comptoir :

- **Ventes · liste** : cartes Toutes / Payées / À crédit / Annulées qui filtrent, recherche, détail dans un panneau, annulation avec motif (gérant). Le caissier ne voit que ses ventes et l'état de sa caisse.
- **Nouvelle vente** : 1. client : champ de recherche à la manière de Select2 (liste sous le champ dès 3 caractères du nom ou du téléphone, sans montant ; si rien n'est trouvé, « Ajouter un client » ou le bouton (+) ouvre le panneau de création, pré-rempli et avec contrôle des doublons ; sans client choisi, c'est une vente au comptoir) et tuiles produits, ticket en direct à droite (vides rendus, consigne à payer ou au compte) ; 2. paiement sur une seule page : une ligne par mode (espèces, MTN, Moov, à crédit) avec son montant ; le client paie d'une seule façon = une ligne remplie, il partage = plusieurs lignes ; « Le reste » complète une ligne ; seules les espèces peuvent dépasser (monnaie à rendre) ; référence obligatoire pour MTN et Moov, plafond vérifié pour le crédit ; 3. ticket à imprimer ou à envoyer par WhatsApp. Le caissier doit ouvrir sa caisse en saisissant son fond ; le gérant vend sans caisse (point 11).
- **Achats · liste** : « À valider » remplace la page Validations ; le gérant compare compté et facturé, voit l'écart et valide. Le magasinier ne voit ni montants ni quantités facturées.
- **Nouvel achat** : fournisseur (même champ de recherche que le client de la vente ; le magasinier ne peut pas en créer), n° et photo du bon, tuiles produits, vides rendus au chauffeur, bon d'achat en direct. Gérant : prix d'achat modifiables, consigne, puis règlement sur une seule page (une ligne par mode : espèces, MTN MoMo, Moov Money, virement ; ce qui n'est pas payé reste dû au fournisseur) et achat validé tout de suite. Magasinier : comptage à l'aveugle envoyé au gérant. Le bouton (+) des produits ouvre « Nouveau produit » (voir plus bas).
- Sur téléphone, le ticket ou le bon s'ouvre par un bouton de la barre du bas ; le brouillon est gardé sur l'appareil.

## En-tête et catégories des écrans de saisie

- **En-tête** : la croix pour fermer, le nom du dépôt, et les étapes à droite (masquées sur téléphone). Le titre de l'écran (« Nouvelle vente », « Nouvel achat ») et « Brouillon gardé sur l'appareil » sont dans la page, juste au-dessus de la première section (Client ou Fournisseur).
- **Catégories** : une seule ligne qui défile au doigt. « Tous » reste fixé à gauche, la catégorie choisie reste visible, un dégradé à droite signale la suite. Quand tout ne tient pas (cas courant sur téléphone), un bouton ☰ « Catégories » ouvre la liste complète avec le nombre de produits. Seules les catégories qui ont des produits sur le site apparaissent.

## Paniers en attente (vente)

Le bouton « Mettre en attente » (barre du bas de `nouvelle-vente.html`) range le panier et repart sur une vente vide ; la pastille « En attente (n) » de l'en-tête ouvre la liste pour **reprendre** ou supprimer un panier. Reprendre pendant qu'une vente est en cours met celle-ci en attente. Au plus 5 paniers, avant le paiement seulement, gardés sur l'appareil. `caisse.html` : le caissier est prévenu (et les paniers sont supprimés à la clôture) ; le gérant voit le journal « Paniers mis de côté » sur la page Caisses. Voir le point 26 de `docs/ameliorations.md`.

## Sous-menus du menu latéral

Trois blocs ont un sous-menu, sur le modèle d'un menu à flèche : **Ventes** (Ventes, Clients), **Achats** (Achats, Fournisseurs) et **Produits** (Produits, Catégories) ; libellés d'un seul mot et sans icône. Un clic sur la ligne du bloc l'ouvre ou le ferme (flèche › fermé, ⌄ ouvert) ; il s'ouvre d'office quand la page courante en fait partie, et le choix est retenu. La page active est surlignée avec une barre verte à gauche. Menu réduit : seule l'icône reste et un clic ouvre la première page du bloc. Le caissier a le bloc Ventes (ventes et clients) ; le magasinier garde ses entrées simples (pas de fournisseurs ni de catégories). Définition : `MENU` dans `assets/js/depotpro.js` (5e valeur = sous-menu), styles `.nl-grp`, `.nl-sub`, `.nl-c`.

## Menu latéral réductible

Sur ordinateur, le bouton rond au bord du menu (« « ») le réduit aux icônes ; le même bouton (« » ») l'agrandit. Le choix est retenu d'une page à l'autre (`dp-nav-mini` sur l'appareil). En mode réduit : le libellé s'affiche au survol, les compteurs deviennent une pastille orange, le menu du profil s'ouvre par-dessus la page. Sur téléphone, le bouton est masqué : le menu s'ouvre en entier avec ☰. Repris de l'ancienne maquette `template/`.

## Inventaire (point 21)

- **Liste** (`inventaire.html`) : cartes « À valider », « À recompter », « Validés », « Tous ». Le gérant voit le nombre d'écarts et leur valeur ; le magasinier ne voit ni le stock attendu ni les écarts, seulement ses comptages et les lignes à recompter.
- **Validation** (panneau) : seulement les lignes en écart (les autres sur demande). Pour chaque ligne : compté et attendu **à l'heure du comptage**, ventes faites depuis (sans effet sur l'écart), écart en pleins et vides, valeur. Un motif par écart, ou « À recompter ». Celui qui a compté ne peut pas valider (sauf le propriétaire, point 19).
- **Nouvel inventaire** (`nouvel-inventaire.html`) : 1. périmètre (complet ou partiel par catégories, zone facultative) ; 2. comptage à l'aveugle, pleins et vides, heure par ligne, filtres « À compter / Comptés / Tous », feuille de comptage ; avant l'envoi, la liste des produits non comptés (les compter, ou « Il n'y en a pas » = 0) ; 3. envoyé pour validation.
- **Recomptage** : `nouvel-inventaire.html?recompter=I-000012`, seulement les lignes renvoyées par le validateur.

## Nouveau produit (vente et achat)

- Bouton (+) à droite de la recherche des produits ; si la recherche ne trouve rien, « Créer le produit « … » » sur toute la ligne.
- Le panneau affiche directement les champs : nom (pré-rempli), format, catégorie (ou « + Nouvelle catégorie… »), prix d'achat et de vente, casier consigné. Erreurs dans le panneau. « Créer et ajouter » met le produit dans la vente ou l'achat.
- Caissier et magasinier : pas de bouton ; « Demandez au gérant de l'ajouter au catalogue ».
- Code commun : `DP.S.newProduct()` dans `saisie.js` (aussi utilisé par `produits.html`).
