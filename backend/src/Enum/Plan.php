<?php

namespace App\Enum;

/**
 * Pack d'abonnement (../docs/propositions-innovation-depot-boissons.md §5).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum Plan: string
{
    case ESSENTIAL = 'essential';
    case CONTROL = 'control';
    case PREMIUM = 'premium';

    public function label(): string
    {
        return match ($this) {
            self::ESSENTIAL => 'Essentiel',
            self::CONTROL => 'Contrôle',
            self::PREMIUM => 'Premium',
        };
    }

    /**
     * Modules inclus dans le pack.
     *
     * @return string[]
     */
    public function modules(): array
    {
        return match ($this) {
            self::ESSENTIAL => ['sales', 'stock', 'customers', 'cash'],
            self::CONTROL => ['sales', 'stock', 'customers', 'cash', 'receipts', 'stock_counts', 'reports', 'alerts'],
            self::PREMIUM => ['sales', 'stock', 'customers', 'cash', 'receipts', 'stock_counts', 'reports', 'alerts', 'whatsapp', 'mobile_money'],
        };
    }
}
