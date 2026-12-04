<?php

namespace App\Dto;

use App\Entity\Customer;
use App\Entity\CashSession;
use App\Enum\CrateMode;
use App\Enum\PaymentMethod;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Vente envoyée par la PWA (POST /api/sales ou opération sale.create).
 * Les montants sont recalculés par le serveur.
 */
final class SaleInput
{
    /** UUID tiré sur l'appareil. */
    #[Assert\Uuid]
    public ?string $id = null;

    /** Numéro tiré sur l'appareil hors ligne (C1-000231) ; sinon attribué par le serveur. */
    #[Assert\Regex(pattern: '/^[A-Z0-9]{1,4}-\d{1,10}$/', message: 'Numéro de ticket invalide (ex. C1-000231).')]
    public ?string $number = null;

    /** Null = client comptoir. */
    public ?Customer $customer = null;

    public ?CashSession $cashSession = null;

    /** @var SaleLineInput[] */
    #[Assert\Count(min: 1, minMessage: 'Le ticket est vide.')]
    #[Assert\Valid]
    public array $lines = [];

    #[Assert\PositiveOrZero]
    public int $returnedEmpty = 0;

    public CrateMode $crateMode = CrateMode::PAY_DEPOSIT;

    /** Raccourci : un seul mode pour tout le ticket. */
    public ?PaymentMethod $paymentMethod = null;

    public ?string $externalReference = null;

    /**
     * Paiement fractionné (somme = total).
     *
     * @var SalePaymentInput[]
     */
    #[Assert\Valid]
    public array $payments = [];

    /** Gérant : dépasser le plafond de crédit (avec motif). */
    public bool $exceedLimit = false;

    #[Assert\Length(max: 255)]
    public ?string $overrideReason = null;

    /** Heure de l'appareil. */
    public ?\DateTimeImmutable $occurredAt = null;
}
