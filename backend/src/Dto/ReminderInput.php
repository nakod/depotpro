<?php

namespace App\Dto;

use Symfony\Component\Serializer\Attribute\Groups;

final class ReminderInput
{
    /** Message libre (sinon message type avec solde et casiers dus). */
    #[Groups(['customer:action'])]
    public ?string $message = null;
}
