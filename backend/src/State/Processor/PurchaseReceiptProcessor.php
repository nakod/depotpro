<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\PurchaseReceiptInput;
use App\Entity\PurchaseReceipt;
use App\Service\PurchaseReceiptService;

/**
 * @implements ProcessorInterface<PurchaseReceiptInput, Reception>
 */
class PurchaseReceiptProcessor implements ProcessorInterface
{
    public function __construct(private readonly PurchaseReceiptService $receptions)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): PurchaseReceipt
    {
        return $this->receptions->compter($data);
    }
}
