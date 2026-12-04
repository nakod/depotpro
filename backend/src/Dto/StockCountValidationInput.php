<?php

namespace App\Dto;

/**
 * Validation d'un inventaire : motif par produit en écart.
 */
final class StockCountValidationInput
{
    /** @var array<string, string> {"<uuid produit>": "casse"} */
    public array $reasons = [];

    public ?string $comment = null;
}
