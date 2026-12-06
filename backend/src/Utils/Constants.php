<?php

namespace App\Utils;

/**
 * Constantes partagées (modèle mimmo Utils\Constants).
 */
final class Constants
{
    public const ROLE_SUPER_ADMIN = 'ROLE_SUPER_ADMIN';
    public const ROLE_IMPERSONATOR = 'ROLE_IMPERSONATOR';
    public const ROLE_OWNER = 'ROLE_OWNER';
    public const ROLE_MANAGER = 'ROLE_MANAGER';
    public const ROLE_SELLER = 'ROLE_SELLER';
    public const ROLE_STOREKEEPER = 'ROLE_STOREKEEPER';

    /** Types d'opérations acceptés par POST /api/sync. */
    public const SYNC_TYPES = [
        'sale.create',
        'payment.create',
        'breakage.declare',
        'receipt.count',
        'purchase.create',
        'stock_count.count',
        'stock_count.recount',
        'cash.open',
        'cash.close',
        'customer.create',
        'crate_return.create',
    ];

    /** Sources des journaux (sourceType). */
    public const SOURCE_VENTE = 'sale';
    public const SOURCE_PAIEMENT = 'payment';
    public const SOURCE_RECEPTION = 'receipt';
    public const SOURCE_INVENTAIRE = 'stock_count';
    public const SOURCE_CASSE = 'breakage';
    public const SOURCE_RETOUR = 'retour_emballages';
    public const SOURCE_CAISSE = 'caisse';
}
