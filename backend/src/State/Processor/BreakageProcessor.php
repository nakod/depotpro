<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\BreakageInput;
use App\Entity\StockMovement;
use App\Service\OperationService;

/**
 * @implements ProcessorInterface<BreakageInput, MouvementStock>
 */
class BreakageProcessor implements ProcessorInterface
{
    public function __construct(private readonly OperationService $operations)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): StockMovement
    {
        return $this->operations->casse($data);
    }
}
