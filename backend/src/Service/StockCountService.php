<?php

namespace App\Service;

use App\Dto\CountLineInput;
use App\Dto\StockCountInput;
use App\Dto\StockCountRecountInput;
use App\Entity\Category;
use App\Entity\StockCount;
use App\Entity\StockCountLine;
use App\Entity\StockZone;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Enum\DiscrepancyReason;
use App\Enum\StockCountScope;
use App\Enum\StockCountStatus;
use App\Enum\StockMovementType;
use App\Repository\StockMovementRepository;
use App\Utils\Base;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Inventaire (point 21 de docs/ameliorations.md, maquettes inventaire.html et
 * nouvel-inventaire.html) :
 *  - compter (magasinier ou gérant, hors ligne possible, à l'aveugle), complet
 *    ou partiel, par zone si le site en a ; chaque ligne garde son heure ;
 *  - valider (gérant et plus, une AUTRE personne que le compteur, sauf le
 *    propriétaire) : l'attendu de chaque ligne est le stock À L'HEURE DU
 *    COMPTAGE (stock actuel − mouvements enregistrés depuis), l'écart corrige
 *    le stock actuel ; motif par écart ; ou renvoi de lignes en recomptage.
 */
class StockCountService
{
    /** Tolérance sur l'heure de l'appareil, avant l'ouverture de l'inventaire. */
    private const BORNE_AVANT = 'PT12H';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly StockService $stock,
        private readonly SiteProductService $catalogue,
        private readonly NumberingService $numbering,
        private readonly AlertService $alertes,
        private readonly StockMovementRepository $movements,
    ) {
    }

    public function compter(StockCountInput $in): StockCount
    {
        $site = $this->context->requireDepot();
        if (null !== $in->id && null !== $this->em->find(StockCount::class, Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Cet inventaire a déjà été enregistré.');
        }
        $scope = StockCountScope::tryFrom($in->scope) ?? StockCountScope::FULL;
        $categories = [];
        foreach ($in->categories as $cat) {
            $cid = basename((string) $cat);
            if (!Uuid::isValid($cid) || null === $this->em->find(Category::class, Uuid::fromString($cid))) {
                throw new UnprocessableEntityHttpException('Catégorie inconnue.');
            }
            $categories[] = Uuid::fromString($cid)->toRfc4122();
        }
        $zone = null;
        if (null !== $in->zone && '' !== trim($in->zone)) {
            $zid = basename($in->zone);
            $zone = Uuid::isValid($zid) ? $this->em->find(StockZone::class, Uuid::fromString($zid)) : null;
            if (null === $zone || !$zone->getSite()?->getId()->equals($site->getId())) {
                throw new UnprocessableEntityHttpException('Zone inconnue pour ce site.');
            }
        }
        $stockCount = (new StockCount(null !== $in->id ? Uuid::fromString($in->id) : null))
            ->setBlind($in->blind)
            ->setComment($in->comment)
            ->setScope($scope)
            ->setCategories(StockCountScope::PARTIAL === $scope ? $categories : [])
            ->setZone($zone);
        $stockCount->setOccurredAt($in->occurredAt);
        $base = $in->occurredAt ?? new \DateTimeImmutable();
        $vus = [];
        foreach ($in->lines as $l) {
            $fiche = $this->catalogue->resoudre($site, $l->product, $l->siteProduct);
            $id = $fiche->getId()->toRfc4122();
            if (isset($vus[$id])) {
                throw new UnprocessableEntityHttpException(\sprintf('%s est compté deux fois.', $fiche->getName()));
            }
            $vus[$id] = true;
            [$at, $corrige] = $this->borner($l->countedAt, $base);
            $stockCount->addLine((new StockCountLine($fiche, (int) $l->quantity, $fiche->isDeposit() ? ($l->emptyCrates ?? 0) : null))->setCountedAt($at, $corrige));
        }
        $stockCount->setNumber($this->numbering->next($site, 'stock_count', 'I'));
        $this->em->persist($stockCount);
        $this->em->flush();

        return $stockCount;
    }

    /**
     * Heure de l'appareil bornée : pas avant l'ouverture de l'inventaire − 12 h,
     * pas après la réception (5 min de tolérance). Hors bornes : heure de
     * réception, signalée (« heure de l'appareil corrigée »).
     *
     * @return array{0:\DateTimeImmutable, 1:bool}
     */
    public function borner(?\DateTimeImmutable $at, \DateTimeImmutable $base): array
    {
        $now = new \DateTimeImmutable();
        if (null === $at) {
            return [$base > $now ? $now : $base, false];
        }
        $at = $at->setTimezone($now->getTimezone());
        if ($at < $base->sub(new \DateInterval(self::BORNE_AVANT)) || $at > $now->modify('+5 minutes')) {
            return [$now, true];
        }

        return [$at > $now ? $now : $at, false];
    }

    /**
     * Inventaires validés ensemble : une zone s'additionne avec les inventaires
     * des AUTRES zones du site en attente, faits dans les 12 h.
     *
     * @return StockCount[]
     */
    public function groupe(StockCount $stockCount): array
    {
        if (null === $stockCount->getZoneLabel()) {
            return [$stockCount];
        }
        $at = $stockCount->getOccurredAt() ?? new \DateTimeImmutable();
        $autres = $this->em->createQueryBuilder()
            ->select('c')->from(StockCount::class, 'c')
            ->where('c.site = :site')->setParameter('site', $stockCount->getSite()->getId(), 'uuid')
            ->andWhere('c.status = :st')->setParameter('st', StockCountStatus::COUNTED->value)
            ->andWhere('c.zoneLabel IS NOT NULL AND c.zoneLabel <> :z')->setParameter('z', $stockCount->getZoneLabel())
            ->andWhere('c.occurredAt BETWEEN :a AND :b')
            ->setParameter('a', $at->modify('-12 hours'))->setParameter('b', $at->modify('+12 hours'))
            ->andWhere('c.id <> :id')->setParameter('id', $stockCount->getId(), 'uuid')
            ->orderBy('c.occurredAt', 'ASC')
            ->getQuery()->getResult();
        $parZone = [];
        foreach ($autres as $c) {
            $parZone[$c->getZoneLabel()] ??= $c; // une seule par zone : la plus ancienne
        }

        return [$stockCount, ...array_values($parZone)];
    }

    /**
     * Calcule l'attendu à l'heure du comptage et l'écart de chaque produit.
     * Plusieurs zones : quantités additionnées, heure de la DERNIÈRE ligne ;
     * l'écart est porté par cette ligne.
     *
     * @param StockCount[] $groupe
     */
    private function calculer(array $groupe, bool $verrouiller): void
    {
        /** @var array<string, StockCountLine[]> $parProduit */
        $parProduit = [];
        foreach ($groupe as $c) {
            foreach ($c->getLines() as $line) {
                $parProduit[$line->getSiteProduct()->getId()->toRfc4122()][] = $line;
            }
        }
        $site = $groupe[0]->getSite();
        foreach ($parProduit as $lines) {
            usort($lines, static fn (StockCountLine $a, StockCountLine $b) => $a->getCountedAt() <=> $b->getCountedAt());
            $porteuse = end($lines);
            $fiche = $porteuse->getSiteProduct();
            $stock = $verrouiller ? $this->stock->verrouiller($site, $fiche) : $fiche;
            [$apresFull, $apresEmpty] = $this->movements->sumSince($site, $fiche, $porteuse->getCountedAt());
            $autresFull = 0;
            $autresEmpty = 0;
            foreach ($lines as $l) {
                if ($l !== $porteuse) {
                    $autresFull += $l->getCountedFull();
                    $autresEmpty += $l->getCountedEmpty() ?? 0;
                }
            }
            // L'attendu de la ligne porteuse = attendu total − ce qui a été compté dans les autres zones.
            $porteuse->snapshot(
                $stock->getFullCrates() - $apresFull - $autresFull,
                $stock->getEmptyCrates() - $apresEmpty - $autresEmpty,
                $fiche->getPurchasePrice(),
                $fiche->isDeposit() ? $site->getCrateDeposit() : 0,
                $apresFull,
            );
        }
    }

    /** Aperçu du gérant avant validation : rien n'est enregistré. */
    public function apercu(StockCount $stockCount): StockCount
    {
        if (StockCountStatus::VALIDATED !== $stockCount->getStatus()) {
            $this->calculer($this->groupe($stockCount), false);
        }

        return $stockCount;
    }

    /**
     * @param array<string, string> $reasons motif (DiscrepancyReason) par UUID du produit du site (ou du produit)
     * @param string[]              $recount UUID des produits du site à recompter
     */
    public function validate(StockCount $stockCount, array $reasons, ?string $comment = null, array $recount = []): StockCount
    {
        if (StockCountStatus::VALIDATED === $stockCount->getStatus()) {
            throw new UnprocessableEntityHttpException('Cet inventaire est déjà validé.');
        }
        if (StockCountStatus::TO_RECOUNT === $stockCount->getStatus()) {
            throw new UnprocessableEntityHttpException('Cet inventaire attend le recomptage des lignes renvoyées.');
        }
        $user = $this->context->utilisateurGere();
        $groupe = $this->groupe($stockCount);
        foreach ($groupe as $c) {
            if (null !== $c->getUser() && $c->getUser()->getId()->equals($user?->getId()) && !$this->context->isGranted('ROLE_OWNER')) {
                throw new UnprocessableEntityHttpException("L'inventaire doit être validé par une autre personne que celle qui a compté.");
            }
        }

        if ([] !== $recount) {
            $ids = array_map(static fn ($v) => basename((string) $v), $recount);
            $renvoyes = 0;
            foreach ($groupe as $c) {
                $touche = false;
                foreach ($c->getLines() as $line) {
                    if (\in_array($line->getSiteProduct()->getId()->toRfc4122(), $ids, true)) {
                        $line->askRecount();
                        $touche = true;
                        ++$renvoyes;
                    }
                }
                if ($touche) {
                    $c->setStatus(StockCountStatus::TO_RECOUNT);
                }
            }
            if (0 === $renvoyes) {
                throw new UnprocessableEntityHttpException('Aucune ligne de cet inventaire à recompter.');
            }
            $this->em->flush();

            return $stockCount;
        }

        $this->calculer($groupe, true);
        $sansMotif = [];
        $site = $stockCount->getSite();
        foreach ($groupe as $c) {
            foreach ($c->getLines() as $line) {
                if (!$line->hasDiscrepancy()) {
                    $line->setReason(null);
                    continue;
                }
                $fiche = $line->getSiteProduct();
                $reason = DiscrepancyReason::tryFrom((string) ($reasons[$fiche->getId()->toRfc4122()] ?? $reasons[$fiche->getProduct()->getId()->toRfc4122()] ?? ''));
                if (null === $reason) {
                    $sansMotif[] = $fiche->getName();
                }
                $line->setReason($reason);
            }
        }
        if ([] !== $sansMotif) {
            throw new UnprocessableEntityHttpException('Écart sans motif : '.implode(', ', $sansMotif).'.');
        }
        if (null !== $comment && '' !== trim($comment)) {
            $stockCount->setComment(trim(($stockCount->getComment() ?? '')."\n".$comment));
        }

        foreach ($groupe as $c) {
            $c->validate($user);
            $id = $c->getId()->toRfc4122();
            $shift = $c->getUser()?->getShift()?->label();
            foreach ($c->getLines() as $line) {
                if (!$line->hasDiscrepancy()) {
                    continue;
                }
                $fiche = $line->getSiteProduct();
                $this->stock->mouvement($site, $fiche, StockMovementType::STOCK_COUNT, $line->getDiscrepancyFull(), $line->getDiscrepancyEmpty(),
                    Constants::SOURCE_INVENTAIRE, $id, 'Écart inventaire '.$c->getNumber().' ('.$line->getReason()?->label().')');
                $quantity = 0 !== $line->getDiscrepancyFull() ? abs($line->getDiscrepancyFull()).' casier'.(abs($line->getDiscrepancyFull()) > 1 ? 's' : '') : abs($line->getDiscrepancyEmpty()).' vide'.(abs($line->getDiscrepancyEmpty()) > 1 ? 's' : '');
                $this->alertes->creer($site, AlertType::COUNT_DISCREPANCY, abs($line->getDiscrepancyValue()) >= 50000 ? AlertSeverity::CRITICAL : AlertSeverity::WARNING,
                    \sprintf("Écart d'inventaire de %s sur %s%s. Valeur : %s.", $quantity, AlertService::product($fiche->getProduct()), $shift ? ' ('.mb_strtolower($shift).')' : '', Base::fcfa(abs($line->getDiscrepancyValue()))),
                    Constants::SOURCE_INVENTAIRE, $id);
            }
        }
        $this->em->flush();

        return $stockCount;
    }

    /** Recomptage à l'aveugle des lignes renvoyées : l'inventaire repasse « À valider ». */
    public function recompter(StockCount $stockCount, StockCountRecountInput $in): StockCount
    {
        if (StockCountStatus::TO_RECOUNT !== $stockCount->getStatus()) {
            throw new UnprocessableEntityHttpException("Cet inventaire n'a rien à recompter.");
        }
        $base = $in->occurredAt ?? new \DateTimeImmutable();
        /** @var array<string, CountLineInput> $saisies */
        $saisies = [];
        foreach ($in->lines as $l) {
            $fiche = $this->catalogue->resoudre($stockCount->getSite(), $l->product, $l->siteProduct);
            $saisies[$fiche->getId()->toRfc4122()] = $l;
        }
        $manquants = [];
        foreach ($stockCount->getLines() as $line) {
            if (!$line->isRecount()) {
                continue;
            }
            $l = $saisies[$line->getSiteProduct()->getId()->toRfc4122()] ?? null;
            if (null === $l) {
                $manquants[] = $line->getSiteProduct()->getName();
                continue;
            }
            [$at, $corrige] = $this->borner($l->countedAt, $base);
            $line->recounted((int) $l->quantity, $line->getSiteProduct()->isDeposit() ? ($l->emptyCrates ?? 0) : null, $at, $corrige);
        }
        if ([] !== $manquants) {
            throw new UnprocessableEntityHttpException('Produits à recompter manquants : '.implode(', ', $manquants).'.');
        }
        $stockCount->setStatus(StockCountStatus::COUNTED);
        $this->em->flush();

        return $stockCount;
    }
}
