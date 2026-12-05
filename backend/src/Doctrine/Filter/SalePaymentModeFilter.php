<?php

namespace App\Doctrine\Filter;

use ApiPlatform\Doctrine\Orm\Filter\FilterInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Payment;
use Doctrine\ORM\QueryBuilder;

/**
 * Filtre `paymentMethod` de GET /sales : EXISTS sur les paiements du ticket.
 * `paymentMethod` est calculé (pas une colonne), d'où ce filtre dédié.
 */
final class SalePaymentModeFilter implements FilterInterface
{
    public function apply(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $value = $context['parameter']?->getValue();
        if (!\is_string($value) || '' === trim($value)) {
            return;
        }
        $root = $queryBuilder->getRootAliases()[0];
        $p = $queryNameGenerator->generateParameterName('paymentMethod');
        $queryBuilder->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s fp WHERE fp.sale = %s AND fp.mode = :%s)', Payment::class, $root, $p))
            ->setParameter($p, trim($value));
    }

    public function getDescription(string $resourceClass): array
    {
        return [
            'paymentMethod' => [
                'property' => 'paymentMethod',
                'type' => 'string',
                'required' => false,
                'description' => 'Mode de paiement présent sur le ticket (cash, mtn_momo, moov_money, credit).',
            ],
        ];
    }
}
