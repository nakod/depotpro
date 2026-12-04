<?php

namespace App\Handler;

use App\Entity\Alert;
use App\Notification\AlertNotification;
use App\Service\Messaging\WhatsAppSenderInterface;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Uid\Uuid;

/**
 * Envoie une alerte aux destinataires WhatsApp du dépôt si son type est
 * activé dans les préférences (maquette parametres.html, onglet Alertes).
 * Format : « Dépôt Fifadji · Écart d'inventaire de 3 casiers sur … ».
 */
#[AsMessageHandler]
final class AlertNotificationHandler
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly WhatsAppSenderInterface $sender,
    ) {
    }

    public function __invoke(AlertNotification $message): void
    {
        $this->em->getFilters()->isEnabled('site') && $this->em->getFilters()->disable('site');
        $alerte = $this->em->find(Alert::class, Uuid::fromString($message->alerteId));
        if (null === $alerte || null !== $alerte->getWhatsappSentAt()) {
            return;
        }
        $site = $alerte->getSite();
        if (!$site->isAlerteActive($alerte->getType()->value)) {
            return;
        }
        $recipients = $site->getDestinatairesAlertes();
        if ([] === $recipients) {
            return;
        }
        $texte = $site->getName().' · '.$alerte->getMessage();
        foreach ($recipients as $number) {
            $this->sender->envoyer($number, $texte);
        }
        $alerte->markSent();
        $this->em->flush();
    }
}
