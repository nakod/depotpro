<?php

namespace App\Service;

use App\Dto\SupplierPaymentInput;
use App\Entity\PurchaseReceipt;
use App\Entity\Site;
use App\Entity\Supplier;
use App\Entity\SupplierLedgerEntry;
use App\Entity\SupplierPayment;
use App\Enum\SupplierLedgerEntryType;
use App\Enum\PaymentMethod;
use App\Repository\SupplierLedgerEntryRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Compte fournisseur (même principe que le compte client) : SEULE porte
 * d'écriture des dettes et paiements fournisseurs.
 */
class SupplierLedgerService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly SupplierLedgerEntryRepository $entries,
    ) {
    }

    public function achat(PurchaseReceipt $receipt): SupplierLedgerEntry
    {
        $supplier = $receipt->getSupplier();
        if (null === $supplier) {
            throw new UnprocessableEntityHttpException('Renseignez le fournisseur pour suivre la dette.');
        }
        $entry = new SupplierLedgerEntry($supplier, $receipt->getSite(), SupplierLedgerEntryType::PURCHASE, $receipt->getTotalAmount(), $receipt->getValidatedAt() ?? new \DateTimeImmutable());
        $entry->setPurchaseReceipt($receipt)->setCreatedBy($this->context->utilisateurGere());
        $this->em->persist($entry);

        return $entry;
    }

    public function enregistrerPaiement(SupplierPaymentInput $in): SupplierPayment
    {
        $site = $this->context->requireDepot();
        $supplier = null;
        if (null !== $in->supplier && '' !== trim($in->supplier)) {
            try {
                $supplier = $this->em->find(Supplier::class, \Symfony\Component\Uid\Uuid::fromString(basename(trim($in->supplier))));
            } catch (\InvalidArgumentException) {
                $supplier = null;
            }
        }
        if (null === $supplier || $supplier->isSupprime() || !$supplier->getCompany()?->getId()->equals($site->getCompany()?->getId())) {
            throw new UnprocessableEntityHttpException('Fournisseur inconnu dans cette compagnie.');
        }
        if (PaymentMethod::CREDIT === $in->mode) {
            throw new UnprocessableEntityHttpException('Un paiement fournisseur ne peut pas être à crédit.');
        }
        if ($in->amount <= 0) {
            throw new UnprocessableEntityHttpException('Le montant doit être positif.');
        }
        $receipt = $in->purchaseReceipt;
        if (null !== $receipt) {
            if ($receipt->getSite()?->getId()->equals($site->getId()) === false || $receipt->getSupplier()?->getId()->equals($supplier->getId()) === false) {
                throw new UnprocessableEntityHttpException('Cet achat ne correspond pas au fournisseur de ce site.');
            }
            if (\App\Enum\ReceiptStatus::VALIDATED !== $receipt->getStatus()) {
                throw new UnprocessableEntityHttpException('Validez l’achat avant de le régler.');
            }
            $du = $this->entries->resteDu($receipt);
            if ($in->amount > $du) {
                throw new UnprocessableEntityHttpException(\sprintf('Le paiement dépasse ce qui est dû sur cet achat (%s).', \App\Utils\Base::fcfa($du)));
            }
        } else {
            $solde = $this->entries->solde($supplier, $site);
            if ($in->amount > $solde) {
                throw new UnprocessableEntityHttpException(\sprintf('Le paiement dépasse ce que vous devez à ce fournisseur (%s).', \App\Utils\Base::fcfa($solde)));
            }
        }

        $payment = (new SupplierPayment($supplier, $in->mode, $in->amount, $in->occurredAt))
            ->setPurchaseReceipt($receipt)
            ->setExternalReference($in->externalReference)
            ->setCreatedBy($this->context->utilisateurGere());
        $this->em->persist($payment);
        $entry = new SupplierLedgerEntry($supplier, $site, SupplierLedgerEntryType::PAYMENT, -$in->amount, $in->occurredAt);
        $entry->setPurchaseReceipt($receipt)->setSupplierPayment($payment)->setCreatedBy($this->context->utilisateurGere());
        $this->em->persist($entry);

        return $payment;
    }

    public function solde(Supplier $supplier, ?Site $site = null): int
    {
        return $this->entries->solde($supplier, $site);
    }
}
