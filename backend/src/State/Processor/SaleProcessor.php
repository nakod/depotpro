<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\SaleInput;
use App\Entity\Sale;
use App\Service\SaleService;

/**
 * POST /api/sales : même règles que l'opération hors ligne sale.create.
 *
 * @implements ProcessorInterface<SaleInput, Vente>
 */
class SaleProcessor implements ProcessorInterface
{
    public function __construct(private readonly SaleService $ventes)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Sale
    {
        return $this->ventes->creer($data, false);
    }
}
