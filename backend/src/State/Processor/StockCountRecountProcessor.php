<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\StockCountRecountInput;
use App\Entity\StockCount;
use App\Service\StockCountService;

/**
 * @implements ProcessorInterface<StockCountRecountInput, StockCount>
 */
class StockCountRecountProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly StockCountService $inventaires)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): StockCount
    {
        return $this->inventaires->recompter($this->lu($context, StockCount::class), $data);
    }
}
