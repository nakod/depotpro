<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Device;
use App\Entity\SyncOperation;
use App\Enum\SyncOperationStatus;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * GET /api/devices/{id}/sync : dernière synchro, opérations rejetées
 * ou en conflit (gérant, Support en impersonation).
 *
 * @implements ProviderInterface<JsonResponse>
 */
class DeviceSyncProvider implements ProviderInterface
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): JsonResponse
    {
        $device = $this->em->find(Device::class, $uriVariables['id']);
        if (null === $device) {
            throw new NotFoundHttpException('Appareil inconnu.');
        }

        return new JsonResponse(self::state($this->em, $device));
    }

    public static function state(EntityManagerInterface $em, Device $device): array
    {
        $repo = $em->getRepository(SyncOperation::class);
        $problemes = $repo->createQueryBuilder('o')
            ->andWhere('o.device = :a')->setParameter('a', $device->getId(), 'uuid')
            ->andWhere('o.status IN (:s)')->setParameter('s', [SyncOperationStatus::REJECTED->value, SyncOperationStatus::CONFLICT->value])
            ->orderBy('o.receivedAt', 'DESC')->setMaxResults(50)->getQuery()->getResult();
        $total = (int) $repo->createQueryBuilder('o')->select('COUNT(o.id)')
            ->andWhere('o.device = :a')->setParameter('a', $device->getId(), 'uuid')->getQuery()->getSingleScalarResult();

        return [
            'device' => $device->getId()->toRfc4122(),
            'label' => $device->getLabel(),
            'active' => $device->isActive(),
            'lastSyncAt' => $device->getLastSyncAt()?->format(\DATE_ATOM),
            'receivedOperations' => $total,
            'problems' => array_map(static fn (SyncOperation $o) => $o->result() + ['receivedAt' => $o->getReceivedAt()->format(\DATE_ATOM)], $problemes),
        ];
    }
}
