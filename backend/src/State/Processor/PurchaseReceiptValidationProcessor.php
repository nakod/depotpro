<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\PurchaseReceiptValidationInput;
use App\Entity\PurchaseReceipt;
use App\Service\PurchaseReceiptService;

/**
 * @implements ProcessorInterface<PurchaseReceiptValidationInput, Reception>
 */
class PurchaseReceiptValidationProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly PurchaseReceiptService $receptions)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): PurchaseReceipt
    {
        return $this->receptions->validate($this->lu($context, PurchaseReceipt::class), $data->invoicedQuantities, $data->comment);
    }
}
