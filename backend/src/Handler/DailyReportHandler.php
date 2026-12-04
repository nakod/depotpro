<?php

namespace App\Handler;

use App\Entity\Site;
use App\Notification\DailyReportNotification;
use App\Service\Messaging\WhatsAppSenderInterface;
use App\Service\ReportService;
use App\Utils\Base;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Uid\Uuid;

/**
 * Rapport journalier envoyé au propriétaire (maquette caisse.html :
 * « envoyé automatiquement au propriétaire à la clôture »).
 */
#[AsMessageHandler]
final class DailyReportHandler
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ReportService $rapports,
        private readonly WhatsAppSenderInterface $sender,
    ) {
    }

    public function __invoke(DailyReportNotification $message): void
    {
        $this->em->getFilters()->isEnabled('site') && $this->em->getFilters()->disable('site');
        $site = $this->em->find(Site::class, Uuid::fromString($message->depotId));
        if (null === $site || [] === $site->getDestinatairesAlertes()) {
            return;
        }
        $jour = new \DateTimeImmutable($message->date);
        $r = $this->rapports->resumeJour($site, $jour);
        $texte = \sprintf(
            "%s · Rapport du %s\nCA : %s (%d ventes, %d casiers)\nEspèces : %s · MTN : %s · Moov : %s · Crédit : %s\nÉcarts de caisse : %s\nVides au dépôt : %d · chez les clients : %d\nAlertes du jour : %d",
            $site->getName(), $jour->format('d/m/Y'),
            Base::fcfa($r['revenue']), $r['sales'], $r['crates'],
            Base::fcfa($r['methods']['cash'] ?? 0), Base::fcfa($r['methods']['mtn_momo'] ?? 0), Base::fcfa($r['methods']['moov_money'] ?? 0), Base::fcfa($r['methods']['credit'] ?? 0),
            Base::fcfa($r['cashDiscrepancy']), $r['siteEmpty'], $r['customerEmpty'], $r['alerts'],
        );
        foreach ($site->getDestinatairesAlertes() as $number) {
            $this->sender->envoyer($number, $texte);
        }
    }
}
