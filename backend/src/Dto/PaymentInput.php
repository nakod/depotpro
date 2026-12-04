<?php

namespace App\Dto;

use App\Entity\Customer;
use App\Enum\PaymentMethod;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Encaissement d'une créance client (POST /api/payments).
 */
final class PaymentInput
{
    #[Assert\Uuid]
    public ?string $id = null;

    #[Assert\NotNull(message: 'Choisissez le client.')]
    public ?Customer $customer = null;

    #[Assert\NotNull]
    public ?PaymentMethod $mode = null;

    #[Assert\Positive(message: 'Le montant doit être positif.')]
    public int $amount = 0;

    public ?string $externalReference = null;

    public ?\DateTimeImmutable $occurredAt = null;
}
