<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Validation par le gérant : quantités facturées lues sur la facture,
 * indexées par identifiant de produit.
 */
final class PurchaseReceiptValidationInput
{
    /** @var array<string, int> {"<uuid produit>": 150} */
    #[Assert\NotNull]
    public array $invoicedQuantities = [];

    public ?string $comment = null;
}
