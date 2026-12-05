<?php

namespace App\Service;

use App\Entity\Site;
use App\Entity\SiteProduct;
use App\Entity\StockMovement;
use App\Enum\StockMovementType;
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

        if ($deltaFull < 0) {
            if ($stock->getFullCrates() < 0) {
                $this->alertes->stockNegatif($site, $siteProduct->getProduct(), $stock->getFullCrates(), $sourceType, $sourceId);
            } elseif ($stock->getAlertThreshold() > 0 && $stock->getFullCrates() < $stock->getAlertThreshold() && $oldValues >= $stock->getAlertThreshold()) {
                $this->alertes->stockBas($site, $siteProduct->getProduct(), $stock->getFullCrates(), $stock->getAlertThreshold());
            }
        }

        return $mouvement;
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
