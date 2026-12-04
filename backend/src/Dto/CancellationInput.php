<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class CancellationInput
{
    #[Assert\NotBlank(message: "Le motif d'annulation est obligatoire.")]
    #[Assert\Length(min: 3, max: 255)]
    public ?string $reason = null;
}
