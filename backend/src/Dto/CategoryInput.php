<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Création d'une catégorie : le serveur calcule le slug et réutilise l'existante. */
final class CategoryInput
{
    #[Assert\NotBlank(message: 'Le libellé est obligatoire.')]
    #[Assert\Length(max: 80)]
    public ?string $label = null;

    #[Assert\PositiveOrZero]
    public ?int $sortOrder = null;

    public ?bool $active = null;
}
