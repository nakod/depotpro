<?php

namespace App\Service;

use App\Entity\Category;
use App\Entity\Site;
use App\Entity\User;
use App\Repository\CategoryRepository;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Catégories communes de la plateforme (point 10) : slug unique, réutilisation
 * d'une catégorie existante, traces des créations et modifications.
 */
class CategoryService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly CategoryRepository $categories,
        private readonly SiteContext $context,
    ) {
    }

    /** @return array{0:Category,1:bool} la catégorie et vrai si elle existait déjà */
    public function creerOuTrouver(string $label, ?Site $createdBy = null): array
    {
        $label = trim($label);
        $slug = Base::slug($label);
        $existante = $this->categories->findOneBy(['slug' => $slug]);
        // Catégories installées avec les slugs historiques anglais.
        $alias = ['biere' => 'beer', 'sans-alcool' => 'soft_drink', 'sucrerie' => 'soda', 'eau' => 'water'];
        $existante ??= isset($alias[$slug]) ? $this->categories->findOneBy(['slug' => $alias[$slug]]) : null;
        if (null !== $existante) {
            return [$existante, true];
        }
        $user = $this->context->getUser();
        $category = (new Category())
            ->setLabel($label)
            ->setSlug($slug)
            ->setSortOrder($this->categories->prochainOrdre())
            ->setCreatedBySite($createdBy ?? $this->context->getSite())
            ->setTraces([$this->trace('created', $user, ['label' => [null, $label], 'slug' => [null, $slug]])]);
        $this->em->persist($category);

        return [$category, false];
    }

    public function renommer(Category $category, string $label, ?int $sortOrder, ?bool $active): Category
    {
        $label = trim($label);
        $slug = Base::slug($label);
        $autre = $this->categories->findOneBy(['slug' => $slug]);
        if (null !== $autre && !$autre->getId()->equals($category->getId())) {
            throw new ConflictHttpException(\sprintf('La catégorie « %s » existe déjà.', $autre->getLabel()));
        }
        $changes = [];
        if ($label !== $category->getLabel()) {
            $changes['label'] = [$category->getLabel(), $label];
        }
        if ($slug !== $category->getSlug()) {
            $changes['slug'] = [$category->getSlug(), $slug];
        }
        if (null !== $sortOrder && $sortOrder !== $category->getSortOrder()) {
            $changes['sortOrder'] = [$category->getSortOrder(), $sortOrder];
            $category->setSortOrder($sortOrder);
        }
        if (null !== $active && $active !== $category->isActive()) {
            $changes['active'] = [$category->isActive(), $active];
            $category->setActive($active);
        }
        $category->setLabel($label)->setSlug($slug);
        if ([] !== $changes) {
            $category->setTraces([...$category->getTraces(), $this->trace('updated', $this->context->getUser(), $changes)]);
        }

        return $category;
    }

    private function trace(string $action, ?User $user, array $changes): array
    {
        return [
            'at' => (new \DateTimeImmutable())->format(\DATE_ATOM),
            'by' => $user?->getId()->toRfc4122(),
            'byName' => $user?->getFullName(),
            'action' => $action,
            'changes' => $changes,
        ];
    }
}
