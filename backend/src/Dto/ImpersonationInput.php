<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class ImpersonationInput
{
    /** Identifiant (UUID) de l'utilisateur ciblé. */
    #[Assert\NotBlank]
    #[Assert\Uuid]
    public ?string $target = null;

    /** Obligatoire : n° de ticket d'assistance ou explication. */
    #[Assert\NotBlank(message: 'Le motif est obligatoire.')]
    #[Assert\Length(min: 5, max: 255, minMessage: 'Motif trop court (5 caractères minimum).')]
    public ?string $reason = null;

    /** Session en écriture : Super-admin uniquement. */
    public bool $entry = false;

    /** Dépôt de la cible (si elle en a plusieurs). */
    #[Assert\Uuid]
    public ?string $site = null;
}
