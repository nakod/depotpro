<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\CashOpenInput;
use App\Entity\CashSession;
use App\Service\CashService;
use Symfony\Component\Uid\Uuid;

/**
 * @implements ProcessorInterface<CashOpenInput, SessionCaisse>
 */
class CashOpenProcessor implements ProcessorInterface
{
    public function __construct(private readonly CashService $caisse)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CashSession
    {
        return $this->caisse->ouvrir($data->openingFloat, null !== $data->id ? Uuid::fromString($data->id) : null, $data->occurredAt);
    }
}
