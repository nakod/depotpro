<?php

namespace App\Service;

use App\Entity\Alert;
use App\Entity\Customer;
use App\Entity\Site;
use App\Entity\Product;
use App\Enum\AlertSeverity;
use App\Enum\AlertType;
use App\Notification\AlertNotification;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\ConsoleEvents;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Messenger\MessageBusInterface;

/**
 * Crée les alertes (Lots 5 à 9) dans la transaction en cours. Une fois la
 * réponse envoyée (ou la commande terminée), chaque alerte part dans la file
 * Messenger pour l'envoi WhatsApp (App\Handler\AlerteNotificationHandler).
 */
class AlertService
{
    /** @var Alert[] */
    private array $nouvelles = [];

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function creer(Site $site, AlertType $type, AlertSeverity $severity, string $message, ?string $sourceType = null, ?string $sourceId = null): Alert
    {
        $alerte = (new Alert($site, $type, $severity, $message))->setSource($sourceType, $sourceId);
        $this->em->persist($alerte);
        $this->nouvelles[] = $alerte;

        return $alerte;
    }

    public function stockNegatif(Site $site, Product $product, int $fullCrates, ?string $sourceType, ?string $sourceId): Alert
    {
        return $this->creer($site, AlertType::NEGATIVE_STOCK, AlertSeverity::CRITICAL,
            \sprintf('Stock négatif sur %s : %d casiers. Vérifiez les ventes faites hors ligne.', self::product($product), $fullCrates), $sourceType, $sourceId);
    }

    public function stockBas(Site $site, Product $product, int $fullCrates, int $seuil): Alert
    {
        return $this->creer($site, AlertType::LOW_STOCK, AlertSeverity::WARNING,
            \sprintf('Stock bas sur %s : %d casiers (seuil %d).', self::product($product), $fullCrates, $seuil), 'product', $product->getId()->toRfc4122());
    }

    public function plafondDepasse(Site $site, Customer $customer, int $solde, ?string $sourceType, ?string $sourceId): Alert
    {
        return $this->creer($site, AlertType::CREDIT_LIMIT_EXCEEDED, AlertSeverity::WARNING,
            \sprintf('Plafond de crédit dépassé pour %s : doit %s (plafond %s).', $customer->getName(), Base::fcfa($solde), Base::fcfa($customer->getCreditLimit())), $sourceType, $sourceId);
    }

    /** Libellé court d'un produit : « Castel 65 cl ». */
    public static function product(Product $product): string
    {
        $format = $product->getFormat() ? trim(explode('·', $product->getFormat())[0]) : '';

        return trim($product->getName().' '.$format);
    }

    /** Messages WhatsApp : rédigés à partir des alertes créées pendant la requête. */
    #[AsEventListener(event: KernelEvents::TERMINATE)]
    #[AsEventListener(event: ConsoleEvents::TERMINATE)]
    public function envoyer(): void
    {
        $alertes = $this->nouvelles;
        $this->nouvelles = [];
        foreach ($alertes as $alerte) {
            if (!$this->em->contains($alerte) || null === $this->em->getUnitOfWork()->getEntityIdentifier($alerte)) {
                continue;
            }
            try {
                $this->bus->dispatch(new AlertNotification($alerte->getId()->toRfc4122(), $alerte->getSite()->getId()->toRfc4122()));
            } catch (\Throwable) {
                // L'alerte reste en base : la tâche app:alertes:envoyer la reprendra.
            }
        }
    }

    /** Pour les tests et les commandes : alertes en attente d'envoi. */
    public function enAttente(): int
    {
        return \count($this->nouvelles);
    }
}
