<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\PaymentInput;
use App\Entity\Payment;
use App\Service\OperationService;

/**
 * @implements ProcessorInterface<PaymentInput, Paiement>
 */
class PaymentProcessor implements ProcessorInterface
{
    public function __construct(private readonly OperationService $operations)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Payment
    {
        return $this->operations->encaisser($data);
    }
}
