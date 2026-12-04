<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Company;
use App\Entity\Device;
use App\Entity\Site;
use App\Entity\Membership;
use App\Entity\SyncOperation;
use App\Enum\SyncOperationStatus;
use App\Repository\SupportAssignmentRepository;
use App\Service\SiteContext;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Parcours du Support : compagnie, puis site, puis utilisateur ; et
 * diagnostic d'un site. Un Support ne voit que les sites qui lui sont confiés
 * (dp_support_depot) ; le Super-admin (diagnostic seulement) les voit tous.
 * Jamais de compte plateforme dans les cibles.
 *
 * @implements ProviderInterface<JsonResponse>
 */
class SupportProvider implements ProviderInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly SupportAssignmentRepository $supportDepots,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): JsonResponse
    {
        $q = trim((string) ($context['request']?->query->get('q') ?? ''));

        return new JsonResponse(match ($operation->getName()) {
            'support_companies' => $this->compagnies($q),
            'support_sites' => $this->sites($q, (string) ($context['request']?->query->get('company') ?? '')),
            'support_users' => $this->utilisateurs($this->site($uriVariables['id'] ?? null)),
            'support_diagnostic' => $this->diagnostic($this->site($uriVariables['id'] ?? null)),
            'support_search_users' => $this->rechercherUtilisateurs($q),
            default => throw new NotFoundHttpException(),
        });
    }

    /** @return string[]|null null = tous les dépôts (Super-admin) */
    private function confies(): ?array
    {
        $moi = $this->context->requireUser();

        return $moi->isSuperAdmin() ? null : $this->supportDepots->depotIdsPour($moi);
    }

    /** Compagnies ayant au moins un site confié (toutes pour le Super-admin). */
    private function compagnies(string $q): array
    {
        $qb = $this->em->getRepository(Company::class)->createQueryBuilder('c')
            ->join(Site::class, 'd', 'WITH', 'd.company = c')
            ->select('c.id AS id, c.name AS name, c.status AS status, COUNT(d.id) AS sites')
            ->groupBy('c.id')->orderBy('c.name', 'ASC')->setMaxResults(100);
        if ('' !== $q) {
            $qb->andWhere('c.name LIKE :q')->setParameter('q', '%'.$q.'%');
        }
        $confies = $this->confies();
        if (null !== $confies) {
            $qb->andWhere('d.id IN (:ids)')->setParameter('ids', array_map(static fn ($id) => Uuid::fromString($id)->toBinary(), $confies) ?: [str_repeat("\0", 16)]);
        }

        return array_map(static fn (array $c) => [
            'id' => ($c['id'] instanceof Uuid ? $c['id'] : Uuid::fromBinary($c['id']))->toRfc4122(),
            'name' => $c['name'],
            'status' => $c['status'] instanceof \BackedEnum ? $c['status']->value : (string) $c['status'],
            'sites' => (int) $c['sites'],
        ], $qb->getQuery()->getArrayResult());
    }

    private function sites(string $q, string $company = ''): array
    {
        $qb = $this->em->getRepository(Site::class)->createQueryBuilder('d')->orderBy('d.name', 'ASC')->setMaxResults(50);
        if (Uuid::isValid($company)) {
            $qb->andWhere('d.company = :company')->setParameter('company', Uuid::fromString($company), 'uuid');
        }
        if ('' !== $q) {
            $qb->andWhere('d.name LIKE :q OR d.city LIKE :q OR d.phone LIKE :q')->setParameter('q', '%'.$q.'%');
        }
        $confies = $this->confies();
        if (null !== $confies) {
            $qb->andWhere('d.id IN (:ids)')->setParameter('ids', array_map(static fn ($id) => Uuid::fromString($id)->toBinary(), $confies) ?: [str_repeat("\0", 16)]);
        }

        return array_map(static fn (Site $d) => [
            'id' => $d->getId()->toRfc4122(), 'name' => $d->getName(), 'city' => $d->getCity(), 'phone' => $d->getPhone(), 'status' => $d->getStatus()->value,
        ], $qb->getQuery()->getResult());
    }

    private function site(mixed $id): Site
    {
        $id = $id instanceof Uuid ? $id : (Uuid::isValid((string) $id) ? Uuid::fromString((string) $id) : null);
        $site = null !== $id ? $this->em->find(Site::class, $id) : null;
        if (null === $site) {
            throw new NotFoundHttpException('Dépôt introuvable.');
        }
        $confies = $this->confies();
        if (null !== $confies && !\in_array($site->getId()->toRfc4122(), $confies, true)) {
            throw new AccessDeniedHttpException('Ce dépôt ne vous est pas confié.');
        }

        return $site;
    }

    private function utilisateurs(Site $site): array
    {
        $out = [];
        foreach ($this->em->getRepository(Membership::class)->findPourSite($site) as $m) {
            $u = $m->getUser();
            if ($u->isPlatform()) {
                continue;
            }
            $out[] = [
                'id' => $u->getId()->toRfc4122(), 'name' => $u->getFullName(), 'phone' => $u->getPhone(),
                'role' => $m->getRole()->value, 'active' => $u->isActive() && $m->isActive(),
                'lastLoginAt' => $u->getLastLoginAt()?->format(\DATE_ATOM),
                'site' => ['id' => $site->getId()->toRfc4122(), 'name' => $site->getName()],
            ];
        }

        return $out;
    }

    private function rechercherUtilisateurs(string $q): array
    {
        if (mb_strlen($q) < 2) {
            return [];
        }
        $qb = $this->em->getRepository(Membership::class)->createQueryBuilder('m')
            ->join('m.user', 'u')->leftJoin('m.site', 'd')->addSelect('u', 'd')
            ->andWhere('u.platform = false')
            ->andWhere('u.name LIKE :q OR u.firstName LIKE :q OR u.phone LIKE :q')->setParameter('q', '%'.$q.'%')
            ->setMaxResults(50);
        $confies = $this->confies();
        if (null !== $confies) {
            $qb->andWhere('d.id IN (:ids)')->setParameter('ids', array_map(static fn ($id) => Uuid::fromString($id)->toBinary(), $confies) ?: [str_repeat("\0", 16)]);
        }

        return array_map(static fn (Membership $m) => [
            'id' => $m->getUser()->getId()->toRfc4122(), 'name' => $m->getUser()->getFullName(),
            'phone' => $m->getUser()->getPhone(), 'role' => $m->getRole()->value,
            'site' => $m->getSite() ? ['id' => $m->getSite()->getId()->toRfc4122(), 'name' => $m->getSite()->getName()] : null,
        ], $qb->getQuery()->getResult());
    }

    private function diagnostic(Site $site): array
    {
        $appareils = $this->em->getRepository(Device::class)->findBy(['site' => $site], ['label' => 'ASC']);
        $rejetees = (int) $this->em->getRepository(SyncOperation::class)->createQueryBuilder('o')->select('COUNT(o.id)')
            ->andWhere('o.site = :d')->setParameter('d', $site->getId(), 'uuid')
            ->andWhere('o.status IN (:s)')->setParameter('s', [SyncOperationStatus::REJECTED->value, SyncOperationStatus::CONFLICT->value])
            ->getQuery()->getSingleScalarResult();

        return [
            'site' => ['id' => $site->getId()->toRfc4122(), 'name' => $site->getName(), 'city' => $site->getCity(), 'status' => $site->getStatus()->value],
            'devices' => array_map(fn (Device $a) => DeviceSyncProvider::state($this->em, $a), $appareils),
            'rejectedOperations' => $rejetees,
            'users' => $this->utilisateurs($site),
        ];
    }
}
