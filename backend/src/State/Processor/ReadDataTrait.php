<?php

namespace App\State\Processor;

use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Opération POST /ressources/{id}/action avec un DTO en entrée : l'entité
 * lue par API Platform est dans les attributs de la requête (read_data).
 */
trait ReadDataTrait
{
    /**
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T
     */
    private function lu(array $context, string $class): object
    {
        $data = ($context['request'] ?? null)?->attributes->get('read_data') ?? ($context['previous_data'] ?? null);
        if (!$data instanceof $class) {
            throw new NotFoundHttpException('Ressource introuvable.');
        }

        return $data;
    }
}
