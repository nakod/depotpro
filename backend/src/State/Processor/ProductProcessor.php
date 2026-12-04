<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Product;
use App\Service\AuditLogger;
use App\Service\SiteContext;
use App\Service\PriceService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Produit : créé par un gérant → propre à son dépôt ; par le Super-admin hors
 * dépôt → catalogue commun.
 *
 * @implements ProcessorInterface<Product, Produit>
 */
class ProductProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly SiteContext $context,
        private readonly AuditLogger $audit,
        private readonly PriceService $prix,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Product
    {
        if ($operation instanceof Post) {
            // Gérant / propriétaire / directeur : produit de la compagnie active ;
            // Super-admin sans compagnie : catalogue commun de la plateforme.
            $data->setCompany($this->context->getCompany());
        }
        $this->refuserDoublon($data);
        $this->audit->journaliser($operation instanceof Post ? 'product.create' : 'product.update', null, null, 'product', $data->getId()->toRfc4122(), null, ['name' => $data->getName(), 'active' => $data->isActive()]);
        $result = $this->persist->process($data, $operation, $uriVariables, $context);
        if (null !== ($site = $this->context->getSite())) {
            $this->prix->hydrater($site, [$result]);
        }

        return $result;
    }

    /** Même nom et même format dans le même catalogue (commun ou compagnie) : refusé. */
    private function refuserDoublon(Product $data): void
    {
        $qb = $this->em->getRepository(Product::class)->createQueryBuilder('p')->select('COUNT(p.id)')
            ->andWhere('LOWER(p.name) = :name')->setParameter('name', mb_strtolower(trim((string) $data->getName())))
            ->andWhere('p.id != :id')->setParameter('id', $data->getId(), 'uuid')
            ->andWhere('p.deletedAt IS NULL');
        null === $data->getFormat() || '' === trim($data->getFormat())
            ? $qb->andWhere("p.format IS NULL OR p.format = ''")
            : $qb->andWhere('LOWER(p.format) = :format')->setParameter('format', mb_strtolower(trim($data->getFormat())));
        null === $data->getCompany()
            ? $qb->andWhere('p.company IS NULL')
            : $qb->andWhere('p.company = :company')->setParameter('company', $data->getCompany()->getId(), 'uuid');
        if ((int) $qb->getQuery()->getSingleScalarResult() > 0) {
            throw new UnprocessableEntityHttpException(\sprintf('Le produit « %s%s » existe déjà dans ce catalogue.', $data->getName(), $data->getFormat() ? ' '.$data->getFormat() : ''));
        }
    }
}
