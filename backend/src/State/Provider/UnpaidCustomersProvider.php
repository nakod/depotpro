<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Customer;
use App\Repository\CustomerRepository;

/**
 * GET /api/customers/unpaid : clients qui doivent, du plus ancien retard au plus récent.
 *
 * @implements ProviderInterface<Customer>
 */
class UnpaidCustomersProvider implements ProviderInterface
{
    public function __construct(private readonly CustomerRepository $clients)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): array
    {
        return $this->clients->createQueryBuilder('c')
            ->andWhere('c.deletedAt IS NULL')
            ->andWhere('c.moneyBalance > 0 OR c.crateBalance > 0')
            ->orderBy('CASE WHEN c.oldestDebtAt IS NULL THEN 1 ELSE 0 END', 'ASC')
            ->addOrderBy('c.oldestDebtAt', 'ASC')
            ->addOrderBy('c.moneyBalance', 'DESC')
            ->getQuery()->getResult();
    }
}
