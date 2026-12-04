<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Device;
use App\Repository\DeviceRepository;
use App\Service\AuditLogger;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Enregistrement d'un appareil par le gérant : l'identifiant est celui
 * généré par la PWA à l'installation. Désactivation tracée.
 *
 * @implements ProcessorInterface<Device, Appareil>
 */
class DeviceProcessor implements ProcessorInterface
{
    use PersistTrait;

    public function __construct(
        private readonly DeviceRepository $appareils,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Device
    {
        if ($operation instanceof Post && null !== $data->identifier) {
            if (null !== $this->appareils->find($data->identifier)) {
                throw new ConflictHttpException('Cet appareil est déjà enregistré.');
            }
            $data->setId($data->identifier);
        }
        $this->audit->journaliser($operation instanceof Post ? 'device.register' : 'device.update', null, null, 'device', $data->getId()->toRfc4122(), null,
            ['label' => $data->getLabel(), 'prefixe' => $data->getTicketPrefix(), 'active' => $data->isActive()]);

        return $this->persist->process($data, $operation, $uriVariables, $context);
    }
}
