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

    /** Lignes renvoyées en recomptage (UUID du produit du site) : rien n'est validé. @var string[] */
    public array $recount = [];
}
