<?php

namespace App\Command;

use App\Service\Schedule\TaskRunner;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Unique ligne de crontab (modèle mimmo RunScheduledTasksCommand) :
 *
 *   * * * * * cd /chemin/backend && php bin/console app:cron >> var/log/cron.log 2>&1
 *
 * Usage : app:cron [tâche…] [--force] [--liste]
 */
#[AsCommand(name: 'app:cron', description: 'Exécute les tâches planifiées dues (alertes, rapprochement, rapport journalier, contrôle du stock).')]
class CronCommand extends Command
{
    public function __construct(private readonly TaskRunner $runner)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('taches', InputArgument::IS_ARRAY, 'Noms des tâches (toutes si vide)')
            ->addOption('force', 'f', InputOption::VALUE_NONE, 'Lancer même si la cadence ne l\'appelle pas');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $rapport = $this->runner->run($input->getArgument('taches'), (bool) $input->getOption('force'));
        $io->table(['Tâche', 'Statut', 'Code'], array_map(static fn ($r) => [$r['name'], $r['status'], $r['code'] ?? ''], $rapport));
        foreach ($rapport as $r) {
            if ('' !== trim($r['sortie'])) {
                $io->section($r['name']);
                $io->writeln(trim($r['sortie']));
            }
        }

        return \in_array('échec', array_column($rapport, 'status'), true) ? Command::FAILURE : Command::SUCCESS;
    }
}
