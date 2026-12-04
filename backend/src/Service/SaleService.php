<?php

namespace App\Service;

use App\Dto\SaleInput;
use App\Entity\CustomerLedgerEntry;
use App\Entity\SaleLine;
use App\Entity\StockMovement;
use App\Entity\Payment;
use App\Entity\Sale;
use App\Enum\AlertSeverity;
use App\Enum\CrateMode;
use App\Enum\PaymentMethod;
use App\Enum\AlertType;
use App\Enum\LedgerEntryType;
use App\Enum\StockMovementType;
use App\Repository\SaleRepository;
use App\Utils\Base;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Règles de la vente (maquette app.js initVente), appliquées côté serveur
 * pour POST /api/sales ET pour l'opération hors ligne sale.create :
 *  - sous-total = Σ quantité × prix (prix figé ; hors ligne : prix affiché) ;
 *  - casiers consignés sortis − vides rendus = casiers manquants ;
 *  - « payer la consigne » : manquants × consigne du dépôt ajoutés au total,
 *    « au compte » : manquants dus par le client (casiers) ;
 *  - crédit et « au compte » interdits au client comptoir ;
 *  - plafond : refus en ligne sauf gérant avec motif ; hors ligne : alerte ;
 *  - journaux : pleins −, vides +, écritures client.
 */
class SaleService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly CashService $caisse,
        private readonly StockService $stock,
        private readonly CustomerLedgerService $ledger,
        private readonly PriceService $prix,
        private readonly NumberingService $numbering,
        private readonly AlertService $alertes,
        private readonly AuditLogger $audit,
        private readonly SaleRepository $ventes,
    ) {
    }

    public function creer(SaleInput $in, bool $horsLigne = false): Sale
    {
        $site = $this->context->requireDepot();
        $device = $this->context->getDevice();
        $customer = $in->customer;
        $occurredAt = $in->occurredAt ?? new \DateTimeImmutable();

        if (null !== $customer && ($customer->isSupprime() || !$customer->getCompany()?->getId()->equals($site->getCompany()?->getId()))) {
            throw new UnprocessableEntityHttpException('Client inconnu dans cette compagnie.');
        }
        if (null !== $in->id && null !== $this->ventes->find(Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Cette vente a déjà été enregistrée.');
        }

        // --- Lignes et montants ---
        $sale = new Sale(null !== $in->id ? Uuid::fromString($in->id) : null);
        $subtotal = 0;
        $consignes = 0;
        $lignesConsignees = [];
        $videsExplicites = null;
        foreach ($in->lines as $l) {
            $product = $l->product;
            if (null === $product || $product->isSupprime() || (!$product->isShared() && !$product->getCompany()?->getId()->equals($site->getCompany()?->getId()))) {
                throw new UnprocessableEntityHttpException('Produit inconnu dans cette compagnie.');
            }
            [$salePrice, $purchasePrice] = $this->prix->prixCourant($site, $product);
            $unitPrice = ($horsLigne && null !== $l->unitPrice) ? $l->unitPrice : $salePrice;
            if ($unitPrice <= 0) {
                throw new UnprocessableEntityHttpException(\sprintf('Aucun prix de vente défini pour %s.', $product->getName()));
            }
            $line = new SaleLine($product, $l->quantity, $unitPrice, $purchasePrice);
            if (null !== $l->returnedEmpty) {
                $line->setReturnedEmpty($l->returnedEmpty);
                $videsExplicites = ($videsExplicites ?? 0) + $l->returnedEmpty;
            }
            $sale->addLine($line);
            $subtotal += $line->getAmount();
            if ($product->isDeposit()) {
                $consignes += $l->quantity;
                $lignesConsignees[] = $line;
            }
        }
        $returnedEmpty = $videsExplicites ?? $in->returnedEmpty;
        if (null === $videsExplicites) {
            $this->repartirVides($sale->getLines()->toArray(), $lignesConsignees, $returnedEmpty);
        }

        $manque = max(0, $consignes - $returnedEmpty);
        $mode = $in->crateMode;
        if (null === $customer && CrateMode::ON_ACCOUNT === $mode) {
            throw new UnprocessableEntityHttpException('« Au compte » est impossible pour un client comptoir : faites payer la consigne.');
        }
        $depositAmount = CrateMode::PAY_DEPOSIT === $mode ? $manque * $site->getCrateDeposit() : 0;
        $sale->setAmounts($subtotal, $consignes, $returnedEmpty, $mode, $depositAmount);
        $total = $sale->getTotal();

        // --- Paiements ---
        $repartition = $this->repartitionPaiements($in, $total);
        $references = $repartition['_references'];
        unset($repartition['_references']);
        $credit = $repartition['credit'] ?? 0;
        if ($credit > 0 && null === $customer) {
            throw new UnprocessableEntityHttpException('Le crédit est impossible pour un client comptoir.');
        }
        if ($credit > 0) {
            $nouveauSolde = $customer->getMoneyBalance() + $credit;
            if ($nouveauSolde > $customer->getCreditLimit()) {
                if (!$horsLigne) {
                    if (!$in->exceedLimit || !$this->context->isManager()) {
                        throw new UnprocessableEntityHttpException(\sprintf('Plafond de crédit dépassé pour %s : crédit disponible %s.', $customer->getName(), Base::fcfa($customer->getAvailableCredit())));
                    }
                    if (null === $in->overrideReason || '' === trim($in->overrideReason)) {
                        throw new UnprocessableEntityHttpException('Indiquez le motif du dépassement de plafond.');
                    }
                    $sale->setOverrideReason($in->overrideReason);
                }
                $this->alertes->plafondDepasse($site, $customer, $nouveauSolde, Constants::SOURCE_VENTE, $sale->getId()->toRfc4122());
            }
        }

        // --- Caisse et numéro ---
        $session = $in->cashSession ?? $this->caisse->courante(null, $occurredAt);
        $this->caisse->exigerOuverte($session);
        if (null !== $in->number) {
            if (null !== $this->ventes->findOneBy(['site' => $site, 'number' => $in->number])) {
                throw new ConflictHttpException(\sprintf('Le ticket %s existe déjà.', $in->number));
            }
            $number = $in->number;
            $this->numbering->enregistrerTicketAppareil($device, $number);
        } else {
            $number = $this->numbering->ticket($site, $device);
        }

        $sale->setNumber($number)->setCustomer($customer)->setCashSession($session)->setOccurredAt($occurredAt);
        $this->em->persist($sale);

        foreach ($repartition as $modeValue => $amount) {
            if ($amount <= 0 && 'credit' !== $modeValue) {
                continue;
            }
            $payment = (new Payment(PaymentMethod::from($modeValue), $amount))
                ->setCustomer($customer)
                ->setCashSession($session)
                ->setExternalReference($references[$modeValue] ?? null);
            $payment->setOccurredAt($occurredAt);
            $sale->addPayment($payment);
            $this->em->persist($payment);
        }
        $this->em->flush();

        // --- Journaux ---
        $id = $sale->getId()->toRfc4122();
        $label = 'Vente '.$number.' — '.$sale->getCustomerName();
        foreach ($sale->getLines() as $line) {
            $this->stock->mouvement($site, $line->getProduct(), StockMovementType::SALE, -$line->getQuantity(), $line->getReturnedEmpty(), Constants::SOURCE_VENTE, $id, $label, $occurredAt);
        }
        if (null !== $customer) {
            if ($credit > 0) {
                $this->ledger->ecrire($customer, LedgerEntryType::CREDIT_SALE, $credit, 0, Constants::SOURCE_VENTE, $id, 'Vente '.$number.' à crédit', $occurredAt);
            }
            if (CrateMode::ON_ACCOUNT === $mode && $manque > 0) {
                $this->ledger->ecrire($customer, LedgerEntryType::CRATES_ON_ACCOUNT, 0, $manque, Constants::SOURCE_VENTE, $id, 'Vente '.$number.' : '.$manque.' casier(s) au compte', $occurredAt);
            }
            if ($returnedEmpty > $consignes) {
                $this->ledger->ecrire($customer, LedgerEntryType::CRATES_RETURN, 0, -($returnedEmpty - $consignes), Constants::SOURCE_VENTE, $id, 'Retour de '.($returnedEmpty - $consignes).' casier(s) vides', $occurredAt);
            }
        }
        $this->caisse->recalculer($session);

        if (!$site->isWithinHours($occurredAt)) {
            $this->alertes->creer($site, AlertType::OFF_HOURS, AlertSeverity::INFO,
                \sprintf('Vente %s enregistrée à %s, hors des horaires d\'ouverture.', $number, $occurredAt->format('H:i')), Constants::SOURCE_VENTE, $id);
        }
        $this->em->flush();

        return $sale;
    }

    /**
     * Répartit les vides rendus sur les lignes consignées (dans l'ordre,
     * chacune jusqu'à sa quantité ; le surplus va à la première).
     *
     * @param SaleLine[] $lignes
     * @param SaleLine[] $consignees
     */
    private function repartirVides(array $lines, array $consignees, int $emptyCrates): void
    {
        $cibles = [] !== $consignees ? $consignees : $lines;
        $reste = $emptyCrates;
        foreach ($cibles as $line) {
            $part = min($reste, $line->getQuantity());
            $line->setReturnedEmpty($part);
            $reste -= $part;
        }
        if ($reste > 0 && [] !== $cibles) {
            $cibles[0]->setReturnedEmpty($cibles[0]->getReturnedEmpty() + $reste);
        }
    }

    /**
     * @return array<string, mixed> montant par mode (+ clé _references)
     */
    private function repartitionPaiements(SaleInput $in, int $total): array
    {
        $out = ['_references' => []];
        if ([] !== $in->payments) {
            $somme = 0;
            foreach ($in->payments as $p) {
                $amount = $p->amount ?? 0;
                $out[$p->mode->value] = ($out[$p->mode->value] ?? 0) + $amount;
                $somme += $amount;
                if (null !== $p->externalReference) {
                    $out['_references'][$p->mode->value] = $p->externalReference;
                }
            }
            if ($somme !== $total) {
                throw new UnprocessableEntityHttpException(\sprintf('La somme des paiements (%s) ne correspond pas au total (%s).', Base::fcfa($somme), Base::fcfa($total)));
            }

            return $out;
        }
        $mode = $in->paymentMethod ?? PaymentMethod::CASH;
        $out[$mode->value] = $total;
        if (null !== $in->externalReference) {
            $out['_references'][$mode->value] = $in->externalReference;
        }

        return $out;
    }

    /**
     * Annulation (gérant, motif) : mouvements et écritures inverses, paiements
     * annulés. Rien n'est supprimé.
     */
    public function cancel(Sale $sale, string $reason): Sale
    {
        if ($sale->isCancelled()) {
            throw new UnprocessableEntityHttpException('Cette vente est déjà annulée.');
        }
        $user = $this->context->utilisateurGere();
        $id = $sale->getId()->toRfc4122();
        $label = 'Annulation vente '.$sale->getNumber().' : '.$reason;
        $site = $sale->getSite();

        foreach ($this->em->getRepository(StockMovement::class)->findBy(['sourceType' => Constants::SOURCE_VENTE, 'sourceId' => $id]) as $m) {
            $this->stock->mouvement($site, $m->getProduct(), StockMovementType::CANCELLATION, -$m->getDeltaFull(), -$m->getDeltaEmpty(), Constants::SOURCE_VENTE, $id, $label);
        }
        foreach ($this->em->getRepository(CustomerLedgerEntry::class)->findBy(['sourceType' => Constants::SOURCE_VENTE, 'sourceId' => $id]) as $e) {
            $this->ledger->ecrire($e->getCustomer(), LedgerEntryType::CANCELLATION, -$e->getAmount(), -$e->getCrates(), Constants::SOURCE_VENTE, $id, $label);
        }
        foreach ($sale->getPayments() as $p) {
            $p->cancel();
        }
        $sale->cancel($user, $reason);
        if (null !== $sale->getCashSession() && $sale->getCashSession()->isOuverte()) {
            $this->caisse->recalculer($sale->getCashSession());
        }
        $this->alertes->creer($site, AlertType::SALE_CANCELLATION, AlertSeverity::WARNING,
            \sprintf('Ticket %s (%s) annulé par %s : %s.', $sale->getNumber(), Base::fcfa($sale->getTotal()), $user?->getFullName() ?? '?', $reason), Constants::SOURCE_VENTE, $id);
        $this->audit->journaliser('sale.cancel', null, $site, 'sale', $id, ['status' => 'valid'], ['status' => 'cancelled', 'reason' => $reason]);
        $this->em->flush();

        return $sale;
    }
}
