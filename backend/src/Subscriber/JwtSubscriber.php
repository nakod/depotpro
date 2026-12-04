<?php

namespace App\Subscriber;

use App\Entity\User;
use App\Logger\Log;
use App\Repository\DeviceRepository;
use App\Security\UserProvider;
use App\Service\AuditLogger;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Event\JWTCreatedEvent;
use Lexik\Bundle\JWTAuthenticationBundle\Events;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Choisit la compagnie et le site actifs à la connexion et au renouvellement
 * (modèle auto-moto JwtSubscriber, claims « company » et « site ») :
 * 1. champs « company » / « site » du corps (changement de contexte),
 * 2. sinon le contexte déjà actif,
 * 3. sinon le rattachement au rôle le plus fort (un OWNER / DIRECTOR arrive
 *    sur « tous les sites », site vide).
 * Ajoute l'appareil (champ « device » du corps) : un appareil désactivé est
 * refusé, un appareil d'un autre site est ignoré. Un jeton d'impersonation
 * (claim imp_session) garde ses propres claims.
 */
class JwtSubscriber implements EventSubscriberInterface
{
    public function __construct(
        private readonly RequestStack $requestStack,
        private readonly UserProvider $userProvider,
        private readonly DeviceRepository $appareils,
        private readonly EntityManagerInterface $em,
        private readonly AuditLogger $audit,
        private readonly Log $log,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            Events::JWT_CREATED => 'onJwtCreated',
            Events::AUTHENTICATION_SUCCESS => 'onAuthenticationSuccess',
        ];
    }

    public function onJwtCreated(JWTCreatedEvent $event): void
    {
        $user = $event->getUser();
        $payload = $event->getData();
        if (!$user instanceof User || isset($payload['imp_session'])) {
            return;
        }

        $body = $this->body();
        $companyRequested = $this->uuid($body['company'] ?? null);
        $siteRequested = $this->uuid($body['site'] ?? null);
        if (null !== $companyRequested || null !== $siteRequested) {
            if (!$this->userProvider->activerContexte($user, $companyRequested, $siteRequested)) {
                throw new AccessDeniedHttpException("Vous n'êtes pas membre de cette compagnie ou de ce dépôt.");
            }
        } elseif (null === $user->getActiveCompany()) {
            $this->userProvider->activerContexte($user);
        }

        $deviceId = $this->uuid($body['device'] ?? null);
        if (null !== $deviceId) {
            $device = $this->appareils->find($deviceId);
            if (null !== $device) {
                if (!$device->isActive()) {
                    throw new AccessDeniedHttpException('Cet appareil a été désactivé. Contactez votre gérant.');
                }
                if (null === $user->getActiveSite() || !$device->getSite()->getId()->equals($user->getActiveSite()->getId())) {
                    $device = null;
                }
            }
            $user->setActiveDevice($device);
        }

        $payload['company'] = $user->getActiveCompany()?->getId()->toRfc4122();
        $payload['site'] = $user->getActiveSite()?->getId()->toRfc4122();
        $payload['roles'] = $user->getRoles();
        $payload['device'] = $user->getDevice()?->getId()->toRfc4122();
        $event->setData($payload);
    }

    public function onAuthenticationSuccess(AuthenticationSuccessEvent $event): void
    {
        $user = $event->getUser();
        if (!$user instanceof User) {
            return;
        }

        $company = $user->getActiveCompany();
        $site = $user->getActiveSite();
        $data = $event->getData();
        $data['company'] = $company ? ['id' => $company->getId()->toRfc4122(), 'name' => $company->getName()] : null;
        $data['site'] = $site ? ['id' => $site->getId()->toRfc4122(), 'name' => $site->getName()] : null;
        $data['roles'] = $user->getRoles();
        $data['mustChangePassword'] = $user->isMustChangePassword();
        $event->setData($data);

        $request = $this->requestStack->getCurrentRequest();
        if (null !== $request && str_ends_with($request->getPathInfo(), '/auth/login')) {
            $user->setLastLoginAt(new \DateTimeImmutable());
            $this->audit->journaliser('login', $user, $site, 'user', $user->getId()->toRfc4122());
            $this->log->audit('Connexion', ['user' => $user->getUserIdentifier()]);
        }
        $this->em->flush();
    }

    private function body(): array
    {
        $request = $this->requestStack->getCurrentRequest();
        if (null === $request) {
            return [];
        }
        $body = json_decode((string) $request->getContent(), true);

        return \is_array($body) ? $body : $request->request->all();
    }

    private function uuid(mixed $value): ?Uuid
    {
        return \is_string($value) && Uuid::isValid($value) ? Uuid::fromString($value) : null;
    }
}
