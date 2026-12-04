# DépôtPro — Guide de démarrage des fonctionnalités

Ce guide décrit **dans quel ordre** mettre en service un dépôt dans DépôtPro, puis comment démarrer chaque fonctionnalité. Pour le détail des écrans de chaque profil, voir le [tutoriel par profil](tutoriel-par-profil.md).

---

## Vue d'ensemble

DépôtPro gère un dépôt de boissons de bout en bout :

| Fonctionnalité | Ce qu'elle apporte | Qui s'en sert |
|---|---|---|
| **Comptes et codes** | Un code personnel à 4 chiffres par utilisateur : chaque opération est attribuée | Tout le monde |
| **Vente** | Ticket, consigne des casiers, espèces / MTN MoMo / Moov Money / crédit | Vendeur, gérant |
| **Caisse** | Ouverture, clôture, écart calculé par le système | Vendeur, gérant |
| **Stock plein et vides** | Deux stocks suivis séparément, journal de chaque mouvement | Magasinier, gérant |
| **Réception fournisseur** | Comptage à l'aveugle, écart avec le facturé | Magasinier → gérant |
| **Inventaire** | Comptage à l'aveugle, écarts motivés et valorisés | Magasinier → gérant |
| **Casse** | Déclaration immédiate, comptée dans les pertes | Magasinier |
| **Clients et crédits** | Dette en argent et en casiers, plafond, relances WhatsApp | Gérant (vendeur en lecture) |
| **Alertes** | Écarts, stock bas, plafond, hors horaires, code oublié… dans l'appli et par WhatsApp | Gérant, propriétaire |
| **Rapports** | CA, marge, pertes, emballages, vendeurs, export CSV ; vue multi-dépôts | Gérant, propriétaire |
| **Hors ligne** | Vente, réception, inventaire et casse sans réseau ; envoi automatique ensuite | Tout le monde sur le terrain |
| **Assistance** | L'équipe DépôtPro ouvre votre espace en lecture seule, avec motif et traçabilité | Support, propriétaire (contrôle) |

---

## Étape 1 — Créer le dépôt (équipe DépôtPro)

Le **Super-admin** :

1. **Dépôts** → **Nouveau dépôt** : nom, ville, téléphone, consigne d'un casier (3 600 FCFA par défaut).
2. Renseigne le **propriétaire** : nom, téléphone, **code provisoire à 4 chiffres** (proposé automatiquement).
3. **Créer** : le dépôt, le compte propriétaire et un **abonnement d'essai** sont créés. Le propriétaire reçoit son code provisoire par WhatsApp.
4. **Abonnements** : choisit le pack (Essentiel, Contrôle, Premium) une fois l'essai terminé.
5. **Comptes plateforme** → confie le dépôt à un **Support** pour l'assistance.

---

## Étape 2 — Première connexion du propriétaire

1. Le propriétaire se connecte avec son téléphone et le code provisoire.
2. L'application lui fait **choisir son code personnel** (4 chiffres, ni `0000` ni `1234`).
3. Il arrive sur son **Tableau de bord**.

---

## Étape 3 — Paramétrer le dépôt (propriétaire ou gérant)

**Paramètres** :

1. **Informations** : nom, ville, téléphone, IFU, RCCM (repris sur les tickets et bons).
2. **Consigne et équipes** :
   - **Consigne d'un casier (FCFA)** ;
   - **Délai de retour des emballages (jours)** accordé aux clients ;
   - **Horaires des équipes** (ex. jour `07:00-19:00`, soir `19:00-23:30`) : une vente hors de ces horaires déclenche une alerte.
3. **Catalogue & prix** : les produits du **catalogue commun** sont déjà proposés ; fixez le **prix de vente** et le **prix d'achat** de chacun. Ajoutez les produits propres au dépôt si besoin. Chaque changement de prix est historisé.
4. **Alertes** : cochez les alertes à recevoir par WhatsApp (stock bas, écarts, plafond, annulation de ticket, **code oublié**…), saisissez les **numéros destinataires** et l'**heure d'envoi du rapport journalier**.

---

## Étape 4 — Créer l'équipe

**Utilisateurs** → **Nouveau compte** :

| Qui crée | Peut créer |
|---|---|
| Propriétaire | Gérants, vendeurs, magasiniers |
| Gérant | Vendeurs, magasiniers |

Pour chaque compte : prénom, nom, téléphone, rôle, équipe (jour / soir), **code provisoire** (proposé automatiquement). La personne reçoit le code par WhatsApp et choisit son code à la première connexion.

**Comment fonctionne le code d'accès :**

- Chaque utilisateur a **son** code à 4 chiffres : il sert à se connecter **et** à rouvrir l'application sans réseau.
- **Première connexion** ou **code réinitialisé** : l'application impose le choix d'un nouveau code avant tout le reste.
- **Code oublié** : l'utilisateur touche « Code oublié ? » et saisit son téléphone. Son responsable voit le badge **Code demandé** (et une alerte) et touche **Réinitialiser le code**. L'ancien code cesse aussitôt de fonctionner, même hors ligne.
- **Session de 4 heures** à partir de la connexion ; ensuite, l'utilisateur retape son code.
- 5 codes faux de suite bloquent la connexion 15 minutes.

---

## Étape 5 — Enregistrer les appareils

Sur **chaque** téléphone ou tablette du dépôt :

1. Ouvrez DépôtPro et installez-le : **Mon compte** → **Installer DépôtPro sur cet appareil**.
2. Le gérant se connecte sur l'appareil → **Appareils** → **Enregistrer cet appareil** : libellé (« Caisse 1 ») et **préfixe des tickets** (`C1`).
3. Reconnectez-vous : les tickets de cet appareil seront numérotés `C1-000001`, `C1-000002`…

Un appareil enregistré garde les codes de l'équipe pour le **déverrouillage hors ligne**. Un appareil perdu ou volé se **désactive** dans **Appareils** : il ne peut plus rien envoyer.

---

## Étape 6 — Démarrer le stock

1. **Seuils** : dans **Stocks & emballages**, fixez pour chaque produit le **seuil** (en casiers) sous lequel une alerte « stock bas » part.
2. **Stock de départ** : faites faire un **inventaire complet** par le magasinier (pleins et vides comptés), puis validez-le dans **Validations**. Chaque écart demande un motif : pour ce premier comptage, choisissez **Erreur de saisie**. Le stock du dépôt devient égal au comptage.
   > Il n'y a pas encore d'écran dédié à la saisie du stock initial : l'inventaire en tient lieu.
3. **Fournisseurs** : SOBEBRA et les autres fournisseurs se choisissent à la réception.

---

## Étape 7 — Enregistrer les clients à crédit

**Clients & crédits** → **Nouveau client** : nom, type (maquis, bar, hôtel…), quartier, téléphone, **plafond de crédit**.

- Seuls les clients enregistrés peuvent acheter **à crédit** ou faire **inscrire des casiers au compte**.
- Le **client comptoir** paie toujours comptant, consigne comprise.

---

## Fonctionnement au quotidien

### La journée type

| Moment | Qui | Quoi |
|---|---|---|
| Ouverture | Vendeur | **Ma caisse** → **Ouvrir la caisse** avec le fond de caisse |
| Matin | Gérant / propriétaire | **Tableau de bord** et **Alertes** de la nuit |
| Toute la journée | Vendeur | **Nouvelle vente** : produits, vides rapportés, consigne, paiement |
| Livraison | Magasinier | **Réception** : compte les casiers, vides rendus, photo du bon |
| Après livraison | Gérant | **Validations** → valide la réception (le stock bouge à ce moment-là) |
| Au besoin | Magasinier | **Casse** |
| Au besoin | Gérant | **Clients & crédits** : encaisser une dette, retour d'emballages, relance WhatsApp |
| Fin de vacation | Vendeur | **Ma caisse** : espèces comptées → clôture (justification au-delà de 5 000 FCFA d'écart) |
| Fin de vacation | Gérant | **Caisse** → **Valider la caisse** |
| Soir | Propriétaire | Reçoit le **rapport journalier** par WhatsApp |
| Chaque semaine (conseillé) | Magasinier → gérant | **Inventaire** à l'aveugle, puis validation avec motifs |

### La consigne des casiers

À chaque vente de produits consignés : casiers sortis − vides rapportés = **casiers manquants**.

- **Payer la consigne** : le client paie les casiers manquants (consigne du dépôt × nombre).
- **Inscrire au compte** : les casiers manquants sont dus par le client (client enregistré uniquement).
- Un client qui rapporte plus de vides que nécessaire : un **retour de casiers** est inscrit à son compte.
- L'eau en pack (non consignée) n'a pas de vides.

### Le crédit client

- Le **plafond** de chaque client limite sa dette. Au-delà, la vente à crédit est refusée ; seul un gérant peut la forcer, avec un motif.
- Un client passe **en retard** quand sa plus ancienne dette a plus de 10 jours.
- **Relancer (WhatsApp)** envoie un rappel au client.

### Mobile money

Pour un paiement MTN MoMo ou Moov Money, le vendeur saisit le **numéro de transaction**. Le système rapproche automatiquement les paiements toutes les 5 minutes ; un paiement non confirmé à la clôture déclenche une alerte.

### Hors ligne

- Vente, réception, inventaire, casse et clôture de caisse fonctionnent **sans réseau** : l'opération est gardée sur l'appareil et part toute seule au retour du réseau.
- Les contrôles (stock, plafond) sont refaits par le serveur à l'arrivée : en cas de problème, une **alerte** prévient le gérant plutôt que de perdre l'opération.
- L'application se rouvre sans réseau avec le **code à 4 chiffres**.
- La validation d'un inventaire, elle, se fait **en ligne**.

### Contrôles anti-fuite intégrés

- **Comptage à l'aveugle** : le magasinier ne voit ni le stock théorique ni les quantités facturées.
- **Validation par une autre personne** que le compteur.
- **Motif obligatoire** pour chaque écart d'inventaire, valorisé en FCFA.
- **Écart de caisse** calculé par le système, justification au-delà de 5 000 FCFA.
- **Rien ne s'efface** : un ticket annulé reste visible, avec son motif et son auteur.
- **Journal d'audit** : qui a fait quoi, avant / après.
- **Code personnel** : chaque opération est signée par son auteur ; partager son code, c'est signer à la place d'un autre.

---

## Aide et assistance

- **Un utilisateur bloqué** : son gérant ou son propriétaire peut réinitialiser son code (**Utilisateurs** → **Réinitialiser le code**).
- **Un propriétaire bloqué** : « Code oublié ? » → l'équipe DépôtPro réinitialise son code.
- **Un problème dans l'application** : contactez l'équipe DépôtPro. Un agent Support peut ouvrir votre espace **en lecture seule** pendant 30 minutes, avec un motif ; chaque intervention est visible par le propriétaire dans **Interventions support**.

---

## Comptes de démonstration (environnement de test)

| Profil | Téléphone | Secret |
|---|---|---|
| Super-admin | `90 00 00 01` | mot de passe `DepotPro2026!` |
| Support | `90 00 00 02` | mot de passe `DepotPro2026!` |
| Propriétaire | `97 00 00 01` | code `2580` |
| Gérant (Fifadji) | `97 00 00 02` | code `2580` |
| Vendeuse (Fifadji) | `97 00 00 03` | code `2580` |
| Magasinier (Fifadji) | `97 00 00 04` | code `2580` |
| Gérante (Calavi) | `97 00 00 05` | code `2580` |
| Vendeur (Calavi) | `97 00 00 06` | code `2580` |
