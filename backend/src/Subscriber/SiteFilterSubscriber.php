<?php

namespace App\Subscriber;

use App\Doctrine\Filter\SiteFilter;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Active le filtre de compagnie/site juste après l'authentification (pare-feu :
 * priorité 8), avant la lecture des ressources par API Platform.
 *  - membre d'une compagnie (y compris sous impersonation) : filtre sur sa
 *    compagnie, et sur son site s'il est entré dans un site ; OWNER /
 *    DIRECTOR sans site actif : tous les sites de la compagnie (lecture) ;
 *  - compte plateforme sans compagnie (Super-admin, Support) : pas de filtre ;
 *  - compte sans aucune compagnie : filtre sur des identifiants nuls, il ne
 *    voit rien.
 */
class SiteFilterSubscriber implements EventSubscriberInterface
{
    private const AUCUN = '00000000000000000000000000000000';

    public function __construct(
        private readonly Security $security,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::REQUEST => ['onKernelRequest', 6]];
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            return;
        }

        $company = $user->getActiveCompany();
        if (null === $company && $user->isPlatform()) {
            return;
        }

        $site = $user->getActiveSite();
        $siteParam = match (true) {
            null !== $site => bin2hex($site->getId()->toBinary()),
            null !== $company && $user->hasCompanyRole() => SiteFilter::TOUS_LES_SITES,
            default => self::AUCUN,
        };
        $this->em->getFilters()
            ->enable('site')
            ->setParameter('company', $company ? bin2hex($company->getId()->toBinary()) : self::AUCUN)
            ->setParameter('site', $siteParam);
    }
}
