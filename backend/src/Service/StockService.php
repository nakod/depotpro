<?php

namespace App\Service;

use App\Entity\Site;
use App\Entity\StockMovement;
use App\Entity\Product;
use App\Entity\Stock;
use App\Enum\StockMovementType;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;

/**
 * SEULE porte d'écriture du journal de stock (modèle I*Service) : chaque
 * mouvement met à jour le cache dp_stock dans la même transaction, sous
 * verrou de ligne, pour rester exact sous écritures concurrentes.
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
        Product $product,
        StockMovementType $type,
        int $deltaFull,
        int $deltaEmpty,
        ?string $sourceType = null,
        ?string $sourceId = null,
        ?string $label = null,
        ?\DateTimeImmutable $occurredAt = null,
    ): StockMovement {
        if (!$product->isDeposit()) {
            $deltaEmpty = 0;
        }
        $mouvement = (new StockMovement($site, $product, $type, $deltaFull, $deltaEmpty))
            ->setSource($sourceType, $sourceId)
            ->setLabel($label)
            ->setOccurredAt($occurredAt);
        $this->em->persist($mouvement);

        $stock = $this->verrouiller($site, $product);
        $oldValues = $stock->getFullCrates();
        $stock->apply($deltaFull, $deltaEmpty);

        if ($deltaFull < 0) {
            if ($stock->getFullCrates() < 0) {
                $this->alertes->stockNegatif($site, $product, $stock->getFullCrates(), $sourceType, $sourceId);
            } elseif ($stock->getAlertThreshold() > 0 && $stock->getFullCrates() < $stock->getAlertThreshold() && $oldValues >= $stock->getAlertThreshold()) {
                $this->alertes->stockBas($site, $product, $stock->getFullCrates(), $stock->getAlertThreshold());
            }
        }

        return $mouvement;
    }

    /** Ligne de stock verrouillée (créée au besoin). */
    public function verrouiller(Site $site, Product $product): Stock
    {
        $stock = $this->em->getRepository(Stock::class)->findOneBy(['site' => $site, 'product' => $product]);
        if (null === $stock) {
            $stock = new Stock($site, $product);
            $this->em->persist($stock);
            $this->em->flush();
        }
        if ($this->em->getConnection()->isTransactionActive()) {
            $this->em->refresh($stock, LockMode::PESSIMISTIC_WRITE);
        }

        return $stock;
    }

    /**
     * Recalcule les stocks d'un dépôt depuis le journal.
     *
     * @return array<int, array{produit:string, cache:array{int,int}, journal:array{int,int}}> écarts trouvés
     */
    public function reconstruire(Site $site, bool $corriger = true): array
    {
        $rows = $this->em->createQueryBuilder()
            ->select('IDENTITY(m.product) AS product, SUM(m.deltaFull) AS fullCrates, SUM(m.deltaEmpty) AS emptyCrates')
            ->from(StockMovement::class, 'm')
            ->where('m.site = :d')->setParameter('d', $site->getId(), 'uuid')
            ->groupBy('m.product')
            ->getQuery()->getArrayResult();
        $journal = [];
        foreach ($rows as $r) {
            $journal[$this->idHex($r['product'])] = [(int) $r['fullCrates'], (int) $r['emptyCrates']];
        }

        $ecarts = [];
        foreach ($this->em->getRepository(Stock::class)->findBy(['site' => $site]) as $stock) {
            $id = $this->idHex($stock->getProduct()->getId()->toBinary());
            [$p, $v] = $journal[$id] ?? [0, 0];
            unset($journal[$id]);
            if ($p !== $stock->getFullCrates() || $v !== $stock->getEmptyCrates()) {
                $ecarts[] = ['product' => (string) $stock->getProduct()->getName(), 'cache' => [$stock->getFullCrates(), $stock->getEmptyCrates()], 'journal' => [$p, $v]];
                if ($corriger) {
                    $stock->overwrite($p, $v);
                }
            }
        }
        foreach ($journal as $id => [$p, $v]) {
            $product = $this->em->getRepository(Product::class)->find(\Symfony\Component\Uid\Uuid::fromBinary(hex2bin($id)));
            if (null === $product) {
                continue;
            }
            $ecarts[] = ['product' => (string) $product->getName(), 'cache' => [0, 0], 'journal' => [$p, $v]];
            if ($corriger) {
                $stock = new Stock($site, $product);
                $stock->overwrite($p, $v);
                $this->em->persist($stock);
            }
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
