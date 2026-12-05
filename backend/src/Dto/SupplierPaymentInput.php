<?php

namespace App\Dto;

use App\Entity\PurchaseReceipt;
use App\Enum\PaymentMethod;
use Symfony\Component\Validator\Constraints as Assert;

final class SupplierPaymentInput
{
    /** IRI du fournisseur (résolu par SupplierLedgerService : 422 si inconnu). */
    #[Assert\Length(max: 255)]
    public ?string $supplier = null;

    public ?PurchaseReceipt $purchaseReceipt = null;

    #[Assert\NotNull]
    public ?PaymentMethod $mode = null;

    #[Assert\Positive(message: 'Le montant doit être positif.')]
    public int $amount = 0;

    #[Assert\Length(max: 100)]
    public ?string $externalReference = null;

    public ?\DateTimeImmutable $occurredAt = null;
}
