<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Lot d'opérations faites hors ligne (POST /api/sync), traité dans l'ordre.
 */
final class SyncBatch
{
    /** Appareil émetteur (sinon celui du jeton). */
    #[Assert\Uuid]
    public ?string $device = null;

    /** @var SyncOperationInput[] */
    #[Assert\Count(max: 500)]
    #[Assert\Valid]
    public array $operations = [];
}
