<?php

namespace App\State\Provider;

use ApiPlatform\Doctrine\Orm\State\ItemProvider;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\StockCount;
use App\Service\StockCountService;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Aperçu d'un inventaire pour le validateur : attendu à l'heure de chaque
 * ligne, écart et valeur, calculés sans rien enregistrer.
 *
 * @implements ProviderInterface<StockCount>
 */
class StockCountPreviewProvider implements ProviderInterface
{
    public function __construct(
        #[Autowire(service: ItemProvider::class)] private readonly ProviderInterface $item,
        private readonly StockCountService $inventaires,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): ?StockCount
    {
        $count = $this->item->provide($operation, $uriVariables, $context);

        return $count instanceof StockCount ? $this->inventaires->apercu($count) : null;
    }
}
