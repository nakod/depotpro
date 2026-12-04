<?php

namespace App\Command;

use App\Service\Payment\PaymentReconciler;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Rapprochement des paiements MTN MoMo / Moov Money des 7 derniers jours
 * (modèle mimmo ReconcilePaymentsCommand) — tâche app:cron toutes les 5 min.
 */
#[AsCommand(name: 'app:payments:reconcile', description: 'Rapproche les paiements mobile money déclarés en caisse.')]
class ReconcilePaymentsCommand extends Command
{
    public function __construct(private readonly PaymentReconciler $reconciler)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $s = $this->reconciler->rapprocherEnAttente(new \DateTimeImmutable('-7 days'));
        $output->writeln(\sprintf('Rapprochés : %d · échoués : %d · en attente : %d', $s['rapproches'], $s['echoues'], $s['attente']));

        return Command::SUCCESS;
    }
}
