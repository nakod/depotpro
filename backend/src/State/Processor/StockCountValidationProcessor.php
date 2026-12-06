<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\StockCountValidationInput;
use App\Entity\StockCount;
use App\Service\StockCountService;

/**
 * @implements ProcessorInterface<StockCountValidationInput, Inventaire>
 */
class StockCountValidationProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly StockCountService $inventaires)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): StockCount
    {
        return $this->inventaires->validate($this->lu($context, StockCount::class), $data->reasons, $data->comment, $data->recount);
    }
}
