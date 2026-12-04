# Propositions d'innovation pour le dépôt de boissons

**Contrôle des flux, lutte contre la fraude et amélioration des conditions de travail**

*Proposition NAKOD Technologies, décembre 2026*

---

## Objectif

Le dépôt reçoit et expédie des casiers de boissons par camion. La direction a deux priorités, qui se rejoignent :

1. **Réduire fortement les fraudes et les vols** à l'entrée, en stock et à la sortie.
2. **Améliorer les conditions de travail** des agents qui chargent et déchargent.

Le logiciel de gestion de stock existe déjà : quand une cargaison arrive, la facture est scannée, les entrées sont créées automatiquement, puis un agent vérifie. Les propositions ci-dessous ajoutent une couche physique et intelligente autour de ce logiciel.

> **Principe :** chaque casier qui entre ou qui sort est compté par une machine, sans que personne ait à le déclarer, et chaque mouvement a sa preuve. Le logiciel compare ce qui était prévu à ce qui s'est vraiment passé, et alerte en cas d'écart.

---

## 1. Les quatre innovations phares

### 1.1 Comptage automatique des casiers par caméra IA, au quai

- Une caméra est placée au-dessus de la zone de déchargement.
- Elle compte les casiers qui franchissent une **ligne virtuelle** et reconnaît leur **type** à la couleur et au logo (bière, sucrerie, eau…).
- À la fin du déchargement, le logiciel compare ce comptage à la **facture scannée** : le nombre correspond, ou une alerte se déclenche.
- **Technique :** traitement en local sur un petit boîtier (Raspberry Pi 5 avec accélérateur IA, ou NVIDIA Jetson), donc sans dépendre d'Internet.

**Intérêt :** c'est l'élément différenciant face à la concurrence, visible et concret.

> Le fonctionnement détaillé (schéma du quai, cas de l'agent à côté du casier, piles et palettes) est décrit en **annexe A**.

### 1.2 Preuve vidéo attachée à chaque mouvement

- Aujourd'hui, la caméra enregistre, et personne ne regarde.
- Chaque entrée ou sortie enregistrée dans le logiciel reçoit automatiquement son **extrait vidéo horodaté**.
- En cas d'écart, le directeur clique sur la ligne et voit la scène en 30 secondes, sans fouiller des heures d'enregistrement.

**Intérêt :** l'effet dissuasif est très fort, puisque chaque agent sait que chaque mouvement est filmé et rattaché.

### 1.3 La pesée comme deuxième contrôle

- Un casier plein a un poids connu.
- Le poids réel mesuré est comparé au **poids théorique** calculé à partir de la facture.
- Plusieurs options :
  - **pont-bascule** à l'entrée pour les camions (solution plus chère) ;
  - **balances au sol** ou **transpalettes peseurs** pour les palettes (solution bon marché).

**Intérêt :** caméra et pesée se contrôlent l'une l'autre. Pour frauder, il faudrait tromper les deux à la fois.

### 1.4 Alertes en temps réel sur le téléphone du propriétaire, par WhatsApp

Les alertes passent par notre moteur de chatbot WhatsApp. Exemples :

- « Livraison du camion AB-1234 : 3 casiers manquants par rapport à la facture »
- « Mouvement détecté dans l'entrepôt à 23 h 40 »
- « Écart d'inventaire de 12 casiers sur la bière X »

**Intérêt :** le propriétaire voit ce qui se passe dans son dépôt sans y être.

---

## 2. Les contrôles qui ferment les failles classiques

| Mesure | Description | Coût |
|---|---|---|
| **Comptage « à l'aveugle »** | L'agent qui vérifie ne voit pas la quantité de la facture dans l'application. Il saisit ce qu'il compte, et c'est le système qui compare. Cette mesure supprime la complicité « je valide ce qui est écrit ». | Quasi nul |
| **Lecture automatique des plaques (LAPI)** | Chaque camion est identifié et horodaté à l'entrée et à la sortie, puis lié à son bon de livraison. Un camion sans bon déclenche une alerte. | Moyen |
| **Contrôle à la sortie** | Le bon de sortie porte un QR code, que l'agent scanne au portail. La caméra compte le chargement et le logiciel compare. | Faible à moyen |
| **Suivi des emballages vides consignés** | Les casiers et bouteilles vides valent de l'argent et sont souvent la plus grosse fuite. Il faut les suivre comme un stock à part entière, avec le même comptage aux retours. | Faible |
| **Inventaire par photo** | L'agent photographie une pile ou une rangée avec la tablette, l'IA compte les casiers et l'inventaire tournant devient rapide et fréquent. | Faible |
| **Contrôle des accès** | Badge RFID ou empreinte pour entrer dans le magasin, serrure connectée, journal de qui est entré et quand, et alerte en cas d'ouverture hors horaires. | Moyen |
| **Paiement mobile money** | Le paiement MTN / Moov est intégré au logiciel, ce qui réduit l'argent liquide sur place, donc les vols et les erreurs de caisse. | Faible |

---

## 3. Les conditions de travail des agents

| Équipement | Bénéfice pour les agents | Bénéfice pour le contrôle |
|---|---|---|
| **Convoyeur à rouleaux extensible** (du camion à la zone de stock) | Les casiers glissent au lieu d'être portés à bout de bras : beaucoup moins de fatigue et de blessures. | Les casiers passent un par un sous la caméra, ce qui rend le comptage plus fiable. |
| **Palettisation et transpalettes** (électriques si le budget le permet) | Les agents manipulent des palettes au lieu de casiers isolés. | On compte des palettes standardisées, par exemple 5 × 8 casiers. |
| **Exosquelettes passifs (dos)** | Soulagement du dos pour les agents qui déchargent toute la journée. | — (image d'innovation forte) |
| **Tablettes / téléphones durcis** | Fini les papiers : la saisie se fait sur place et le temps administratif diminue. | Les données sont saisies immédiatement et horodatées. |

**Effet indirect :** moins de litiges et de soupçons entre agents et direction, puisque les chiffres viennent de la machine. C'est aussi un vrai confort de travail.

---

## 4. Plan de déploiement

### Pilote d'un mois, sur un seul quai

1. **Semaines 1 et 2 : mesure de référence.** On mesure les écarts actuels avec le comptage à l'aveugle seul.
2. **Semaine 3 : installation.** Caméra de comptage IA, preuve vidéo par mouvement, alertes WhatsApp.
3. **Semaine 4 : bilan.** On compare les écarts avant et après et on présente les résultats au propriétaire.

Le chiffre « avant / après » sera le meilleur argument de vente, pour ce client comme pour les suivants.

---

## 5. Offre commerciale en trois packs

| Pack | Contenu | Coût |
|---|---|---|
| **Essentiel** | Comptage à l'aveugle, QR code de sortie, alertes WhatsApp, suivi des vides, mobile money | Faible (quasiment du logiciel pur) |
| **Contrôle** | Essentiel + comptage caméra IA, preuve vidéo par mouvement, lecture des plaques | Moyen |
| **Premium** | Contrôle + pesée, contrôle d'accès, convoyeur, exosquelettes | Élevé |

### Modèle économique

- **Matériel installé** (caméras, boîtiers IA, balances…), avec un partenaire local pour la fourniture et la pose.
- **Abonnement mensuel** qui couvre le logiciel, l'IA, la maintenance, les alertes et le support. C'est le revenu récurrent.

---

## 6. Conformité

Filmer des employés impose :

- d'**informer le personnel** (note de service, affichage dans les zones filmées) ;
- de faire une **déclaration auprès de l'APDP** (Autorité de Protection des Données Personnelles du Bénin) ;
- de définir une **durée de conservation** des vidéos et de limiter les personnes qui y ont accès.

À présenter au propriétaire comme une garantie de sérieux : la solution est en règle.

---

## 7. Point à préciser avec le client

- Les camions arrivent-ils avec des **casiers en vrac**, déchargés à la main, ou **déjà sur palettes** ?
  → La réponse oriente le choix entre **convoyeur et caméra au quai** ou **pesée de palettes**.
- Volume moyen de camions par jour et nombre de quais.
- Présence ou non d'une connexion Internet stable et d'une alimentation secourue (onduleur) sur le site.

---

## Annexe A : fonctionnement détaillé du comptage par caméra IA

### A.1 Principe

La caméra ne « voit » pas une ligne blanche au sol comme un humain. Elle **reconnaît des objets** (un casier, une personne, une transpalette), **leur attribue un numéro** et **suit chacun d'eux** image par image. La ligne de comptage est **virtuelle** : elle est dessinée dans le logiciel, pas peinte au sol, et personne n'a à la « respecter ».

### A.2 Schéma du quai (vue du dessus)

```
                         [ CAMÉRA ]  ← fixée à 3–4 m, vue plongeante
                          /      \
                         /        \
 +-----------+     +-------------|-------------+     +----------------+
 |           |     |  ■  ■       |    ■   ■    |     |                |
 |  CAMION   | ==> |   ■ (●)     |      ■      | ==> | ZONE DE STOCK  |
 |           |     |             |             |     |                |
 | facture   |     |  non compté | déjà compté |     | casiers        |
 | scannée   |     |             |             |     | comptés        |
 +-----------+     +-------------|-------------+     +----------------+
                    couloir balisé│(1,5 à 2 m de large)
                                  │
                         ligne virtuelle de comptage

 ■   casier détecté : suivi avec un numéro, compté au franchissement de la ligne
 (●) personne détectée : classe d'objet différente, jamais comptée
 sens camion → stock = +1   |   sens stock → camion = −1
```

### A.3 Déroulement d'une réception

| Étape | Ce qui se passe |
|---|---|
| **1. Arrivée du camion** | La facture est scannée : le logiciel sait qu'il attend, par exemple, 120 casiers de bière X et 40 de sucrerie Y. Le superviseur clique sur « Démarrer la réception du camion AB-1234 » sur la tablette, et la caméra commence à compter pour ce camion précis. |
| **2. Passage par le couloir** | Tout casier doit traverser le couloir balisé (barrières légères ou plots), qu'il soit porté à la main, sur un diable ou sur une transpalette. |
| **3. Détection** | Le modèle d'IA (de type YOLO) analyse une dizaine d'images par seconde et encadre chaque objet : « casier bière X », « casier sucrerie Y », « personne », « transpalette ». |
| **4. Suivi (tracking)** | Chaque casier reçoit un numéro, par exemple le n° 37, qui est suivi d'image en image tant qu'il est visible. |
| **5. Comptage** | Quand le centre du casier n° 37 passe du côté camion au côté stock, le compteur fait +1. |
| **6. Clôture** | Le superviseur clique sur « Terminer ». Le logiciel affiche : facture 120, compté 117, écart −3. Si l'écart dépasse la tolérance, une alerte WhatsApp part et la vidéo de la réception est rattachée au bon. |

### A.4 Et l'agent qui est à côté ?

- **La personne est une autre classe d'objet.** Le modèle la reconnaît comme « personne » et le compteur l'ignore. Un agent peut franchir la ligne 50 fois, le compteur ne bouge pas.
- **L'agent porte un casier :** la caméra en vue plongeante voit le casier par-dessus et l'agent en dessous, comme deux objets distincts. Seul le casier est compté.
- **L'agent revient en arrière avec un casier :** le casier franchit la ligne dans le sens stock vers camion, et le compteur fait −1. Les allers-retours ne faussent rien.
- **Un agent cache un casier une seconde :** le tracking garde le numéro du casier pendant une courte disparition, puis le retrouve.

### A.5 Le cas des piles et des palettes

C'est la vraie difficulté, et il faut l'anticiper.

| Situation | Problème | Solution |
|---|---|---|
| **Casiers à la main ou sur un diable**, piles de 2 à 5 | La caméra du dessus ne voit que le casier du haut. | Une **deuxième caméra sur le côté** du couloir, à hauteur d'homme, compte la hauteur de la pile. Le logiciel combine les deux vues : 1 pile × 5 casiers = +5. |
| **Palettes sur transpalette** | Impossible de voir chaque casier. | **Palette standard** (par exemple 5 rangées × 8 casiers) : la caméra compte les palettes et la caméra de côté vérifie qu'elles sont complètes, sans trou visible. |
| | | **Pesée** : un transpalette peseur ou une balance au sol à l'entrée du couloir, avec le poids comparé au théorique. |
| | | **Les deux combinés** : c'est la solution recommandée pour les palettes. |
| **Convoyeur à rouleaux** du camion au stock | — | Les casiers passent un par un, à plat, toujours au même endroit. Le comptage devient quasiment parfait (plus de 99 %) et les agents ne portent plus. C'est la **configuration idéale pour la démonstration**. |

### A.6 Prérequis techniques

- **L'entraînement du modèle sur les casiers du client :** quelques milliers de photos de leurs vrais casiers (chaque marque et chaque couleur), prises sur le quai et annotées. Comptez environ deux à trois semaines de travail.
- **L'éclairage :** un projecteur LED fixe au-dessus du couloir, pour que le comptage fonctionne aussi la nuit et à contre-jour.
- **Le matériel :** une ou deux caméras IP et un boîtier IA local (NVIDIA Jetson, ou Raspberry Pi 5 avec accélérateur Hailo), relié au logiciel. Le comptage fonctionne sans Internet ; la connexion ne sert qu'à envoyer les alertes.
- **L'humain garde la main :** la caméra ne remplace pas le vérificateur. Elle lui donne un chiffre indépendant. En cas d'écart, il regarde la vidéo et tranche.

### A.7 Approche recommandée pour la démo

1. **Phase 1 :** casiers portés à la main dans un couloir balisé, avec une seule caméra au-dessus.
2. **Phase 2 :** deuxième caméra latérale pour les piles.
3. **Phase 3 :** palettes, avec comptage caméra et pesée.
