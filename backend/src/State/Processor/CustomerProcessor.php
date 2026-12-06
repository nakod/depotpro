<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Customer;
use App\Service\AuditLogger;
use App\Service\CustomerService;

/**
 * @implements ProcessorInterface<Customer, Client>
 */
class CustomerProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(private readonly AuditLogger $audit, private readonly CustomerService $clients)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Customer
    {
        $oldValues = $context['previous_data'] ?? null;
        $this->clients->preparer($data, $oldValues instanceof Customer ? $oldValues : null);
        $this->audit->journaliser($operation instanceof Post ? 'customer.create' : 'customer.update', null, null, 'customer', $data->getId()->toRfc4122(),
            $oldValues instanceof Customer ? ['creditLimit' => $oldValues->getCreditLimit()] : null,
            ['name' => $data->getName(), 'creditLimit' => $data->getCreditLimit()]);

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
