<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Recomptage à l'aveugle des lignes renvoyées par le validateur.
 */
final class StockCountRecountInput
{
    /** @var CountLineInput[] */
    #[Assert\Count(min: 1, minMessage: 'Aucun produit recompté.')]
    #[Assert\Valid]
    public array $lines = [];

    /** Pour la synchro : inventaire visé (UUID). */
    public ?string $stockCount = null;

    public ?\DateTimeImmutable $occurredAt = null;
}
