<?php

namespace App\Logger;

use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Point d'entrée unique des journaux applicatifs (modèle mimmo Logger\Log) :
 * un canal par usage, fichiers sous var/log (config/packages/monolog.yaml).
 */
final class Log
{
    public function __construct(
        #[Autowire(service: 'monolog.logger.audit')] private readonly LoggerInterface $audit,
        #[Autowire(service: 'monolog.logger.whatsapp')] private readonly LoggerInterface $whatsapp,
        #[Autowire(service: 'monolog.logger.sync')] private readonly LoggerInterface $sync,
        private readonly LoggerInterface $app,
    ) {
    }

    public function audit(string $message, array $context = []): void
    {
        $this->audit->info($message, $context);
    }

    public function whatsapp(string $message, array $context = []): void
    {
        $this->whatsapp->info($message, $context);
    }

    public function sync(string $message, array $context = []): void
    {
        $this->sync->info($message, $context);
    }

    public function error(string $message, array $context = []): void
    {
        $this->app->error($message, $context);
    }
}
