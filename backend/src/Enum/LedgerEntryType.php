<?php

namespace App\Enum;

/**
 * Type d'écriture du compte client (+ le client doit plus, − il a payé ou rendu).
 * Stocké en VARCHAR (pas d'ENUM natif).
 */
enum LedgerEntryType: string
{
    case CREDIT_SALE = 'credit_sale';
    case PAYMENT = 'payment';
    case CRATES_ON_ACCOUNT = 'crates_on_account';
    case CRATES_RETURN = 'crates_return';
    case DEPOSIT_PAID = 'deposit_paid';
    case ADJUSTMENT = 'adjustment';
    case CANCELLATION = 'cancellation';

    public function label(): string
    {
        return match ($this) {
            self::CREDIT_SALE => 'Vente à crédit',
            self::PAYMENT => 'Paiement',
            self::CRATES_ON_ACCOUNT => 'Casiers au compte',
            self::CRATES_RETURN => 'Retour de casiers',
            self::DEPOSIT_PAID => 'Consigne payée',
            self::ADJUSTMENT => 'Ajustement',
            self::CANCELLATION => 'Annulation',
        };
    }
}
