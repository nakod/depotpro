<?php

namespace App\Service;

use App\Entity\Customer;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Enum\CustomerType;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Fiche client (points 6 et 17) : règles appliquées à la création et à la
 * modification, par l'API comme par la synchro.
 *  - un client créé par le caissier n'a pas de crédit (plafond 0) ;
 *  - un téléphone déjà enregistré dans la compagnie est refusé (409, nom du
 *    client existant) ; hors ligne, la création passe et le gérant est alerté ;
 *  - la précision du type n'est gardée que pour le type « Autre ».
 */
class CustomerService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly AlertService $alertes,
    ) {
    }

    public function preparer(Customer $customer, ?Customer $avant, bool $synchro = false): void
    {
        if (null === $avant && !$this->context->isGranted('ROLE_MANAGER')) {
            $customer->setCreditLimit(0);
        }
        if (CustomerType::OTHER !== $customer->getType()) {
            $customer->setTypeDetail(null);
        }
        $phone = trim((string) $customer->getPhone());
        if ('' === $phone || (null !== $avant && $avant->getPhone() === $customer->getPhone())) {
            return;
        }
        $existant = $this->doublon($customer, $phone);
        if (null === $existant) {
            return;
        }
        if (!$synchro) {
            throw new ConflictHttpException(\sprintf('Ce client existe déjà : %s.', $existant->getName()));
        }
        $site = $this->context->getSite();
        if (null !== $site) {
            $this->alertes->creer($site, AlertType::DUPLICATE_CUSTOMER, AlertSeverity::WARNING,
                \sprintf('Client créé hors ligne avec un téléphone déjà enregistré (%s) : « %s » et « %s ». Fusionnez ou corrigez la fiche.', $phone, $customer->getName(), $existant->getName()),
                'customer', $customer->getId()->toRfc4122());
        }
    }

    private function doublon(Customer $customer, string $phone): ?Customer
    {
        $qb = $this->em->createQueryBuilder()
            ->select('c')->from(Customer::class, 'c')
            ->where('c.phone = :p')->setParameter('p', $phone)
            ->andWhere('c.deletedAt IS NULL')
            ->andWhere('c.id <> :id')->setParameter('id', $customer->getId(), 'uuid')
            ->setMaxResults(1);
        $company = $customer->getCompany() ?? $this->context->getCompany();
        if (null !== $company) {
            $qb->andWhere('c.company = :co')->setParameter('co', $company->getId(), 'uuid');
        }

        return $qb->getQuery()->getOneOrNullResult();
    }
}
