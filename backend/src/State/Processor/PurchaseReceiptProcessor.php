<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\PurchaseReceiptInput;
use App\Entity\PurchaseReceipt;
use App\Service\PurchaseReceiptService;
use App\Service\SiteContext;

/**
 * Magasinier : comptage à l'aveugle, en attente de validation.
 * Gérant et plus : achat saisi, validé et réglé en une seule opération.
 *
 * @implements ProcessorInterface<PurchaseReceiptInput, PurchaseReceipt>
 */
class PurchaseReceiptProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly PurchaseReceiptService $receptions,
        private readonly SiteContext $context,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): PurchaseReceipt
    {
        return $this->context->isManager()
            ? $this->receptions->creerEtValider($data)
            : $this->receptions->compter($data);
    }
}
