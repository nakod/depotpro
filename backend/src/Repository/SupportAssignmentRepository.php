<?php

namespace App\Repository;

use App\Entity\SupportAssignment;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<SupportAssignment>
 */
class SupportAssignmentRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, SupportAssignment::class);
    }

    /** @return string[] identifiants (RFC 4122) des dépôts confiés */
    public function depotIdsPour(User $support): array
    {
        return array_map(static fn (SupportAssignment $s) => $s->getSite()->getId()->toRfc4122(), $this->findBy(['user' => $support]));
    }
}
