<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\AsDecorator;
use Symfony\Component\DependencyInjection\Attribute\AutowireDecorated;

/**
 * Chaque écriture de l'API s'exécute dans une seule transaction, processeurs
 * compris : tout ou rien (modèle auto-moto). C'est aussi ce qui garantit une
 * numérotation sans trou. Exception : POST /api/sync gère une transaction
 * par opération (App\Service\SyncService).
 *
 * @implements ProcessorInterface<mixed, mixed>
 */
#[AsDecorator('api_platform.state_processor.locator')]
class TransactionalProcessor implements ProcessorInterface
{
    /**
     * @param ProcessorInterface<mixed, mixed> $inner
     */
    public function __construct(
        #[AutowireDecorated]
        private readonly ProcessorInterface $inner,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        if ('sync' === $operation->getName()) {
            return $this->inner->process($data, $operation, $uriVariables, $context);
        }

        return $this->em->getConnection()->transactional(
            fn () => $this->inner->process($data, $operation, $uriVariables, $context),
        );
    }
}
