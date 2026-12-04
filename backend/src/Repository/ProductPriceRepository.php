<?php

namespace App\Repository;

use App\Entity\Site;
use App\Entity\ProductPrice;
use App\Entity\Product;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<ProductPrice>
 */
class ProductPriceRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, ProductPrice::class);
    }

    /** Prix courant d'un produit dans un dépôt : prix du site, sinon prix de la compagnie. */
    public function findCourant(Site $site, Product $product, ?\DateTimeImmutable $le = null): ?ProductPrice
    {
        $le ??= new \DateTimeImmutable();

        $sitePrix = $this->createQueryBuilder('p')
            ->andWhere('p.site = :d')->setParameter('d', $site->getId(), 'uuid')
            ->andWhere('p.product = :p')->setParameter('p', $product->getId(), 'uuid')
            ->andWhere('p.validFrom <= :le')->setParameter('le', $le)
            ->orderBy('p.validFrom', 'DESC')->addOrderBy('p.created', 'DESC')
            ->setMaxResults(1)->getQuery()->getOneOrNullResult();
        if (null !== $sitePrix || null === $site->getCompany()) {
            return $sitePrix;
        }

        return $this->createQueryBuilder('p')
            ->andWhere('p.site IS NULL')
            ->andWhere('p.company = :c')->setParameter('c', $site->getCompany()->getId(), 'uuid')
            ->andWhere('p.product = :p')->setParameter('p', $product->getId(), 'uuid')
            ->andWhere('p.validFrom <= :le')->setParameter('le', $le)
            ->orderBy('p.validFrom', 'DESC')->addOrderBy('p.created', 'DESC')
            ->setMaxResults(1)->getQuery()->getOneOrNullResult();
    }

    /**
     * Prix courant (site) d'un produit, sinon prix de la compagnie.
     */
    public function findCourantCompagnie(\App\Entity\Company $company, Product $product, ?\DateTimeImmutable $le = null): ?ProductPrice
    {
        return $this->createQueryBuilder('p')
            ->andWhere('p.site IS NULL')
            ->andWhere('p.company = :c')->setParameter('c', $company->getId(), 'uuid')
            ->andWhere('p.product = :p')->setParameter('p', $product->getId(), 'uuid')
            ->andWhere('p.validFrom <= :le')->setParameter('le', $le ?? new \DateTimeImmutable())
            ->orderBy('p.validFrom', 'DESC')->addOrderBy('p.created', 'DESC')
            ->setMaxResults(1)->getQuery()->getOneOrNullResult();
    }

    /**
     * Prix courants de tous les produits d'un dépôt (prix du site, sinon prix
     * de la compagnie), indexés par identifiant produit.
     *
     * @return array<string, ProductPrice>
     */
    public function findCourants(Site $site): array
    {
        $qb = $this->createQueryBuilder('p')
            ->andWhere('p.validFrom <= :le')->setParameter('le', new \DateTimeImmutable());
        if (null !== $site->getCompany()) {
            $qb->andWhere('p.company = :c')->setParameter('c', $site->getCompany()->getId(), 'uuid')
                ->andWhere('p.site IS NULL OR p.site = :d')->setParameter('d', $site->getId(), 'uuid');
        } else {
            $qb->andWhere('p.site = :d')->setParameter('d', $site->getId(), 'uuid');
        }
        $rows = $qb->orderBy('p.validFrom', 'ASC')->addOrderBy('p.created', 'ASC')->getQuery()->getResult();

        $parProduit = [];
        foreach ($rows as $row) {
            $id = $row->getProduct()->getId()->toRfc4122();
            $parProduit[$id][null === $row->getSite() ? 'company' : 'site'] = $row;
        }
        $out = [];
        foreach ($parProduit as $id => $scopes) {
            $out[$id] = $scopes['site'] ?? $scopes['company'] ?? null;
        }

        return array_filter($out);
    }
}
