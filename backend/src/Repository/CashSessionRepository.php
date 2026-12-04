<?php

namespace App\Repository;

use App\Entity\CashSession;
use App\Entity\User;
use App\Enum\CashSessionStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<CashSession>
 */
class CashSessionRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, CashSession::class);
    }

    public function findOuvertePour(User $user): ?CashSession
    {
        return $this->findOneBy(['user' => $user, 'status' => CashSessionStatus::OPEN], ['openedAt' => 'DESC']);
    }
}
