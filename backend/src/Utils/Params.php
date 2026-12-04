<?php

namespace App\Utils;

use Symfony\Component\DependencyInjection\ParameterBag\ParameterBagInterface;

/**
 * Accès typé aux paramètres de config/params.yaml (modèle mimmo Utils\Params).
 */
final class Params
{
    public function __construct(private readonly ParameterBagInterface $bag)
    {
    }

    public function int(string $name): int
    {
        return (int) $this->bag->get('app.'.$name);
    }

    public function string(string $name): string
    {
        return (string) $this->bag->get('app.'.$name);
    }
}
