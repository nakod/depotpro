<?php

namespace App\Service\Schedule;

use App\Entity\ScheduledTask;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Input\StringInput;
use Symfony\Component\Console\Output\BufferedOutput;
use Symfony\Component\HttpKernel\KernelInterface;

/**
 * Lance, en un seul tour, les tâches récurrentes qui sont dues (modèle mimmo
 * TaskRunner). Appelé chaque minute par l'unique ligne de crontab
 * (`php bin/console app:cron`). Les commandes s'exécutent dans le processus
 * courant ; chaque échec est rattrapé et l'EntityManager remis en service.
 */
class TaskRunner
{
    /** Tâches installées par défaut (nom => [commande, expression cron]). */
    public const DEFAUT = [
        'alerts' => ['app:alerts:send', '* * * * *'],
        'reconciliation' => ['app:payments:reconcile', '*/5 * * * *'],
        'daily_report' => ['app:report:daily', '*/15 * * * *'],
        'stock_check' => ['app:stock:rebuild --check', '30 2 * * *'],
    ];

    public const BUDGET = 50;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ManagerRegistry $registry,
        private readonly KernelInterface $kernel,
    ) {
    }

    /** Crée les tâches par défaut absentes. */
    public function installer(): int
    {
        $repo = $this->em->getRepository(ScheduledTask::class);
        $n = 0;
        foreach (self::DEFAUT as $name => [$command, $expression]) {
            if (null === $repo->findOneBy(['name' => $name])) {
                $this->em->persist(new ScheduledTask($name, $command, $expression));
                ++$n;
            }
        }
        $this->em->flush();

        return $n;
    }

    /**
     * @param string[] $noms n'examiner que ces tâches (toutes si vide)
     *
     * @return array<int, array{nom:string, statut:string, code:?int, sortie:string}>
     */
    public function run(array $noms = [], bool $force = false, ?\DateTimeImmutable $maintenant = null): array
    {
        $this->installer();
        $maintenant ??= new \DateTimeImmutable();
        $debut = microtime(true);
        $rapport = [];

        foreach ($this->em->getRepository(ScheduledTask::class)->findBy([], ['name' => 'ASC']) as $tache) {
            if ([] !== $noms && !\in_array($tache->getName(), $noms, true)) {
                continue;
            }
            if (!$force && (!$tache->isActive() || !(new CronExpression($tache->getExpression()))->estDue($tache->getLastRunAt(), $maintenant))) {
                $rapport[] = ['name' => $tache->getName(), 'status' => 'non due', 'code' => null, 'sortie' => ''];
                continue;
            }
            if (microtime(true) - $debut > self::BUDGET) {
                $rapport[] = ['name' => $tache->getName(), 'status' => 'reportée', 'code' => null, 'sortie' => ''];
                continue;
            }
            [$code, $sortie] = $this->executer($tache->getCommand());
            $tache = $this->em->find(ScheduledTask::class, $tache->getId());
            $tache->recordRun($maintenant, $code, $sortie);
            $this->em->flush();
            $rapport[] = ['name' => $tache->getName(), 'status' => 0 === $code ? 'ok' : 'échec', 'code' => $code, 'sortie' => $sortie];
        }

        return $rapport;
    }

    /** @return array{0:int, 1:string} */
    private function executer(string $command): array
    {
        $application = new Application($this->kernel);
        $application->setAutoExit(false);
        $application->setCatchExceptions(false);
        $sortie = new BufferedOutput();
        try {
            $code = $application->run(new StringInput($command.' --no-interaction'), $sortie);
        } catch (\Throwable $e) {
            $code = 1;
            $sortie->writeln('Erreur : '.$e->getMessage());
        }
        if (!$this->em->isOpen()) {
            $this->registry->resetManager();
        }

        return [$code, $sortie->fetch()];
    }
}
