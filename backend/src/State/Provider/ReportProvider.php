<?php

namespace App\State\Provider;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Company;
use App\Entity\Site;
use App\Entity\CashSession;
use App\Enum\MemberRole;
use App\Repository\MembershipRepository;
use App\Repository\CashSessionRepository;
use App\Service\CashService;
use App\Service\SiteContext;
use App\Service\ReportService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Tableau de bord, rapports de ventes (JSON ou CSV) et rapport de caisse.
 *
 * @implements ProviderInterface<Response>
 */
class ReportProvider implements ProviderInterface
{
    public function __construct(
        private readonly ReportService $rapports,
        private readonly CashService $caisse,
        private readonly SiteContext $context,
        private readonly MembershipRepository $memberships,
        private readonly CashSessionRepository $sessions,
        private readonly EntityManagerInterface $em,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): Response
    {
        $request = $context['request'];
        $q = $request->query;

        switch ($operation->getName()) {
            case 'dashboard':
                $date = $q->get('date') ? new \DateTimeImmutable((string) $q->get('date')) : new \DateTimeImmutable('today');

                return new JsonResponse($this->rapports->tableauDeBord($this->sites($q->get('site'), $q->get('company')), $date));

            case 'sales_report':
                $periode = \in_array($q->get('period'), ['day', 'week', 'month', 'quarter'], true) ? (string) $q->get('period') : 'week';
                $rapport = $this->rapports->ventes($this->sites($q->get('site'), $q->get('company')), $periode);

                return 'csv' === $q->get('format') ? $this->csv($rapport) : new JsonResponse($rapport);

            case 'cash_report':
                $id = (string) $q->get('session', '');
                $session = Uuid::isValid($id)
                    ? $this->em->find(CashSession::class, Uuid::fromString($id))
                    : $this->sessions->findOuvertePour($this->context->utilisateurGere());
                if (null === $session) {
                    throw new NotFoundHttpException('Session de caisse introuvable.');
                }
                if (!$this->context->isManager() && !$session->getUser()?->getId()->equals($this->context->getUser()?->getId())) {
                    throw new AccessDeniedHttpException('Vous ne pouvez consulter que votre caisse.');
                }

                return new JsonResponse($this->caisse->rapport($session));
        }

        throw new NotFoundHttpException();
    }

    /**
     * Sites du rapport :
     *  - Super-admin (consultation, lecture seule) : paramètre « company »
     *    obligatoire, puis « site » (UUID) ou tous les sites de la compagnie ;
     *  - OWNER / DIRECTOR : « all » ou un site de la compagnie ; sans site actif
     *    (vue « Tous les sites »), tous les sites par défaut ;
     *  - autres rôles : le site actif.
     *
     * @return Site[]
     */
    private function sites(mixed $demande, mixed $companyDemandee = null): array
    {
        $repo = $this->em->getRepository(Site::class);
        if ($this->context->isGranted('ROLE_SUPER_ADMIN')) {
            if (!\is_string($companyDemandee) || !Uuid::isValid($companyDemandee)) {
                throw new BadRequestHttpException('Choisissez une compagnie (paramètre « company »).');
            }
            $company = $this->em->find(Company::class, Uuid::fromString($companyDemandee)) ?? throw new NotFoundHttpException('Compagnie introuvable.');

            return $this->choisir($repo->findBy(['company' => $company], ['name' => 'ASC']), $demande);
        }

        $site = $this->context->getSite();
        if (!$this->context->isGranted('ROLE_DIRECTOR')) {
            if (null !== $demande && '' !== $demande && $demande !== $site?->getId()->toRfc4122()) {
                throw new AccessDeniedHttpException('La vue multi-sites est réservée au propriétaire et au directeur.');
            }

            return [$this->context->requireDepot()];
        }
        $siens = $repo->findBy(['company' => $this->context->requireCompany()], ['name' => 'ASC']);
        if ((null === $demande || '' === $demande) && null !== $site) {
            return [$site];
        }

        return $this->choisir($siens, $demande);
    }

    /**
     * @param Site[] $siens
     *
     * @return Site[]
     */
    private function choisir(array $siens, mixed $demande): array
    {
        if ([] === $siens) {
            throw new NotFoundHttpException("Cette compagnie n'a encore aucun site.");
        }
        if (null === $demande || '' === $demande || 'all' === $demande) {
            return $siens;
        }
        foreach ($siens as $d) {
            if ($d->getId()->toRfc4122() === $demande) {
                return [$d];
            }
        }

        throw new AccessDeniedHttpException("Ce site n'appartient pas à cette compagnie.");
    }

    private function csv(array $rapport): Response
    {
        $f = fopen('php://temp', 'r+');
        fwrite($f, "\xEF\xBB\xBF");
        fputcsv($f, ['Rapport des ventes', $rapport['from'].' au '.$rapport['to']], ';', '"', '');
        fputcsv($f, ['Chiffre d\'affaires', $rapport['revenue']], ';', '"', '');
        fputcsv($f, ['Marge', $rapport['margin']], ';', '"', '');
        fputcsv($f, ['Ventes', $rapport['salesCount']], ';', '"', '');
        fputcsv($f, ['Casiers', $rapport['crates']], ';', '"', '');
        fputcsv($f, [], ';', '"', '');
        fputcsv($f, ['Produit', 'Format', 'Casiers', 'CA', 'Marge'], ';', '"', '');
        foreach ($rapport['salesByProduct'] as $l) {
            fputcsv($f, [$l['product'], $l['format'], $l['crates'], $l['revenue'], $l['margin']], ';', '"', '');
        }
        fputcsv($f, [], ';', '"', '');
        fputcsv($f, ['Vendeur', 'Ventes', 'CA'], ';', '"', '');
        foreach ($rapport['sellers'] as $l) {
            fputcsv($f, [$l['seller'], $l['sales'], $l['revenue']], ';', '"', '');
        }
        fputcsv($f, [], ';', '"', '');
        fputcsv($f, ['Casiers consignés sortis', $rapport['crateFlows']['issued']], ';', '"', '');
        fputcsv($f, ['Vides rendus', $rapport['crateFlows']['returned']], ';', '"', '');
        fputcsv($f, ['Consigne encaissée', $rapport['crateFlows']['depositPaid']], ';', '"', '');
        fputcsv($f, ['Casiers au compte des clients', $rapport['crateFlows']['onAccount']], ';', '"', '');
        fputcsv($f, [], ';', '"', '');
        fputcsv($f, ['Date', 'CA'], ';', '"', '');
        foreach ($rapport['trend'] as $l) {
            fputcsv($f, [$l['date'], $l['revenue']], ';', '"', '');
        }
        rewind($f);
        $contenu = stream_get_contents($f);

        return new Response($contenu, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="rapport-ventes-'.$rapport['period'].'.csv"',
        ]);
    }
}
