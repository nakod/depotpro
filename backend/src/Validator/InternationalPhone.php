<?php

namespace App\Validator;

use Symfony\Component\Validator\Constraint;

/**
 * Numéro E.164 d'un pays actif, de longueur admise (App\Service\TelephoneService).
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
class InternationalPhone extends Constraint
{
}
