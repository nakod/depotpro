# Migrations

Les migrations (`migrations/`) sont la **seule source du schéma** : jamais de `doctrine:schema:update --force` en dehors des tests.

- Toutes les tables sont préfixées `dp_` (`schema_filter: ~^dp_~`), y compris `dp_doctrine_migration_versions` et `dp_messenger_messages`.
- Moteur InnoDB imposé, `utf8mb4_unicode_ci`.

## Créer une migration

```bash
php bin/console doctrine:migrations:diff     # relire le fichier généré, lui donner une description
php bin/console doctrine:migrations:migrate
php bin/console doctrine:schema:validate     # « in sync »
```

## Historique

| Version | Contenu |
|---|---|
| `Version20261206151006` | Schéma initial unique (régénéré à chaque lot tant que le projet n'est pas en production) : catalogue du lot 1, dettes fournisseurs du lot 4, inventaire du lot 5 (`dp_stock_zone`, heure par ligne, recomptage) ; les 4 catégories de départ sont insérées |

Les scripts SQL de **données** uniquement vont dans `docs/sql/`.
