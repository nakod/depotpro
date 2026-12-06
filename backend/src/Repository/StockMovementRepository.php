<?php

namespace App\Repository;

use App\Entity\Site;
use App\Entity\SiteProduct;
use App\Entity\StockMovement;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<StockMovement>
 */
class StockMovementRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, StockMovement::class);
    }

    /**
     * Mouvements d'un produit du site enregistrés APRÈS une heure (occurred_at
     * strictement supérieur : à la même minute, l'opération est déjà comptée).
     *
     * @return array{0:int, 1:int} pleins, vides
     */
    public function sumSince(Site $site, SiteProduct $siteProduct, \DateTimeImmutable $since): array
    {
        $r = $this->createQueryBuilder('m')
            ->select('COALESCE(SUM(m.deltaFull), 0) AS f, COALESCE(SUM(m.deltaEmpty), 0) AS e')
            ->where('m.site = :site')->setParameter('site', $site->getId(), 'uuid')
            ->andWhere('m.siteProduct = :sp')->setParameter('sp', $siteProduct->getId(), 'uuid')
            ->andWhere('m.occurredAt > :since')->setParameter('since', $since)
            ->getQuery()->getSingleResult();

        return [(int) $r['f'], (int) $r['e']];
    }
}
