<?php

namespace App\Subscriber;

use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\OptimisticLockException;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Convertit les erreurs techniques en application/problem+json lisible
 * (modèle satis ApiExceptionSubscriber) : doublon → 409, verrou optimiste → 409.
 * Les autres erreurs restent gérées par API Platform (problem+json natif).
 */
class ApiExceptionSubscriber implements EventSubscriberInterface
{
    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::EXCEPTION => ['onException', 10]];
    }

    public function onException(ExceptionEvent $event): void
    {
        if (!str_starts_with($event->getRequest()->getPathInfo(), '/api')) {
            return;
        }
        $e = $event->getThrowable();
        while (null !== $e && !$e instanceof UniqueConstraintViolationException && !$e instanceof OptimisticLockException) {
            $e = $e->getPrevious();
        }
        if (null === $e) {
            return;
        }

        $detail = $e instanceof OptimisticLockException
            ? 'Cette fiche a été modifiée entre-temps. Rechargez-la.'
            : 'Cet enregistrement existe déjà (doublon).';
        $event->setResponse(new JsonResponse([
            'type' => '/errors/409',
            'title' => 'Conflit',
            'status' => 409,
            'detail' => $detail,
        ], 409, ['Content-Type' => 'application/problem+json']));
    }
}
