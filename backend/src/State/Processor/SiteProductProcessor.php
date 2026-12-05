<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\SiteProduct;
use App\Service\SiteContext;
use App\Service\SiteProductService;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Ajout ou réglage d'un produit du catalogue du site (point 10). Le produit
 * générique est réutilisé s'il existe déjà (même nom + format) ; le doublon
 * dans le catalogue du site répond 409.
 *
 * @implements ProcessorInterface<object, SiteProduct>
 */
class SiteProductProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly SiteProductService $catalogue,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): SiteProduct
    {
        if ($operation instanceof Post) {
            $fiche = $this->catalogue->ajouter($this->context->requireDepot(), $data);
        } else {
            $fiche = $this->catalogue->modifier($this->lu($context, SiteProduct::class), $data);
        }
        try {
            $this->em->flush();
        } catch (UniqueConstraintViolationException) {
            throw new ConflictHttpException('Ce produit est déjà dans le catalogue de ce site.');
        }

        return $fiche;
    }
}
