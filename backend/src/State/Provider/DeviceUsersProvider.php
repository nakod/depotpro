<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Device;
use App\Repository\MembershipRepository;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * GET /api/devices/{id}/users : utilisateurs autorisés sur
 * l'appareil (membres actifs du dépôt) avec l'EMPREINTE bcrypt de leur PIN,
 * que la PWA vérifie sans réseau. Jamais pendant une impersonation.
 *
 * @implements ProviderInterface<JsonResponse>
 */
class DeviceUsersProvider implements ProviderInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MembershipRepository $memberships,
        private readonly SiteContext $context,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): JsonResponse
    {
        if (null !== $this->context->getImpersonation()) {
            throw new AccessDeniedHttpException("Indisponible pendant une session d'assistance.");
        }
        $device = $this->em->find(Device::class, $uriVariables['id']);
        if (null === $device) {
            throw new NotFoundHttpException('Appareil inconnu.');
        }
        if (!$device->isActive()) {
            throw new AccessDeniedHttpException('Cet appareil a été désactivé.');
        }
        $out = [];
        foreach ($this->memberships->findPourSite($device->getSite()) as $m) {
            $u = $m->getUser();
            if (!$m->isActive() || !$u->isActive()) {
                continue;
            }
            $id = $u->getId()->toRfc4122();
            $out[$id] ??= [
                'id' => $id,
                'name' => $u->getFullName(),
                'phone' => $u->getPhone(),
                'role' => $m->getRole()->value,
                'roles' => [],
                'pin' => $u->getPinHash(),
                'shift' => $u->getShift()?->value,
            ];
            $out[$id]['roles'][] = $m->getRole()->securityRole();
        }

        return new JsonResponse(['device' => $device->getId()->toRfc4122(), 'users' => array_values($out)]);
    }
}
