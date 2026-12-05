<?php

namespace App\Dto;

use App\Entity\Category;
use Symfony\Component\Validator\Constraints as Assert;

/** Produit introuvable : créé dans le catalogue générique puis ajouté au site. */
final class NewProductInput
{
    #[Assert\NotBlank(message: 'Le nom est obligatoire.')]
    #[Assert\Length(max: 120)]
    public ?string $name = null;

    #[Assert\NotBlank(message: 'Le format est obligatoire.')]
    #[Assert\Length(max: 80)]
    public ?string $format = null;

    public ?Category $category = null;

    /** Libellé d'une nouvelle catégorie (ou d'une catégorie existante écrite autrement). */
    #[Assert\Length(max: 80)]
    public ?string $newCategory = null;

    public bool $deposit = true;
}
