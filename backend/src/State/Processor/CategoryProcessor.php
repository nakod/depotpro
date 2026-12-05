<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Category;
use App\Service\CategoryService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Serializer\SerializerInterface;

/**
 * Création d'une catégorie : 201 si elle est nouvelle, 200 + catégorie
 * existante si le slug est déjà pris. Modification réservée au Super-admin.
 *
 * @implements ProcessorInterface<object, Category|JsonResponse>
 */
class CategoryProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly CategoryService $categories,
        private readonly SerializerInterface $serializer,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Category|JsonResponse
    {
        if ($operation instanceof Post) {
            [$categorie, $existante] = $this->categories->creerOuTrouver((string) $data->label);
            $this->em->flush();
            $corps = json_decode($this->serializer->serialize($categorie, 'jsonld', ['groups' => ['category:read', 'id', 'timestamps']]), true);
            $corps['@id'] ??= '/api/categories/'.$categorie->getId()->toRfc4122();

            return new JsonResponse($corps, $existante ? 200 : 201);
        }

        $categorie = $this->lu($context, Category::class);
        $this->categories->renommer($categorie, $data->label ?? (string) $categorie->getLabel(), $data->sortOrder, $data->active);
        $this->em->flush();

        return $categorie;
    }
}
