<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\SupplierPaymentInput;
use App\Entity\SupplierPayment;
use App\Service\SupplierLedgerService;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<SupplierPaymentInput, SupplierPayment>
 */
class SupplierPaymentProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly SupplierLedgerService $ledger,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): SupplierPayment
    {
        $payment = $this->ledger->enregistrerPaiement($data);
        $this->em->flush();

        return $payment;
    }
}
