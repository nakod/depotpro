<?php

namespace App\Service;

use App\Entity\Site;
use App\Entity\SiteProduct;
use App\Entity\StockCountLine;
use App\Entity\StockMovement;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Enum\StockCountStatus;
use App\Enum\StockMovementType;
use App\Utils\Constants;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;

/**
 * SEULE porte d'écriture du journal de stock (modèle I*Service) : chaque
 * mouvement met à jour le stock de dp_site_product dans la même transaction,
 * sous verrou de ligne, pour rester exact sous écritures concurrentes.
 */
class StockService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AlertService $alertes,
    ) {
    }

    public function mouvement(
        Site $site,
        SiteProduct $siteProduct,
        StockMovementType $type,
        int $deltaFull,
        int $deltaEmpty,
        ?string $sourceType = null,
        ?string $sourceId = null,
        ?string $label = null,
        ?\DateTimeImmutable $occurredAt = null,
    ): StockMovement {
        if (!$siteProduct->isDeposit()) {
            $deltaEmpty = 0;
        }
        $mouvement = (new StockMovement($site, $siteProduct, $type, $deltaFull, $deltaEmpty))
            ->setSource($sourceType, $sourceId)
            ->setLabel($label)
            ->setOccurredAt($occurredAt);
        $this->em->persist($mouvement);

        $stock = $this->verrouiller($site, $siteProduct);
        $oldValues = $stock->getFullCrates();
        $stock->apply($deltaFull, $deltaEmpty);

        if (null !== $occurredAt && (0 !== $deltaFull || 0 !== $deltaEmpty)
            && !\in_array($type, [StockMovementType::STOCK_COUNT, StockMovementType::STOCK_COUNT_CORRECTION], true)) {
            $this->corrigerInventaire($site, $siteProduct, $deltaFull, $deltaEmpty, $occurredAt);
        }

        if ($deltaFull < 0) {
            if ($stock->getFullCrates() < 0) {
                $this->alertes->stockNegatif($site, $siteProduct->getProduct(), $stock->getFullCrates(), $sourceType, $sourceId);
            } elseif ($stock->getAlertThreshold() > 0 && $stock->getFullCrates() < $stock->getAlertThreshold() && $oldValues >= $stock->getAlertThreshold()) {
                $this->alertes->stockBas($site, $siteProduct->getProduct(), $stock->getFullCrates(), $stock->getAlertThreshold());
            }
        }

        return $mouvement;
    }

    /**
     * Opération faite AVANT le comptage d'une ligne d'inventaire déjà validée,
     * mais reçue après (vente hors ligne synchronisée en retard) : l'attendu
     * relevé à la validation était faux. On corrige la première ligne validée
     * comptée à cette heure ou après : écart recalculé, mouvement « correction
     * d'inventaire » de sens contraire, alerte. Le stock final est juste.
     */
    private function corrigerInventaire(Site $site, SiteProduct $siteProduct, int $deltaFull, int $deltaEmpty, \DateTimeImmutable $occurredAt): void
    {
        /** @var StockCountLine|null $line */
        $line = $this->em->createQueryBuilder()
            ->select('l')->from(StockCountLine::class, 'l')->join('l.stockCount', 'c')
            ->where('l.siteProduct = :sp')->setParameter('sp', $siteProduct->getId(), 'uuid')
            ->andWhere('c.site = :site')->setParameter('site', $site->getId(), 'uuid')
            ->andWhere('c.status = :st')->setParameter('st', StockCountStatus::VALIDATED->value)
            ->andWhere('l.countedAt >= :at')->setParameter('at', $occurredAt)
            ->orderBy('l.countedAt', 'ASC')
            ->setMaxResults(1)
            ->getQuery()->getOneOrNullResult();
        if (null === $line) {
            return;
        }
        $deposit = $siteProduct->isDeposit() ? $site->getCrateDeposit() : 0;
        $before = [$line->getDiscrepancyFull() ?? 0, $line->getDiscrepancyEmpty() ?? 0];
        $line->correct($deltaFull, $deltaEmpty, $siteProduct->getPurchasePrice(), $deposit);
        $count = $line->getStockCount();
        $id = $count->getId()->toRfc4122();
        // Le stock vient d'être modifié en mémoire : l'écrire avant de le reverrouiller.
        $this->em->flush();
        $this->mouvement($site, $siteProduct, StockMovementType::STOCK_COUNT_CORRECTION,
            ($line->getDiscrepancyFull() ?? 0) - $before[0], ($line->getDiscrepancyEmpty() ?? 0) - $before[1],
            Constants::SOURCE_INVENTAIRE, $id, 'Correction inventaire '.$count->getNumber().' (opération synchronisée en retard)');
        $this->alertes->creer($site, AlertType::STOCK_COUNT_CORRECTED, AlertSeverity::INFO,
            \sprintf('Inventaire %s corrigé : une opération du %s sur %s est arrivée après la validation. Écart recalculé : %+d (au lieu de %+d).',
                $count->getNumber(), $occurredAt->format('d/m/Y H:i'), AlertService::product($siteProduct->getProduct()), $line->getDiscrepancyFull() ?? 0, $before[0]),
            Constants::SOURCE_INVENTAIRE, $id);
    }

    /** Fiche du catalogue verrouillée. */
    public function verrouiller(Site $site, SiteProduct $siteProduct): SiteProduct
    {
        if ($this->em->getConnection()->isTransactionActive()) {
            $this->em->refresh($siteProduct, LockMode::PESSIMISTIC_WRITE);
        }

        return $siteProduct;
    }

    /**
     * Recalcule les stocks d'un dépôt depuis le journal.
     *
     * @return array<int, array{produit:string, cache:array{int,int}, journal:array{int,int}}> écarts trouvés
     */
    public function reconstruire(Site $site, bool $corriger = true): array
    {
        $rows = $this->em->createQueryBuilder()
            ->select('IDENTITY(m.siteProduct) AS siteProduct, SUM(m.deltaFull) AS fullCrates, SUM(m.deltaEmpty) AS emptyCrates')
            ->from(StockMovement::class, 'm')
            ->where('m.site = :d')->setParameter('d', $site->getId(), 'uuid')
            ->groupBy('m.siteProduct')
            ->getQuery()->getArrayResult();
        $journal = [];
        foreach ($rows as $r) {
            $journal[$this->idHex($r['siteProduct'])] = [(int) $r['fullCrates'], (int) $r['emptyCrates']];
        }

        $ecarts = [];
        foreach ($this->em->getRepository(SiteProduct::class)->findBy(['site' => $site]) as $stock) {
            $id = $this->idHex($stock->getId()->toBinary());
            [$p, $v] = $journal[$id] ?? [0, 0];
            unset($journal[$id]);
            if ($p !== $stock->getFullCrates() || $v !== $stock->getEmptyCrates()) {
                $ecarts[] = ['product' => (string) $stock->getName(), 'cache' => [$stock->getFullCrates(), $stock->getEmptyCrates()], 'journal' => [$p, $v]];
                if ($corriger) {
                    $stock->overwrite($p, $v);
                }
            }
        }
        foreach ($journal as $id => [$p, $v]) {
            $ecarts[] = ['product' => 'Produit inconnu', 'cache' => [0, 0], 'journal' => [$p, $v]];
        }
        if ($corriger) {
            $this->em->flush();
        }

        return $ecarts;
    }

    private function idHex(mixed $value): string
    {
        if ($value instanceof \Symfony\Component\Uid\Uuid) {
            return bin2hex($value->toBinary());
        }
        $value = (string) $value;

        return 16 === \strlen($value) ? bin2hex($value) : bin2hex(\Symfony\Component\Uid\Uuid::fromString($value)->toBinary());
    }
}
