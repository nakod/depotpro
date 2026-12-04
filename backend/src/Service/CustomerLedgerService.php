<?php

namespace App\Service;

use App\Entity\Customer;
use App\Entity\CustomerLedgerEntry;
use App\Enum\LedgerEntryType;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;

/**
 * SEULE porte d'écriture des comptes clients : chaque écriture met à jour le
 * cache des soldes (argent, casiers, plus ancienne dette) dans la même
 * transaction, sous verrou de la fiche client.
 */
class CustomerLedgerService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
    ) {
    }

    public function ecrire(
        Customer $customer,
        LedgerEntryType $type,
        int $amount,
        int $crates,
        ?string $sourceType = null,
        ?string $sourceId = null,
        ?string $label = null,
        ?\DateTimeImmutable $occurredAt = null,
        ?\App\Entity\Site $site = null,
    ): CustomerLedgerEntry {
        $entry = (new CustomerLedgerEntry($customer, $type, $amount, $crates))
            ->setSource($sourceType, $sourceId)
            ->setLabel($label)
            ->setOccurredAt($occurredAt)
            ->setSite($site ?? $this->context->getSite());
        $this->em->persist($entry);

        if ($this->em->getConnection()->isTransactionActive() && $this->em->contains($customer) && !$this->em->getUnitOfWork()->isScheduledForInsert($customer)) {
            $this->em->refresh($customer, LockMode::PESSIMISTIC_WRITE);
        }
        $this->em->flush();
        $this->recalculer($customer);

        return $entry;
    }

    /**
     * Recalcule les soldes depuis le journal. La plus ancienne dette est la
     * date de la plus ancienne écriture de dette encore non couverte par les
     * paiements (premier entré, premier soldé).
     */
    public function recalculer(Customer $customer): void
    {
        $ecritures = $this->em->getRepository(CustomerLedgerEntry::class)->findBy(['customer' => $customer], ['occurredAt' => 'ASC', 'created' => 'ASC']);
        $argent = 0;
        $crates = 0;
        $dettes = [];
        $paye = 0;
        foreach ($ecritures as $e) {
            $argent += $e->getAmount();
            $crates += $e->getCrates();
            if ($e->getAmount() > 0) {
                $dettes[] = [$e->getOccurredAt(), $e->getAmount()];
            } else {
                $paye += -$e->getAmount();
            }
        }
        $plusAncienne = null;
        foreach ($dettes as [$date, $amount]) {
            if ($paye >= $amount) {
                $paye -= $amount;
                continue;
            }
            $plusAncienne = \DateTimeImmutable::createFromInterface($date)->setTime(0, 0);
            break;
        }
        $customer->updateBalances($argent, $crates, $argent > 0 ? $plusAncienne : null);
    }
}
