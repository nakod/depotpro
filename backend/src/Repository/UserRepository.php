<?php

namespace App\Repository;

use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<User>
 */
class UserRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, User::class);
    }

    /**
     * Recherche par téléphone (formats local ou international) ou email.
     */
    public function findOneByIdentifiant(string $identifier): ?User
    {
        $identifier = trim($identifier);
        if (str_contains($identifier, '@')) {
            return $this->findOneBy(['email' => mb_strtolower($identifier)]);
        }

        return $this->findOneBy(['phone' => \App\Utils\Base::normaliserTelephone($identifier)]);
    }
}
