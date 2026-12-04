<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Dto\SyncBatch;
use App\Service\SyncService;
use Symfony\Component\HttpFoundation\JsonResponse;

/**
 * POST /api/sync : renvoie le résultat de chaque opération, dans l'ordre.
 *
 * @implements ProcessorInterface<SyncBatch, JsonResponse>
 */
class SyncProcessor implements ProcessorInterface
{
    public function __construct(private readonly SyncService $sync)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): JsonResponse
    {
        return new JsonResponse($this->sync->markProcessed($data));
    }
}
