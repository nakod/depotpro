<?php

namespace App\Command;

use App\Entity\Site;
use App\Notification\DailyReportNotification;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Cache\Adapter\AdapterInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Messenger\MessageBusInterface;

/**
 * Rapport journalier : pour chaque dépôt dont l'heure réglée
 * (preferencesAlertes.heureRapport) est passée, une seule fois par jour.
 *
 * Usage : app:rapport:journalier [--maintenant] (ignore l'heure réglée)
 */
#[AsCommand(name: 'app:report:daily', description: 'Envoie le rapport journalier des dépôts dont l\'heure est passée.')]
class DailyReportCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MessageBusInterface $bus,
        #[Autowire(service: 'cache.app')] private readonly AdapterInterface $cache,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('maintenant', null, InputOption::VALUE_NONE, 'Envoyer tout de suite, quelle que soit l\'heure réglée');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $jour = new \DateTimeImmutable('today');
        $heure = (new \DateTimeImmutable())->format('H:i');
        $n = 0;
        foreach ($this->em->getRepository(Site::class)->findAll() as $site) {
            if (!$site->isActive() || [] === $site->getDestinatairesAlertes()) {
                continue;
            }
            $prevue = (string) ($site->getAlertPreferences()['reportTime'] ?? '22:00');
            $cle = 'rapport_'.$site->getId()->toRfc4122().'_'.$jour->format('Ymd');
            $item = $this->cache->getItem($cle);
            if ((!$input->getOption('maintenant') && $heure < $prevue) || $item->isHit()) {
                continue;
            }
            $this->bus->dispatch(new DailyReportNotification($site->getId()->toRfc4122(), $jour->format('Y-m-d')));
            $item->set(true)->expiresAfter(172800);
            $this->cache->save($item);
            ++$n;
        }
        $output->writeln(\sprintf('%d rapport(s) envoyé(s).', $n));

        return Command::SUCCESS;
    }
}
