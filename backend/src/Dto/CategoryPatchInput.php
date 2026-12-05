<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/** Modification d'une catégorie par le Super-admin (champs facultatifs). */
final class CategoryPatchInput
{
    #[Assert\Length(max: 80)]
    public ?string $label = null;

    #[Assert\PositiveOrZero]
    public ?int $sortOrder = null;

    public ?bool $active = null;
}
