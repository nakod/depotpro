<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Alert;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<Alert, Alerte>
 */
class AlertReadProcessor implements ProcessorInterface
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Alert
    {
        $data->markRead();
        $this->em->flush();

        return $data;
    }
}
