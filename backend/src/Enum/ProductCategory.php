<?php

namespace App\Enum;

/**
 * Catégorie de produit.
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum ProductCategory: string
{
    case BEER = 'beer';
    case SOFT_DRINK = 'soft_drink';
    case SODA = 'soda';
    case WATER = 'water';

    public function label(): string
    {
        return match ($this) {
            self::BEER => 'Bière',
            self::SOFT_DRINK => 'Sans alcool',
            self::SODA => 'Sucrerie',
            self::WATER => 'Eau',
        };
    }
}
