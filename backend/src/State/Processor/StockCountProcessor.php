<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\StockCountInput;
use App\Entity\StockCount;
use App\Service\StockCountService;

/**
 * @implements ProcessorInterface<StockCountInput, Inventaire>
 */
class StockCountProcessor implements ProcessorInterface
{
    public function __construct(private readonly StockCountService $inventaires)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): StockCount
    {
        return $this->inventaires->compter($data);
    }
}
