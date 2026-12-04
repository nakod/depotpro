<?php

namespace App\Subscriber;

use App\Entity\Subscription;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Modules par pack (Essentiel, Contrôle, Premium) : refus 403 explicite si le
 * module de la route n'est pas souscrit par le dépôt actif. Un dépôt sans
 * abonnement enregistré a accès à tout (installation, démonstration).
 */
class ModuleSubscriber implements EventSubscriberInterface
{
    /** Préfixe de route → module. */
    private const MODULES = [
        '#^/api/purchase_receipts#' => 'receipts',
        '#^/api/stock_counts#' => 'stock_counts',
        '#^/api/reports#' => 'reports',
        '#^/api/alerts#' => 'alerts',
    ];

    public function __construct(
        private readonly Security $security,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::REQUEST => ['onKernelRequest', 4]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }
        $user = $this->security->getUser();
        if (!$user instanceof User || null === ($company = $user->getActiveCompany())) {
            return;
        }
        $path = $event->getRequest()->getPathInfo();
        foreach (self::MODULES as $pattern => $module) {
            if (!preg_match($pattern, $path)) {
                continue;
            }
            $abonnement = $this->em->getRepository(Subscription::class)->findOneBy(['company' => $company->getId()->toBinary()], ['startsAt' => 'DESC']);
            if (null === $abonnement) {
                return;
            }
            if (!$abonnement->isEnVigueur()) {
                throw new AccessDeniedHttpException('Abonnement suspendu ou expiré : contactez DépôtPro.');
            }
            if (!\in_array($module, $abonnement->getActiveModules(), true)) {
                throw new AccessDeniedHttpException(\sprintf('Le module « %s » n\'est pas inclus dans votre pack %s.', $module, $abonnement->getPlan()->label()));
            }

            return;
        }
    }
}
