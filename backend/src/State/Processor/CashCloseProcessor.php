<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\CashCloseInput;
use App\Entity\CashSession;
use App\Service\CashService;

/**
 * @implements ProcessorInterface<CashCloseInput, SessionCaisse>
 */
class CashCloseProcessor implements ProcessorInterface
{
    use ReadDataTrait;

    public function __construct(private readonly CashService $caisse)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CashSession
    {
        return $this->caisse->close($this->lu($context, CashSession::class), (int) $data->countedCash, $data->justification, $data->occurredAt);
    }
}
