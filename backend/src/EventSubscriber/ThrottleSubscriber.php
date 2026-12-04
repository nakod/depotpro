<?php

namespace App\EventSubscriber;

use App\Service\Throttle;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAuthenticationException;
use Symfony\Component\Security\Http\Event\CheckPassportEvent;
use Symfony\Component\Security\Http\Event\LoginFailureEvent;
use Symfony\Component\Security\Http\Event\LoginSuccessEvent;

/**
 * Limitation de débit de la connexion (modèle auto-moto) : 5 échecs pour un
 * même identifiant et une même IP bloquent la connexion 15 minutes.
 */
class ThrottleSubscriber implements EventSubscriberInterface
{
    public function __construct(
        private readonly Throttle $throttle,
        private readonly RequestStack $requestStack,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            CheckPassportEvent::class => ['onCheckPassport', 2048],
            LoginFailureEvent::class => 'onFailure',
            LoginSuccessEvent::class => 'onSuccess',
        ];
    }

    public function onCheckPassport(CheckPassportEvent $event): void
    {
        if ('main' !== $event->getAuthenticator()::class && !str_contains($event->getAuthenticator()::class, 'JsonLogin')) {
            return;
        }
        if ($this->throttle->estBloque($this->cle())) {
            throw new CustomUserMessageAuthenticationException('Trop de tentatives. Réessayez dans 15 minutes.');
        }
    }

    public function onFailure(LoginFailureEvent $event): void
    {
        if (str_contains($event->getAuthenticator()::class, 'JsonLogin')) {
            $this->throttle->echec($this->cle());
        }
    }

    public function onSuccess(LoginSuccessEvent $event): void
    {
        if (str_contains($event->getAuthenticator()::class, 'JsonLogin')) {
            $this->throttle->reinitialiser($this->cle());
        }
    }

    private function cle(): string
    {
        $request = $this->requestStack->getCurrentRequest();
        $body = json_decode((string) $request?->getContent(), true);
        $username = \is_array($body) ? (string) ($body['username'] ?? '') : '';

        return mb_strtolower($username).'|'.($request?->getClientIp() ?? '-');
    }
}
