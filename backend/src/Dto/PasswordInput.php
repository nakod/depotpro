<?php

namespace App\Dto;

use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * PATCH /api/me/password : code personnel (compte dépôt, 4 chiffres) ou
 * mot de passe (compte plateforme). Le format dépend du compte : il est
 * contrôlé par App\Service\CodeAccesService.
 */
final class PasswordInput
{
    /** Code ou mot de passe actuel ; inutile à la première connexion (code provisoire). */
    #[Groups(['me:write'])]
    public ?string $oldSecret = null;

    #[Assert\NotBlank]
    #[Assert\Length(max: 4096)]
    #[Groups(['me:write'])]
    public ?string $newSecret = null;
}
