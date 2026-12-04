<?php

namespace App\Repository;

use App\Entity\Company;
use App\Entity\Subscription;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Subscription>
 */
class SubscriptionRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Subscription::class);
    }

    /** Abonnement courant (le plus récent) d'une compagnie, s'il existe. */
    public function findActiveForCompany(Company $company): ?Subscription
    {
        return $this->findOneBy(['company' => $company], ['startsAt' => 'DESC']);
    }
}
