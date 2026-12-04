<?php

namespace App\Service;

use App\Entity\Site;
use App\Entity\Product;
use App\Entity\Stock;
use App\Repository\ProductPriceRepository;
use App\Repository\StockRepository;

/**
 * Prix courants et stock d'un dépôt, ajoutés aux produits à la lecture.
 */
class PriceService
{
    public function __construct(
        private readonly ProductPriceRepository $prix,
        private readonly StockRepository $stocks,
    ) {
    }

    /** @return array{0:int,1:int} [prixVente, prixAchat] courants (0 si aucun prix) */
    public function prixCourant(Site $site, Product $product): array
    {
        $p = $this->prix->findCourant($site, $product);

        return [$p?->getSalePrice() ?? 0, $p?->getPurchasePrice() ?? 0];
    }

    /**
     * @param iterable<Product> $produits
     */
    public function hydrater(Site $site, iterable $produits): void
    {
        $prix = $this->prix->findCourants($site);
        $stocks = [];
        foreach ($this->stocks->findBy(['site' => $site]) as $s) {
            /* @var Stock $s */
            $stocks[$s->getProduct()->getId()->toRfc4122()] = $s;
        }
        foreach ($produits as $product) {
            $id = $product->getId()->toRfc4122();
            $product->salePrice = isset($prix[$id]) ? $prix[$id]->getSalePrice() : null;
            $product->purchasePrice = isset($prix[$id]) ? $prix[$id]->getPurchasePrice() : null;
            $product->fullCrates = isset($stocks[$id]) ? $stocks[$id]->getFullCrates() : 0;
            $product->emptyCrates = isset($stocks[$id]) ? $stocks[$id]->getEmptyCrates() : 0;
            $product->alertThreshold = isset($stocks[$id]) ? $stocks[$id]->getAlertThreshold() : 0;
        }
    }
}
