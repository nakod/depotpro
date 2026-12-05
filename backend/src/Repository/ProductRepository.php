<?php

namespace App\Repository;

use App\Entity\Product;
use App\Utils\Base;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Product>
 */
class ProductRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Product::class);
    }

    /** Produit générique de même nom et même format (comparaison sans casse ni accents). */
    public function findSimilaire(string $name, ?string $format): ?Product
    {
        $nom = Base::normaliserTexte($name);
        $fmt = Base::normaliserTexte($format);
        foreach ($this->createQueryBuilder('p')->andWhere('p.deletedAt IS NULL')->getQuery()->getResult() as $product) {
            if (Base::normaliserTexte($product->getName()) === $nom && Base::normaliserTexte($product->getFormat()) === $fmt) {
                return $product;
            }
        }

        return null;
    }
}
