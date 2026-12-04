<?php

namespace App\Subscriber;

use App\Entity\BaseEntity;
use App\Entity\CompanyScopedInterface;
use App\Entity\CompanySharedInterface;
use App\Entity\SiteScopedInterface;
use App\Entity\SiteSharedInterface;
use App\Entity\OperationInterface;
use App\Entity\SoftDeletableInterface;
use App\Service\SiteContext;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PrePersistEventArgs;
use Doctrine\ORM\Event\PreUpdateEventArgs;
use Doctrine\ORM\Events;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Socle des écritures (modèle auto-moto EntitySubscriber) :
 *  - date `updated` tenue à jour ;
 *  - dépôt actif renseigné à la création d'une entité rattachée à un dépôt ;
 *  - auteur, appareil, impersonateur et heures renseignés sur les opérations ;
 *  - verrou optimiste : 409 si la version envoyée par l'appareil est dépassée.
 */
#[AsDoctrineListener(event: Events::prePersist)]
#[AsDoctrineListener(event: Events::preUpdate)]
class EntitySubscriber
{
    public function __construct(private readonly SiteContext $context)
    {
    }

    public function prePersist(PrePersistEventArgs $args): void
    {
        $entity = $args->getObject();

        if ($entity instanceof SiteScopedInterface && null === $entity->getSite() && !$entity instanceof SiteSharedInterface) {
            $entity->setSite($this->context->getSite());
        }

        if ($entity instanceof CompanyScopedInterface && null === $entity->getCompany() && !$entity instanceof CompanySharedInterface) {
            $entity->setCompany($this->context->getCompany());
        }

        if ($entity instanceof OperationInterface) {
            $now = new \DateTimeImmutable();
            $entity->setReceivedAt($entity->getReceivedAt() ?? $now);
            $entity->setOccurredAt($entity->getOccurredAt() ?? $now);
            if (null === $entity->getUser()) {
                $entity->setUser($this->context->utilisateurGere());
            }
            if (null === $entity->getDevice()) {
                $entity->setDevice($this->context->getDevice());
            }
            $imp = $this->context->getImpersonation();
            if (null !== $imp && null === $entity->getImpersonator()) {
                $entity->setImpersonator($args->getObjectManager()->getReference(\App\Entity\User::class, $imp->getImpersonatorId()));
            }
        }
    }

    public function preUpdate(PreUpdateEventArgs $args): void
    {
        $entity = $args->getObject();
        if ($entity instanceof SoftDeletableInterface) {
            $attendue = $entity->getExpectedVersion();
            if (null !== $attendue && $attendue !== $entity->getVersion()) {
                throw new ConflictHttpException(\sprintf('Cette fiche a été modifiée entre-temps (version %d, vous aviez la version %d). Rechargez-la.', $entity->getVersion(), $attendue));
            }
        }
        if ($entity instanceof BaseEntity) {
            $entity->touch();
        }
    }
}
