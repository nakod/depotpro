<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class StockCountInput
{
    #[Assert\Uuid]
    public ?string $id = null;

    public bool $blind = true;

    public ?string $comment = null;

    /** full = tous les produits actifs du site ; partial = catégories ou sélection. */
    #[Assert\Choice(choices: ['full', 'partial'], message: 'Périmètre inconnu.')]
    public string $scope = 'full';

    /** Inventaire partiel : identifiants (UUID) des catégories comptées. @var string[] */
    public array $categories = [];

    /** Zone de rangement (IRI ou UUID), facultative. */
    public ?string $zone = null;

    /** @var CountLineInput[] */
    #[Assert\Count(min: 1, minMessage: 'Aucun produit compté.')]
    #[Assert\Valid]
    public array $lines = [];

    public ?\DateTimeImmutable $occurredAt = null;
}
