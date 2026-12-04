<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\ProductPrice;
use App\Repository\ProductPriceRepository;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Nouveau prix (gérant / propriétaire / directeur) : une ligne de plus,
 * l'ancienne n'est jamais modifiée. Tracé au journal d'audit (ancien →
 * nouveau). Le prix porte la compagnie active ; sans site actif (vue « tous
 * les sites » d'un OWNER / DIRECTOR) c'est le prix de compagnie, sinon le prix
 * du site.
 *
 * @implements ProcessorInterface<ProductPrice, ProductPrice>
 */
class ProductPriceProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly SiteContext $context,
        private readonly ProductPriceRepository $prix,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ProductPrice
    {
        $company = $this->context->requireCompany();
        $site = $this->context->getSite();
        $product = $data->getProduct();
        if ($product->isSupprime() || (!$product->isShared() && !$product->getCompany()?->getId()->equals($company->getId()))) {
            throw new UnprocessableEntityHttpException('Produit inconnu dans cette compagnie.');
        }
        $oldSecret = null !== $site ? $this->prix->findCourant($site, $product) : $this->prix->findCourantCompagnie($company, $product);
        $data->setCompany($company)
            ->setSite($site)
            ->setEnteredBy($this->context->utilisateurGere())
            ->setValidFrom($data->getValidFrom() ?? new \DateTimeImmutable());
        $this->audit->journaliser('price.update', null, $site, 'product', $product->getId()->toRfc4122(),
            $oldSecret ? ['purchasePrice' => $oldSecret->getPurchasePrice(), 'salePrice' => $oldSecret->getSalePrice()] : null,
            ['purchasePrice' => $data->getPurchasePrice(), 'salePrice' => $data->getSalePrice()]);
        $product->touch(); // les appareils rechargent le produit (updated[after])

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
