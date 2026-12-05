<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\CollectionOperationInterface;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Supplier;
use App\Repository\SupplierLedgerEntryRepository;
use App\Service\SiteContext;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Fournisseurs avec le solde qui leur est dû (jamais renvoyé au magasinier).
 *
 * @implements ProviderInterface<Supplier>
 */
class SupplierProvider implements ProviderInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.collection_provider')] private readonly ProviderInterface $collection,
        #[Autowire(service: 'api_platform.doctrine.orm.state.item_provider')] private readonly ProviderInterface $item,
        private readonly SiteContext $context,
        private readonly SupplierLedgerEntryRepository $ledger,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        $result = $operation instanceof CollectionOperationInterface
            ? $this->collection->provide($operation, $uriVariables, $context)
            : $this->item->provide($operation, $uriVariables, $context);
        $site = $this->context->getSite();
        foreach (is_iterable($result) ? $result : [$result] as $supplier) {
            if ($supplier instanceof Supplier) {
                $supplier->balance = $this->ledger->solde($supplier, $site);
            }
        }

        return $result;
    }
}
