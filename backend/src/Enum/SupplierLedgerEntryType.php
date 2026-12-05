<?php

namespace App\Enum;

/** Écriture du compte fournisseur (ajout seul). */
enum SupplierLedgerEntryType: string
{
    case PURCHASE = 'purchase';
    case PAYMENT = 'payment';
    case ADJUSTMENT = 'adjustment';

    public function label(): string
    {
        return match ($this) {
            self::PURCHASE => 'Achat',
            self::PAYMENT => 'Paiement',
            self::ADJUSTMENT => 'Ajustement',
        };
    }
}
