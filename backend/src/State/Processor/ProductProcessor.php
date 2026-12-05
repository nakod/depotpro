<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Product;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Produit générique : catalogue commun de la plateforme. Un site qui crée un
 * produit introuvable passe par /api/site_products (SiteProductService).
 *
 * @implements ProcessorInterface<Product, Product>
 */
class ProductProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly SiteContext $context,
        private readonly AuditLogger $audit,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Product
    {
        if ($operation instanceof Post) {
            $data->setCreatedBySite($this->context->getSite());
        }
        $this->refuserDoublon($data);
        $this->audit->journaliser($operation instanceof Post ? 'product.create' : 'product.update', null, $this->context->getSite(), 'product', $data->getId()->toRfc4122(), null, ['name' => $data->getName(), 'active' => $data->isActive()]);

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }

    /** Même nom et même format dans le catalogue générique : refusé. */
    private function refuserDoublon(Product $data): void
    {
        $name = Base::normaliserTexte($data->getName());
        $format = Base::normaliserTexte($data->getFormat());
        foreach ($this->em->getRepository(Product::class)->findBy(['deletedAt' => null]) as $autre) {
            if ($autre->getId()->equals($data->getId())) {
                continue;
            }
            if (Base::normaliserTexte($autre->getName()) === $name && Base::normaliserTexte($autre->getFormat()) === $format) {
                throw new UnprocessableEntityHttpException(\sprintf('Le produit « %s%s » existe déjà dans ce catalogue.', $data->getName(), $data->getFormat() ? ' '.$data->getFormat() : ''));
            }
        }
    }
}
