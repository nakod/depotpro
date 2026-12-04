<?php

namespace App\Service;

use App\Dto\StockCountInput;
use App\Entity\StockCount;
use App\Entity\StockCountLine;
use App\Enum\AlertSeverity;
use App\Enum\DiscrepancyReason;
use App\Enum\StockCountStatus;
use App\Enum\AlertType;
use App\Enum\StockMovementType;
use App\Utils\Base;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Inventaire (maquette inventaire.html) :
 *  - compter (magasinier, hors ligne possible, à l'aveugle) ;
 *  - valider (gérant, en ligne, une AUTRE personne que le compteur) : le
 *    serveur photographie les théoriques, calcule écarts et valeur, exige un
 *    motif par écart, écrit les mouvements « inventaire » et alerte.
 */
class StockCountService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly OperationService $operations,
        private readonly StockService $stock,
        private readonly PriceService $prix,
        private readonly NumberingService $numbering,
        private readonly AlertService $alertes,
    ) {
    }

    public function compter(StockCountInput $in): StockCount
    {
        $site = $this->context->requireDepot();
        if (null !== $in->id && null !== $this->em->find(StockCount::class, Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Cet inventaire a déjà été enregistré.');
        }
        $stockCount = (new StockCount(null !== $in->id ? Uuid::fromString($in->id) : null))
            ->setBlind($in->blind)
            ->setComment($in->comment);
        $stockCount->setOccurredAt($in->occurredAt);
        $vus = [];
        foreach ($in->lines as $l) {
            $product = $this->operations->produitDuDepot($l->product);
            $id = $product->getId()->toRfc4122();
            if (isset($vus[$id])) {
                throw new UnprocessableEntityHttpException(\sprintf('%s est compté deux fois.', $product->getName()));
            }
            $vus[$id] = true;
            $stockCount->addLine(new StockCountLine($product, (int) $l->quantity, $product->isDeposit() ? $l->emptyCrates : null));
        }
        $stockCount->setNumber($this->numbering->next($site, 'stock_count', 'I'));
        $this->em->persist($stockCount);
        $this->em->flush();

        return $stockCount;
    }

    /**
     * @param array<string, string> $motifs motif (MotifEcart) par UUID produit
     */
    public function validate(StockCount $stockCount, array $reasons, ?string $comment = null): StockCount
    {
        if (StockCountStatus::VALIDATED === $stockCount->getStatus()) {
            throw new UnprocessableEntityHttpException('Cet inventaire est déjà validé.');
        }
        $user = $this->context->utilisateurGere();
        if (null !== $stockCount->getUser() && $stockCount->getUser()->getId()->equals($user?->getId())) {
            throw new UnprocessableEntityHttpException("L'inventaire doit être validé par une autre personne que celle qui a compté.");
        }
        $site = $stockCount->getSite();
        $sansMotif = [];
        foreach ($stockCount->getLines() as $line) {
            $product = $line->getProduct();
            $stock = $this->stock->verrouiller($site, $product);
            [, $purchasePrice] = $this->prix->prixCourant($site, $product);
            $line->snapshot($stock->getFullCrates(), $stock->getEmptyCrates(), $purchasePrice, $product->isDeposit() ? $site->getCrateDeposit() : 0);
            if ($line->hasDiscrepancy()) {
                $reason = DiscrepancyReason::tryFrom((string) ($reasons[$product->getId()->toRfc4122()] ?? ''));
                if (null === $reason) {
                    $sansMotif[] = $product->getName();
                }
                $line->setReason($reason);
            }
        }
        if ([] !== $sansMotif) {
            throw new UnprocessableEntityHttpException('Écart sans motif : '.implode(', ', $sansMotif).'.');
        }
        if (null !== $comment) {
            $stockCount->setComment(trim(($stockCount->getComment() ?? '')."\n".$comment));
        }
        $stockCount->validate($user);

        $id = $stockCount->getId()->toRfc4122();
        $shift = $stockCount->getUser()?->getShift()?->label();
        foreach ($stockCount->getLines() as $line) {
            if (!$line->hasDiscrepancy()) {
                continue;
            }
            $product = $line->getProduct();
            $this->stock->mouvement($site, $product, StockMovementType::STOCK_COUNT, $line->getDiscrepancyFull(), $line->getDiscrepancyEmpty(),
                Constants::SOURCE_INVENTAIRE, $id, 'Écart inventaire '.$stockCount->getNumber().' ('.$line->getReason()?->label().')');
            $quantity = 0 !== $line->getDiscrepancyFull() ? abs($line->getDiscrepancyFull()).' casier'.(abs($line->getDiscrepancyFull()) > 1 ? 's' : '') : abs($line->getDiscrepancyEmpty()).' vide'.(abs($line->getDiscrepancyEmpty()) > 1 ? 's' : '');
            $this->alertes->creer($site, AlertType::COUNT_DISCREPANCY, abs($line->getDiscrepancyValue()) >= 50000 ? AlertSeverity::CRITICAL : AlertSeverity::WARNING,
                \sprintf("Écart d'inventaire de %s sur %s%s. Valeur : %s.", $quantity, AlertService::product($product), $shift ? ' ('.mb_strtolower($shift).')' : '', Base::fcfa(abs($line->getDiscrepancyValue()))),
                Constants::SOURCE_INVENTAIRE, $id);
        }
        $this->em->flush();

        return $stockCount;
    }
}
