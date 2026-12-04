<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\CancellationInput;
use App\Entity\Sale;
use App\Service\SaleService;

/**
 * @implements ProcessorInterface<CancellationInput, Vente>
 */
class SaleCancellationProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly SaleService $ventes)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Sale
    {
        return $this->ventes->cancel($this->lu($context, Sale::class), (string) $data->reason);
    }
}
