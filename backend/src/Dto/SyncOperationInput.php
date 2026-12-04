<?php

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

final class SyncOperationInput
{
    /** Identifiant de l'opération, choisi par l'appareil (UUID). */
    #[Assert\NotBlank]
    #[Assert\Uuid]
    public ?string $id = null;

    #[Assert\NotBlank]
    public ?string $type = null;

    /** Contenu (même format que l'appel en ligne correspondant). */
    public array $payload = [];

    /** Heure de l'appareil. */
    public ?\DateTimeImmutable $occurredAt = null;
}
