<?php

namespace App\State\Processor;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Site;
use App\Entity\Subscription;
use App\Repository\SiteRepository;
use App\Repository\SubscriptionRepository;
use App\Service\AuditLogger;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

/**
 * Super-admin : ajout d'un site à une compagnie existante et mise à jour /
 * suspension. La création de la compagnie (premier site + propriétaire) passe
 * par POST /api/admin/companies (AdminCompanyProcessor).
 *
 * Le nombre de sites est borné par l'abonnement de la compagnie
 * (dp_subscription.sites_allowed).
 *
 * @implements ProcessorInterface<Site, Site>
 */
class AdminSiteProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteRepository $sites,
        private readonly SubscriptionRepository $subscriptions,
        private readonly AuditLogger $audit,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Site
    {
        $creation = $operation instanceof Post;
        if ($creation) {
            $company = $data->getCompany() ?? throw new UnprocessableEntityHttpException('Renseignez la compagnie de ce site.');
            $sub = $this->subscriptions->findActiveForCompany($company);
            if (null !== $sub && $sub->getSitesAllowed() > 0) {
                $actuels = $this->sites->count(['company' => $company]);
                if ($actuels >= $sub->getSitesAllowed()) {
                    throw new UnprocessableEntityHttpException(\sprintf('Abonnement limité à %d site(s) : choisissez un pack supérieur pour en ajouter.', $sub->getSitesAllowed()));
                }
            }
        }

        $this->audit->journaliser($creation ? 'site.create' : 'site.update', null, null, 'site', $data->getId()->toRfc4122(), null, ['name' => $data->getName(), 'status' => $data->getStatus()->value]);
        $this->em->persist($data);
        $this->em->flush();

        return $data;
    }
}
