<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\CollectionOperationInterface;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Stock;
use App\Repository\ProductPriceRepository;
use App\Service\SiteContext;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Stocks avec prix de vente (tous) et valeur au prix d'achat (gérant, groupe prix:achat).
 *
 * @implements ProviderInterface<Stock>
 */
class StockProvider implements ProviderInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.collection_provider')] private readonly ProviderInterface $collection,
        #[Autowire(service: 'api_platform.doctrine.orm.state.item_provider')] private readonly ProviderInterface $item,
        private readonly SiteContext $context,
        private readonly ProductPriceRepository $prix,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        $result = $operation instanceof CollectionOperationInterface
            ? $this->collection->provide($operation, $uriVariables, $context)
            : $this->item->provide($operation, $uriVariables, $context);
        $site = $this->context->getSite();
        if (null === $site || null === $result) {
            return $result;
        }
        $prix = $this->prix->findCourants($site);
        foreach (is_iterable($result) ? $result : [$result] as $stock) {
            $p = $prix[$stock->getProduct()->getId()->toRfc4122()] ?? null;
            $stock->salePrice = $p?->getSalePrice();
            $stock->purchaseValue = null !== $p ? $stock->getFullCrates() * $p->getPurchasePrice() : null;
        }

        return $result;
    }
}
