<?php

namespace App\Repository;

use App\Entity\Category;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Category>
 */
class CategoryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Category::class);
    }

    public function prochainOrdre(): int
    {
        $max = (int) $this->createQueryBuilder('c')->select('COALESCE(MAX(c.sortOrder), 0)')->getQuery()->getSingleScalarResult();

        return $max + 10;
    }
}
