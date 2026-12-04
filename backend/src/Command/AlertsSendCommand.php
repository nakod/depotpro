<?php

namespace App\Command;

use App\Entity\Alert;
use App\Notification\AlertNotification;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Messenger\MessageBusInterface;

/**
 * Filet de sécurité : remet dans la file les alertes des dernières 24 h non
 * encore envoyées (le handler ne renvoie jamais une alerte déjà envoyée).
 */
#[AsCommand(name: 'app:alerts:send', description: 'Envoie par WhatsApp les alertes en attente.')]
class AlertsSendCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MessageBusInterface $bus,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $alertes = $this->em->getRepository(Alert::class)->createQueryBuilder('a')
            ->andWhere('a.whatsappSentAt IS NULL')
            ->andWhere('a.occurredAt >= :depuis')->setParameter('depuis', new \DateTimeImmutable('-24 hours'))
            ->getQuery()->getResult();
        foreach ($alertes as $a) {
            $this->bus->dispatch(new AlertNotification($a->getId()->toRfc4122(), $a->getSite()->getId()->toRfc4122()));
        }
        $output->writeln(\sprintf('%d alerte(s) examinée(s).', \count($alertes)));

        return Command::SUCCESS;
    }
}
