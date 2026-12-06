<?php

namespace App\Service;

use ApiPlatform\Validator\Exception\ValidationException;
use App\Dto\BreakageInput;
use App\Dto\StockCountInput;
use App\Dto\StockCountRecountInput;
use App\Entity\StockCount;
use App\Dto\CashOpenInput;
use App\Dto\PaymentInput;
use App\Dto\PurchaseReceiptInput;
use App\Dto\CrateReturnInput;
use App\Dto\SyncBatch;
use App\Dto\SyncOperationInput;
use App\Dto\SaleInput;
use App\Entity\Device;
use App\Entity\Customer;
use App\Entity\SyncOperation;
use App\Entity\CashSession;
use App\Enum\AlertSeverity;
use App\Enum\SyncOperationStatus;
use App\Enum\AlertType;
use App\Logger\Log;
use App\Utils\Constants;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface as SerializerException;
use Symfony\Component\Serializer\Normalizer\DenormalizerInterface;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Synchronisation hors ligne (POST /api/sync) :
 *  - lot traité DANS L'ORDRE, une transaction par opération ;
 *  - une opération déjà connue renvoie son résultat précédent (idempotence) ;
 *  - chaque type délègue au service du lot correspondant (aucune règle dupliquée) ;
 *  - contrôles différés → alertes (stock négatif, plafond, heure suspecte),
 *    rejet seulement pour un appareil désactivé ou une opération invalide.
 */
class SyncService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ManagerRegistry $registry,
        private readonly SiteContext $context,
        private readonly DenormalizerInterface $denormalizer,
        private readonly ValidatorInterface $validator,
        private readonly SaleService $ventes,
        private readonly OperationService $operations,
        private readonly CashService $caisse,
        private readonly PurchaseReceiptService $receptions,
        private readonly StockCountService $inventaires,
        private readonly CustomerService $clients,
        private readonly AlertService $alertes,
        private readonly Log $log,
        #[Autowire('%app.ecart_horloge_tolere%')] private readonly int $ecartHorloge,
    ) {
    }

    /**
     * @return array{resultats: array<int, array>, serveurLe: string}
     */
    public function markProcessed(SyncBatch $batch): array
    {
        $site = $this->context->requireDepot();
        $device = $this->device($batch);
        $resultats = [];

        foreach ($batch->operations as $op) {
            $resultats[] = $this->traiterOperation($op, $device);
        }

        if (null !== $device) {
            $device = $this->em->find(Device::class, $device->getId());
            $device?->setLastSyncAt(new \DateTimeImmutable());
            $this->em->flush();
        }
        $this->log->sync('Lot reçu', ['site' => $site->getId()->toRfc4122(), 'device' => $device?->getId()->toRfc4122(), 'operations' => \count($batch->operations)]);

        return ['results' => $resultats, 'serverTime' => (new \DateTimeImmutable())->format(\DATE_ATOM)];
    }

    private function device(SyncBatch $batch): ?Device
    {
        $device = $this->context->getDevice();
        if (null !== $batch->device) {
            $device = $this->em->find(Device::class, Uuid::fromString($batch->device));
            if (null !== $device && !$device->getSite()->getId()->equals($this->context->requireDepot()->getId())) {
                throw new AccessDeniedHttpException("Cet appareil n'appartient pas au dépôt actif.");
            }
        }

        return $device;
    }

    private function traiterOperation(SyncOperationInput $op, ?Device $device): array
    {
        $id = Uuid::fromString((string) $op->id);
        $connue = $this->em->find(SyncOperation::class, $id);
        if (null !== $connue) {
            return $connue->result() + ['duplicate' => true];
        }

        $site = $this->context->requireDepot();
        $operation = new SyncOperation($id, (string) $op->type, $op->payload);
        $operation->setSite($site)->setDevice($this->ref($device))->setUser($this->context->utilisateurGere())->setOccurredAt($op->occurredAt);

        // Rejet sans traitement : appareil désactivé, type inconnu.
        if (null !== $device && !$device->isActive()) {
            return $this->rejeter($operation, 'Appareil désactivé : opération refusée.', true);
        }
        if (!\in_array($op->type, Constants::SYNC_TYPES, true)) {
            return $this->rejeter($operation, \sprintf('Type d\'opération inconnu : %s.', $op->type), false);
        }

        $connection = $this->em->getConnection();
        $connection->beginTransaction();
        try {
            $resourceId = $this->apply($op);
            $operation->markProcessed(SyncOperationStatus::APPLIED, null, $resourceId);
            $this->em->persist($operation);
            $this->controlerHorloge($op, $resourceId);
            $this->em->flush();
            $connection->commit();
        } catch (\Throwable $e) {
            $connection->rollBack();
            $this->reinitialiser();
            $message = $this->message($e);
            $operation = new SyncOperation($id, (string) $op->type, $op->payload);
            $operation->setSite($this->context->requireDepot())
                ->setDevice($this->ref($device))
                ->setUser($this->context->utilisateurGere())
                ->setOccurredAt($op->occurredAt);
            if (!$e instanceof HttpExceptionInterface && !$e instanceof ValidationException && !$e instanceof SerializerException) {
                $this->log->error('Synchro : erreur technique', ['operation' => $id->toRfc4122(), 'exception' => $e]);
            }

            return $this->rejeter($operation, $message, true);
        }

        return $operation->result();
    }

    private function apply(SyncOperationInput $op): ?string
    {
        $payload = $op->payload;
        $payload['occurredAt'] ??= $op->occurredAt?->format(\DATE_ATOM);

        return match ($op->type) {
            'sale.create' => $this->exiger('ROLE_SELLER', fn () => $this->ventes->creer($this->entree($payload, SaleInput::class), true)->getId()->toRfc4122()),
            'payment.create' => $this->exiger('ROLE_SELLER', fn () => $this->operations->encaisser($this->entree($payload, PaymentInput::class))->getId()->toRfc4122()),
            'breakage.declare' => $this->exiger('ROLE_STOREKEEPER', fn () => $this->operations->casse($this->entree($payload, BreakageInput::class))->getId()->toRfc4122()),
            'receipt.count' => $this->exiger('ROLE_STOREKEEPER', fn () => $this->receptions->compter($this->entree($payload, PurchaseReceiptInput::class))->getId()->toRfc4122()),
            'purchase.create' => $this->exiger('ROLE_MANAGER', fn () => $this->receptions->creerEtValider($this->entree($payload, PurchaseReceiptInput::class))->getId()->toRfc4122()),
            'stock_count.count' => $this->exiger('ROLE_STOREKEEPER', fn () => $this->inventaires->compter($this->entree($payload, StockCountInput::class))->getId()->toRfc4122()),
            'stock_count.recount' => $this->exiger('ROLE_STOREKEEPER', function () use ($payload) {
                $in = $this->entree($payload, StockCountRecountInput::class);
                $count = null !== $in->stockCount && Uuid::isValid(basename($in->stockCount)) ? $this->em->find(StockCount::class, Uuid::fromString(basename($in->stockCount))) : null;
                if (null === $count) {
                    throw new UnprocessableEntityHttpException('Inventaire introuvable.');
                }

                return $this->inventaires->recompter($count, $in)->getId()->toRfc4122();
            }),
            'cash.open' => $this->exiger('ROLE_SELLER', function () use ($payload) {
                $in = $this->entree($payload, CashOpenInput::class);

                return $this->caisse->ouvrir($in->openingFloat, null !== $in->id ? Uuid::fromString($in->id) : null, $in->occurredAt)->getId()->toRfc4122();
            }),
            'cash.close' => $this->exiger('ROLE_SELLER', fn () => $this->close($payload)),
            'customer.create' => $this->exiger('ROLE_SELLER', fn () => $this->creerClient($payload)),
            'crate_return.create' => $this->context->isGranted('ROLE_SELLER') || $this->context->isGranted('ROLE_STOREKEEPER')
                ? $this->retour($payload)
                : throw new AccessDeniedHttpException('Votre rôle ne permet pas cette opération.'),
        };
    }

    private function close(array $payload): string
    {
        $session = $this->sessionDepuis($payload['session'] ?? null);
        if (!$this->context->isManager() && !$session->getUser()?->getId()->equals($this->context->getUser()?->getId())) {
            throw new AccessDeniedHttpException('Vous ne pouvez clôturer que votre caisse.');
        }
        $occurredAt = isset($payload['occurredAt']) ? new \DateTimeImmutable($payload['occurredAt']) : null;

        return $this->caisse->close($session, (int) ($payload['countedCash'] ?? 0), $payload['justification'] ?? null, $occurredAt)->getId()->toRfc4122();
    }

    private function sessionDepuis(mixed $ref): CashSession
    {
        $id = \is_string($ref) ? basename($ref) : '';
        $session = Uuid::isValid($id) ? $this->em->find(CashSession::class, Uuid::fromString($id)) : null;

        return $session ?? throw new \Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException('Session de caisse inconnue.');
    }

    private function creerClient(array $payload): string
    {
        $id = $payload['id'] ?? null;
        unset($payload['id'], $payload['occurredAt']);
        /** @var Customer $client */
        $customer = $this->denormalizer->denormalize($payload, Customer::class, 'json', ['groups' => ['customer:write'], 'api_allow_update' => false]);
        if (\is_string($id) && Uuid::isValid($id)) {
            $customer->setId(Uuid::fromString($id));
        }
        $this->clients->preparer($customer, null, true);
        $this->validate($customer);
        $this->em->persist($customer);
        $this->em->flush();

        return $customer->getId()->toRfc4122();
    }

    private function retour(array $payload): string
    {
        if (empty($payload['product']) && empty($payload['siteProduct'])) {
            throw new UnprocessableEntityHttpException('Choisissez le produit des casiers rendus.');
        }
        $customer = $this->denormalizer->denormalize($payload['customer'] ?? null, Customer::class, 'json');
        unset($payload['customer']);
        $in = $this->entree($payload, CrateReturnInput::class);

        return $this->operations->retourEmballages($customer, $in)->getId()->toRfc4122();
    }

    /**
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T
     */
    private function entree(array $payload, string $class): object
    {
        $objet = $this->denormalizer->denormalize($payload, $class, 'json');
        $this->validate($objet);

        return $objet;
    }

    private function validate(object $objet): void
    {
        $violations = $this->validator->validate($objet);
        if (\count($violations) > 0) {
            throw new ValidationException($violations);
        }
    }

    private function exiger(string $role, callable $fn): ?string
    {
        if (!$this->context->isGranted($role)) {
            throw new AccessDeniedHttpException('Votre rôle ne permet pas cette opération.');
        }

        return $fn();
    }

    private function controlerHorloge(SyncOperationInput $op, ?string $resourceId): void
    {
        if (null === $op->occurredAt) {
            return;
        }
        $discrepancy = abs((new \DateTimeImmutable())->getTimestamp() - $op->occurredAt->getTimestamp());
        // Une opération faite hors ligne peut arriver des heures plus tard : seule
        // une heure d'appareil dans le futur est suspecte.
        if ($op->occurredAt->getTimestamp() - time() > $this->ecartHorloge) {
            $this->alertes->creer($this->context->requireDepot(), AlertType::SUSPICIOUS_DEVICE_TIME, AlertSeverity::WARNING,
                \sprintf('Heure de l\'appareil en avance de %d minutes sur le serveur (opération %s).', intdiv($discrepancy, 60), $op->type), 'operation_sync', $resourceId);
        }
    }

    private function rejeter(SyncOperation $operation, string $message, bool $alerter): array
    {
        $operation->markProcessed(SyncOperationStatus::REJECTED, $message);
        $this->em->persist($operation);
        if ($alerter) {
            $this->alertes->creer($this->context->requireDepot(), AlertType::REJECTED_OPERATION, AlertSeverity::WARNING,
                \sprintf('Opération %s rejetée : %s', $operation->getType(), $message), 'operation_sync', $operation->getId()->toRfc4122());
        }
        $this->em->flush();

        return $operation->result();
    }

    /** Appareil géré par l'EntityManager (il a pu être vidé après une opération rejetée). */
    private function ref(?Device $device): ?Device
    {
        return null === $device || $this->em->contains($device) ? $device : $this->em->getReference(Device::class, $device->getId());
    }

    /** Après un échec : EntityManager rouvert et vidé (entités à moitié écrites oubliées). */
    private function reinitialiser(): void
    {
        if (!$this->em->isOpen()) {
            $this->registry->resetManager();
        }
        $this->em->clear();
    }

    private function message(\Throwable $e): string
    {
        if ($e instanceof ValidationException) {
            $msgs = [];
            foreach ($e->getConstraintViolationList() as $v) {
                $msgs[] = ('' !== $v->getPropertyPath() ? $v->getPropertyPath().' : ' : '').$v->getMessage();
            }

            return implode(' ; ', $msgs);
        }
        if ($e instanceof HttpExceptionInterface || $e instanceof SerializerException) {
            return $e->getMessage();
        }

        return 'Erreur technique lors du traitement de l\'opération.';
    }
}
