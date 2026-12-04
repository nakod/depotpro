<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\SoftDeletableInterface;
use App\Service\AuditLogger;
use Doctrine\ORM\EntityManagerInterface;

/**
 * DELETE sur le référentiel : suppression logique (supprimeLe) pour que les
 * appareils hors ligne apprennent la suppression par updated[after].
 *
 * @implements ProcessorInterface<SoftDeletableInterface, null>
 */
class SoftDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        $data->softDelete();
        $this->audit->journaliser('delete', null, null, $data->getClassName(), $data->getId()->toRfc4122());
        $this->em->flush();

        return null;
    }
}
