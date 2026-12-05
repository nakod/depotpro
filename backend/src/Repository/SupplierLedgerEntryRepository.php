<?php

namespace App\Repository;

use App\Entity\PurchaseReceipt;
use App\Entity\Site;
use App\Entity\Supplier;
use App\Entity\SupplierLedgerEntry;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<SupplierLedgerEntry>
 */
class SupplierLedgerEntryRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, SupplierLedgerEntry::class);
    }

    public function solde(Supplier $supplier, ?Site $site = null): int
    {
        $qb = $this->createQueryBuilder('e')->select('COALESCE(SUM(e.amount), 0)')
            ->andWhere('e.supplier = :supplier')->setParameter('supplier', $supplier->getId(), 'uuid');
        if (null !== $site) {
            $qb->andWhere('e.site = :site')->setParameter('site', $site->getId(), 'uuid');
        } else {
            $qb->andWhere('e.site IN (SELECT s.id FROM App\\Entity\\Site s WHERE s.company = :company)')
                ->setParameter('company', $supplier->getCompany()?->getId(), 'uuid');
        }

        return (int) $qb->getQuery()->getSingleScalarResult();
    }

    /** Reste dû sur un achat : écriture d'achat moins les paiements rattachés. */
    public function resteDu(PurchaseReceipt $receipt): int
    {
        return (int) $this->createQueryBuilder('e')->select('COALESCE(SUM(e.amount), 0)')
            ->andWhere('e.purchaseReceipt = :receipt')->setParameter('receipt', $receipt->getId(), 'uuid')
            ->getQuery()->getSingleScalarResult();
    }
}
