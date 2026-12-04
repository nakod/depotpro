<?php

namespace App\Repository;

use App\Entity\Company;
use App\Entity\Membership;
use App\Entity\Site;
use App\Entity\User;
use App\Enum\MembershipStatus;
use App\Enum\SiteStatus;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\Uid\Uuid;

/**
 * @extends ServiceEntityRepository<Membership>
 */
class MembershipRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Membership::class);
    }

    /**
     * Rattachements actifs d'un compte (rôle de compagnie et de site), dans une
     * compagnie donnée ou (facultatif) un site donné. Rôle le plus fort en
     * premier. Les compagnies et sites suspendus sont exclus.
     *
     * @return Membership[]
     */
    public function findActifsPour(User $user, ?Uuid $companyId = null, ?Uuid $siteId = null): array
    {
        $em = $this->getEntityManager();
        $qb = $this->createQueryBuilder('m')
            ->addSelect('d', 'c')
            ->leftJoin('m.site', 'd')
            ->join('m.company', 'c')
            ->andWhere('m.user = :u')
            ->andWhere('m.status = :active')
            ->andWhere('c.status = :activeCompany')
            ->andWhere('d.id IS NULL OR d.status = :activeSite')
            ->setParameter('u', $user->getId(), 'uuid')
            ->setParameter('active', MembershipStatus::ACTIVE->value)
            ->setParameter('activeCompany', \App\Enum\CompanyStatus::ACTIVE->value)
            ->setParameter('activeSite', SiteStatus::ACTIVE->value);
        if (null !== $companyId) {
            $qb->andWhere('c.id = :company')->setParameter('company', $companyId, 'uuid');
        }
        if (null !== $siteId) {
            $qb->andWhere('d.id = :site')->setParameter('site', $siteId, 'uuid');
        }

        $result = $this->enLectureDirecte($em, function () use ($qb) {
            return $qb->getQuery()->getResult();
        });

        usort($result, static fn (Membership $a, Membership $b) => [
            $b->getRole()->poids(),
            $a->getCompany()?->getName() ?? '',
            $a->getSite()?->getName() ?? '',
        ] <=> [
            $a->getRole()->poids(),
            $b->getCompany()?->getName() ?? '',
            $b->getSite()?->getName() ?? '',
        ]);

        return $result;
    }

    /**
     * Rattachements (site) d'un dépôt, y compris les rôles de compagnie de la
     * compagnie du dépôt (OWNER / DIRECTOR) : les membres qui peuvent agir ici.
     *
     * @return Membership[]
     */
    public function findPourSite(Site $site): array
    {
        $em = $this->getEntityManager();
        $qb = $this->createQueryBuilder('m')
            ->addSelect('u')->join('m.user', 'u')
            ->andWhere('m.company = :company')->setParameter('company', $site->getCompany()?->getId(), 'uuid')
            ->andWhere('m.status = :active')->setParameter('active', MembershipStatus::ACTIVE->value)
            ->andWhere('m.site IS NULL OR m.site = :site')->setParameter('site', $site->getId(), 'uuid');

        return $this->enLectureDirecte($em, function () use ($qb) {
            return $qb->getQuery()->getResult();
        });
    }

    /**
     * Compagnies d'un compte (avec son rôle principal), pour GET /me.
     *
     * @return array<int, array{id:string, name:string, role:string}>
     */
    public function compagniesDe(User $user): array
    {
        $out = [];
        foreach ($this->findActifsPour($user) as $m) {
            $id = $m->getCompany()?->getId()->toRfc4122();
            if (null === $id) {
                continue;
            }
            $role = $m->getRole();
            if (!isset($out[$id]) || $role->poids() > \App\Enum\MemberRole::tryFrom($out[$id]['role'])?->poids()) {
                $out[$id] = ['id' => $id, 'name' => $m->getCompany()->getName(), 'role' => $role->value];
            }
        }

        return array_values($out);
    }

    private function enLectureDirecte(EntityManagerInterface $em, callable $fn): mixed
    {
        $filters = $em->getFilters();
        $active = $filters->isEnabled('site');
        $params = [];
        if ($active) {
            $filter = $filters->getFilter('site');
            $params = ['site' => $filter->getParameter('site'), 'company' => $filter->getParameter('company')];
            $filters->disable('site');
        }
        try {
            return $fn();
        } finally {
            if ($active) {
                $filters->enable('site')
                    ->setParameter('site', trim((string) $params['site'], "'"))
                    ->setParameter('company', trim((string) $params['company'], "'"));
            }
        }
    }
}
