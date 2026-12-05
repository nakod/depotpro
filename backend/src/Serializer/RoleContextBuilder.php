<?php

namespace App\Serializer;

use ApiPlatform\State\SerializerContextBuilderInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;

/**
 * Ajoute des groupes de lecture selon le rôle (modèle auto-moto
 * RoleContextBuilder) :
 *  - gérant / propriétaire (et Super-admin) : prix d'achat, marges,
 *    quantités facturées des réceptions, théoriques des inventaires ;
 *  - vendeur et magasinier : jamais (comptage à l'aveugle, pas de marges).
 */
final class RoleContextBuilder implements SerializerContextBuilderInterface
{
    public function __construct(
        private readonly SerializerContextBuilderInterface $decorated,
        private readonly Security $security,
    ) {
    }

    public function createFromRequest(Request $request, bool $normalization, ?array $extractedAttributes = null): array
    {
        $context = $this->decorated->createFromRequest($request, $normalization, $extractedAttributes);
        if (!$normalization || !isset($context['groups'])) {
            return $context;
        }
        $groups = (array) $context['groups'];
        if ($this->security->isGranted('ROLE_MANAGER') || $this->security->isGranted('ROLE_SUPER_ADMIN')) {
            array_push($groups, 'price:purchase', 'receipt:manager', 'stock_count:manager', 'site_product:manager');
        }
        if ($this->security->isGranted('ROLE_SUPER_ADMIN')) {
            $groups[] = 'admin:read';
        }
        $context['groups'] = array_values(array_unique($groups));

        return $context;
    }
}
