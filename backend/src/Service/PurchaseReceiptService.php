<?php

namespace App\Service;

use App\Dto\PurchaseReceiptInput;
use App\Entity\PurchaseReceiptLine;
use App\Entity\PurchaseReceipt;
use App\Enum\AlertSeverity;
use App\Enum\ReceiptStatus;
use App\Enum\AlertType;
use App\Enum\StockMovementType;
use App\Utils\Base;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Réception fournisseur (maquette appro.html) avec comptage à l'aveugle :
 *  - compter (magasinier, hors ligne possible) : aucune écriture de stock ;
 *  - valider (gérant, en ligne) : quantités facturées, écarts calculés par le
 *    serveur, mouvements (pleins +, vides rendus −), consigne des vides
 *    manquants, alerte si écart.
 */
class PurchaseReceiptService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly StockService $stock,
        private readonly SiteProductService $catalogue,
        private readonly NumberingService $numbering,
        private readonly AlertService $alertes,
        private readonly SupplierLedgerService $ledger,
    ) {
    }

    public function compter(PurchaseReceiptInput $in, bool $avecPrixAchat = false): PurchaseReceipt
    {
        $site = $this->context->requireDepot();
        if (null !== $in->id && null !== $this->em->find(PurchaseReceipt::class, Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Cette réception a déjà été enregistrée.');
        }
        $receipt = (new PurchaseReceipt(null !== $in->id ? Uuid::fromString($in->id) : null))
            ->setSupplier($in->supplier)
            ->setDeliveryNoteNumber($in->deliveryNoteNumber)
            ->setOrderNumber($in->orderNumber)
            ->setInvoiceNumber($in->invoiceNumber)
            ->setDocument($in->document)
            ->setTruckPlate($in->truckPlate)
            ->setReturnedEmpty($in->returnedEmpty)
            ->setComment($in->comment);
        $receipt->setOccurredAt($in->occurredAt);
        $vus = [];
        foreach ($in->lines as $l) {
            $fiche = $this->catalogue->resoudre($site, $l->product, $l->siteProduct);
            $id = $fiche->getId()->toRfc4122();
            if (isset($vus[$id])) {
                throw new UnprocessableEntityHttpException(\sprintf('%s est compté deux fois.', $fiche->getName()));
            }
            $vus[$id] = true;
            $receipt->addLine(new PurchaseReceiptLine($fiche, (int) $l->quantity, $avecPrixAchat ? $l->purchasePrice : null));
        }
        $receipt->setNumber($this->numbering->next($site, 'receipt', 'R'));
        $this->em->persist($receipt);
        $this->em->flush();

        return $receipt;
    }

    /** Achat saisi par le gérant : compté, facturé et validé en une seule opération. */
    public function creerEtValider(PurchaseReceiptInput $in): PurchaseReceipt
    {
        if ([] !== $in->payments && null === $in->supplier) {
            throw new UnprocessableEntityHttpException('Renseignez le fournisseur pour enregistrer un règlement.');
        }
        $receipt = $this->compter($in, true);
        $this->validate($receipt, [], $in->comment, true);
        foreach ($in->payments as $ligne) {
            if (null === $ligne->mode) {
                throw new UnprocessableEntityHttpException('Mode de paiement manquant.');
            }
            $paiement = new \App\Dto\SupplierPaymentInput();
            $paiement->supplier = $receipt->getSupplier()?->getId()->toRfc4122();
            $paiement->purchaseReceipt = $receipt;
            $paiement->mode = $ligne->mode;
            $paiement->amount = $ligne->amount;
            $paiement->externalReference = $ligne->externalReference;
            $paiement->occurredAt = $receipt->getOccurredAt();
            $this->ledger->enregistrerPaiement($paiement);
            $this->em->flush();
        }
        $this->em->flush();

        return $receipt;
    }

    /**
     * @param array<string, int> $quantitesFacturees indexées par UUID produit (absent = comptée)
     */
    public function validate(PurchaseReceipt $receipt, array $invoicedQuantities, ?string $comment = null, bool $aLaSaisie = false): PurchaseReceipt
    {
        if (ReceiptStatus::VALIDATED === $receipt->getStatus()) {
            throw new UnprocessableEntityHttpException('Cette réception est déjà validée.');
        }
        $site = $receipt->getSite();
        $user = $this->context->utilisateurGere();
        $marchandise = 0;
        $depositedCrates = 0;
        $ecarts = [];
        $consignees = [];
        foreach ($receipt->getLines() as $line) {
            $fiche = $line->getSiteProduct();
            $facturee = $invoicedQuantities[$fiche->getId()->toRfc4122()] ?? $invoicedQuantities[$fiche->getProduct()->getId()->toRfc4122()] ?? $line->getCountedQuantity();
            if (!\is_int($facturee) || $facturee < 0) {
                throw new UnprocessableEntityHttpException(\sprintf('Quantité facturée invalide pour %s.', $fiche->getName()));
            }
            $purchasePrice = $line->getUnitPurchasePrice() > 0 ? $line->getUnitPurchasePrice() : $fiche->getPurchasePrice();
            $line->setInvoicing($facturee, $purchasePrice);
            $marchandise += $facturee * $purchasePrice;
            if (0 !== $line->getDiscrepancy()) {
                $ecarts[] = \sprintf('%s %+d', AlertService::product($fiche->getProduct()), $line->getDiscrepancy());
            }
            if ($fiche->isDeposit()) {
                $depositedCrates += $line->getCountedQuantity();
                $consignees[] = $line;
            }
        }
        $manquants = max(0, $depositedCrates - $receipt->getReturnedEmpty());
        $deposit = $manquants * $site->getCrateDeposit();
        if (null !== $comment) {
            $receipt->setComment(trim(($receipt->getComment() ?? '')."\n".$comment));
        }
        $receipt->validate($user, $marchandise, $deposit);

        // Mouvements : pleins comptés +, vides rendus au chauffeur − (répartis sur les produits consignés).
        $id = $receipt->getId()->toRfc4122();
        $label = 'Réception '.($receipt->getSupplier()?->getName() ?? 'supplier').($receipt->getDeliveryNoteNumber() ? ' — BL n° '.$receipt->getDeliveryNoteNumber() : '');
        $reste = $receipt->getReturnedEmpty();
        $parLigne = [];
        foreach ($consignees as $line) {
            $part = min($reste, $line->getCountedQuantity());
            $parLigne[spl_object_id($line)] = $part;
            $reste -= $part;
        }
        if ($reste > 0 && [] !== $consignees) {
            $parLigne[spl_object_id($consignees[0])] += $reste;
        }
        foreach ($receipt->getLines() as $line) {
            $this->stock->mouvement($site, $line->getSiteProduct(), StockMovementType::RECEIPT, $line->getCountedQuantity(), -($parLigne[spl_object_id($line)] ?? 0),
                // Validé plus tard : les casiers entrent en stock à l'heure de la validation (inventaire, point 21).
                Constants::SOURCE_RECEPTION, $id, $label, $aLaSaisie ? $receipt->getOccurredAt() : null);
        }

        if ([] !== $ecarts) {
            $this->alertes->creer($site, AlertType::RECEIPT_DISCREPANCY, AlertSeverity::WARNING,
                \sprintf('Écart de réception %s : %s (compté − facturé).', $receipt->getDeliveryNoteNumber() ? 'BL n° '.$receipt->getDeliveryNoteNumber() : $receipt->getNumber(), implode(', ', $ecarts)),
                Constants::SOURCE_RECEPTION, $id);
        }
        if ($manquants > 0) {
            $receipt->setComment(trim(($receipt->getComment() ?? '')."\nConsigne due au fournisseur : ".$manquants.' casiers ('.Base::fcfa($deposit).').'));
        }
        if (null !== $receipt->getSupplier()) {
            $this->ledger->achat($receipt);
        }
        $this->em->flush();

        return $receipt;
    }
}
