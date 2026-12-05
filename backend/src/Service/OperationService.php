<?php

namespace App\Service;

use App\Dto\BreakageInput;
use App\Dto\PaymentInput;
use App\Dto\CrateReturnInput;
use App\Entity\Customer;
use App\Entity\SaleLine;
use App\Entity\SiteProduct;
use App\Entity\StockMovement;
use App\Entity\Payment;
use App\Enum\PaymentMethod;
use App\Enum\LedgerEntryType;
use App\Enum\StockMovementType;
use App\Repository\CashSessionRepository;
use App\Utils\Base;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Opérations courtes : encaissement de créance, casse, retour d'emballages.
 * Utilisées en ligne et par la synchronisation (aucune règle dupliquée).
 */
class OperationService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly SiteContext $context,
        private readonly StockService $stock,
        private readonly CustomerLedgerService $ledger,
        private readonly CashService $caisse,
        private readonly CashSessionRepository $sessions,
        private readonly SiteProductService $catalogue,
    ) {
    }

    /** Encaissement d'une créance (paiement sans vente). */
    public function encaisser(PaymentInput $in): Payment
    {
        $customer = $this->clientDuDepot($in->customer);
        if (PaymentMethod::CREDIT === $in->mode) {
            throw new UnprocessableEntityHttpException('Un encaissement ne peut pas être « à crédit ».');
        }
        if (null !== $in->id && null !== $this->em->find(Payment::class, Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Ce paiement a déjà été enregistré.');
        }
        $user = $this->context->utilisateurGere();
        $session = null !== $user ? $this->sessions->findOuvertePour($user) : null;
        if (null === $session && PaymentMethod::CASH === $in->mode && !$this->context->isManager()) {
            throw new UnprocessableEntityHttpException('Ouvrez votre caisse avant d’encaisser.');
        }

        $payment = (new Payment($in->mode, $in->amount, null !== $in->id ? Uuid::fromString($in->id) : null))
            ->setCustomer($customer)
            ->setCashSession($session)
            ->setExternalReference($in->externalReference);
        $payment->setOccurredAt($in->occurredAt);
        $this->em->persist($payment);
        $this->em->flush();

        $this->ledger->ecrire($customer, LedgerEntryType::PAYMENT, -$in->amount, 0, Constants::SOURCE_PAIEMENT, $payment->getId()->toRfc4122(),
            'Paiement '.$in->mode->label().' de '.Base::fcfa($in->amount), $in->occurredAt);
        if (null !== $session) {
            $this->caisse->recalculer($session);
        }
        $this->em->flush();

        return $payment;
    }

    /** Déclaration de casse (magasinier). */
    public function casse(BreakageInput $in): StockMovement
    {
        $site = $this->context->requireDepot();
        $fiche = $this->catalogue->resoudre($site, $in->product, $in->siteProduct);
        if (0 === $in->fullCrates && 0 === $in->emptyCrates) {
            throw new UnprocessableEntityHttpException('Indiquez le nombre de casiers cassés.');
        }
        if (null !== $in->id && null !== $this->em->find(StockMovement::class, Uuid::fromString($in->id))) {
            throw new ConflictHttpException('Cette casse a déjà été déclarée.');
        }
        $mouvement = $this->stock->mouvement($site, $fiche, StockMovementType::BREAKAGE, -$in->fullCrates, -$in->emptyCrates,
            Constants::SOURCE_CASSE, null, 'Casse : '.$in->reason, $in->occurredAt);
        if (null !== $in->id) {
            $mouvement->setId(Uuid::fromString($in->id));
        }
        $mouvement->setSource(Constants::SOURCE_CASSE, $mouvement->getId()->toRfc4122());
        $this->em->flush();

        return $mouvement;
    }

    /** Retour d'emballages d'un client : casiers dus −, vides au dépôt +. */
    public function retourEmballages(Customer $customer, CrateReturnInput $in): Customer
    {
        $customer = $this->clientDuDepot($customer);
        $site = $this->context->requireDepot();
        $fiche = (null !== $in->product || null !== $in->siteProduct)
            ? $this->catalogue->resoudre($site, $in->product, $in->siteProduct)
            : $this->produitConsigneDe($customer, $site);
        $source = $in->id ?? Uuid::v7()->toRfc4122();
        $label = 'Retour de '.$in->crates.' casier(s) vides';
        $this->ledger->ecrire($customer, LedgerEntryType::CRATES_RETURN, 0, -$in->crates, Constants::SOURCE_RETOUR, $source, $label, $in->occurredAt);
        if (null !== $fiche) {
            $this->stock->mouvement($site, $fiche, StockMovementType::CUSTOMER_RETURN, 0, $in->crates, Constants::SOURCE_RETOUR, $source, $label.' — '.$customer->getName(), $in->occurredAt);
        }
        $this->em->flush();

        return $customer;
    }

    public function clientDuDepot(?Customer $customer): Customer
    {
        $site = $this->context->requireDepot();
        if (null === $customer || $customer->isSupprime() || !$customer->getCompany()?->getId()->equals($site->getCompany()?->getId())) {
            throw new UnprocessableEntityHttpException('Client inconnu dans cette compagnie.');
        }

        return $customer;
    }

    /** Produit consigné le plus acheté par le client dans ce site (pour affecter des vides rendus). */
    private function produitConsigneDe(Customer $customer, \App\Entity\Site $site): ?SiteProduct
    {
        $row = $this->em->createQueryBuilder()
            ->select('IDENTITY(l.siteProduct) AS siteProduct, SUM(l.quantity) AS q')
            ->from(SaleLine::class, 'l')->join('l.sale', 'v')->join('l.siteProduct', 'sp')->join('sp.product', 'p')
            ->where('v.customer = :c')->setParameter('c', $customer->getId(), 'uuid')
            ->andWhere('v.site = :site')->setParameter('site', $site->getId(), 'uuid')
            ->andWhere('p.deposit = true')
            ->groupBy('l.siteProduct')->orderBy('q', 'DESC')->setMaxResults(1)
            ->getQuery()->getOneOrNullResult();
        if (null !== $row) {
            return $this->em->find(SiteProduct::class, Uuid::fromBinary($row['siteProduct']));
        }

        return $this->em->createQueryBuilder()
            ->select('sp')->from(SiteProduct::class, 'sp')->join('sp.product', 'p')
            ->andWhere('sp.site = :site')->setParameter('site', $site->getId(), 'uuid')
            ->andWhere('sp.active = true')->andWhere('p.deposit = true')
            ->orderBy('sp.sortOrder', 'ASC')->setMaxResults(1)
            ->getQuery()->getOneOrNullResult();
    }
}
