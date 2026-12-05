<?php

namespace App\Repository;

use App\Entity\Product;
use App\Entity\Site;
use App\Entity\SiteProduct;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<SiteProduct>
 */
class SiteProductRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, SiteProduct::class);
    }

    public function pour(Site $site, Product $product): ?SiteProduct
    {
        return $this->findOneBy(['site' => $site, 'product' => $product]);
    }

    public function prochainOrdre(Site $site): int
    {
        $max = (int) $this->createQueryBuilder('s')->select('COALESCE(MAX(s.sortOrder), 0)')
            ->andWhere('s.site = :site')->setParameter('site', $site->getId(), 'uuid')
            ->getQuery()->getSingleScalarResult();

        return $max + 10;
    }
}
