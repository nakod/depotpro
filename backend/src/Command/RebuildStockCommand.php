<?php

namespace App\Command;

use App\Entity\Customer;
use App\Entity\Site;
use App\Service\CustomerLedgerService;
use App\Service\StockService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Recalcule les stocks et les soldes clients depuis les journaux et signale
 * tout écart avec le cache.
 *
 * Usage : app:stock:rebuild [--check] (sans correction : code 1 si écart)
 */
#[AsCommand(name: 'app:stock:rebuild', description: 'Recalcule stocks et soldes clients depuis les journaux.')]
class RebuildStockCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly StockService $stock,
        private readonly CustomerLedgerService $ledger,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('check', null, InputOption::VALUE_NONE, 'Signaler les écarts sans corriger');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $corriger = !$input->getOption('check');
        $ecarts = 0;
        foreach ($this->em->getRepository(Site::class)->findAll() as $site) {
            foreach ($this->stock->reconstruire($site, $corriger) as $e) {
                ++$ecarts;
                $io->writeln(\sprintf('<comment>%s · %s : cache %d/%d, journal %d/%d</comment>', $site->getName(), $e['product'], $e['cache'][0], $e['cache'][1], $e['journal'][0], $e['journal'][1]));
            }
        }
        foreach ($this->em->getRepository(Customer::class)->findAll() as $customer) {
            [$a, $c] = [$customer->getMoneyBalance(), $customer->getCrateBalance()];
            $this->ledger->recalculer($customer);
            if ($a !== $customer->getMoneyBalance() || $c !== $customer->getCrateBalance()) {
                ++$ecarts;
                $io->writeln(\sprintf('<comment>Client %s : cache %d/%d, journal %d/%d</comment>', $customer->getName(), $a, $c, $customer->getMoneyBalance(), $customer->getCrateBalance()));
            }
        }
        if ($corriger) {
            $this->em->flush();
        } else {
            $this->em->clear();
        }
        0 === $ecarts ? $io->success('Aucun écart entre les journaux et le cache.') : $io->warning(\sprintf('%d écart(s) %s.', $ecarts, $corriger ? 'corrigé(s)' : 'trouvé(s)'));

        return (!$corriger && $ecarts > 0) ? Command::FAILURE : Command::SUCCESS;
    }
}
