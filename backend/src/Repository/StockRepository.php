<?php

namespace App\Repository;

use App\Entity\Site;
use App\Entity\Product;
use App\Entity\Stock;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Stock>
 */
class StockRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Stock::class);
    }

    public function findOneFor(Site $site, Product $product): ?Stock
    {
        return $this->findOneBy(['site' => $site, 'product' => $product]);
    }
}
