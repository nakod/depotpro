<?php

namespace App\Service;

use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Compteur d'échecs de connexion en cache (modèle auto-moto Service/Throttle).
 */
class Throttle
{
    public function __construct(
        #[Autowire(service: 'cache.app')] private readonly CacheItemPoolInterface $cache,
        #[Autowire('%app.throttle_max_echecs%')] private readonly int $maxEchecs,
        #[Autowire('%app.throttle_blocage%')] private readonly int $blocage,
    ) {
    }

    public function estBloque(string $cle): bool
    {
        return $this->compte($cle) >= $this->maxEchecs;
    }

    public function echec(string $cle): void
    {
        $item = $this->cache->getItem($this->id($cle));
        $item->set(((int) $item->get()) + 1);
        $item->expiresAfter($this->blocage);
        $this->cache->save($item);
    }

    public function reinitialiser(string $cle): void
    {
        $this->cache->deleteItem($this->id($cle));
    }

    private function compte(string $cle): int
    {
        return (int) $this->cache->getItem($this->id($cle))->get();
    }

    private function id(string $cle): string
    {
        return 'login_throttle_'.hash('sha256', $cle);
    }
}
