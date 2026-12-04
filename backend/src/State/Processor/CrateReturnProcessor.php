<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\CrateReturnInput;
use App\Entity\Customer;
use App\Service\OperationService;

/**
 * POST /api/customers/{id}/crate-returns.
 *
 * @implements ProcessorInterface<CrateReturnInput, Client>
 */
class CrateReturnProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly OperationService $operations)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Customer
    {
        return $this->operations->retourEmballages($this->lu($context, Customer::class), $data);
    }
}
