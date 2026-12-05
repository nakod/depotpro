<?php

namespace App\Dto;

use App\Entity\Supplier;
use App\Entity\MediaObject;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Comptage d'une réception par le magasinier (à l'aveugle).
 * Les champs numero* restent facultatifs (question 40 du questionnaire).
 */
final class PurchaseReceiptInput
{
    #[Assert\Uuid]
    public ?string $id = null;

    public ?Supplier $supplier = null;

    public ?string $deliveryNoteNumber = null;

    public ?string $orderNumber = null;

    public ?string $invoiceNumber = null;

    public ?MediaObject $document = null;

    public ?string $truckPlate = null;

    #[Assert\PositiveOrZero]
    public int $returnedEmpty = 0;

    public ?string $comment = null;

    /** @var PurchaseReceiptPaymentInput[] */
    #[Assert\Valid]
    public array $payments = [];

    /** @var CountLineInput[] */
    #[Assert\Count(min: 1, minMessage: 'Aucun produit compté.')]
    #[Assert\Valid]
    public array $lines = [];

    public ?\DateTimeImmutable $occurredAt = null;
}
