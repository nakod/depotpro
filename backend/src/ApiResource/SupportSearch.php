<?php

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\QueryParameter;
use App\State\Provider\SupportProvider;

/**
 * Espace Support : choix de la compagnie, puis du site, puis de l'utilisateur
 * à ouvrir (« Se connecter en tant que »), et fiche de diagnostic d'un site
 * (modèle qoutur ImpersonationController::companies / tailors).
 * Réservé au Support (ROLE_IMPERSONATOR) ; le diagnostic est aussi ouvert au
 * Super-admin, qui ne se connecte jamais en tant qu'un client.
 */
#[ApiResource(
    shortName: 'Support',
    operations: [
        new Get(uriTemplate: '/support/companies', provider: SupportProvider::class, name: 'support_companies',
            parameters: ['q' => new QueryParameter(description: 'Nom de la compagnie')]),
        new Get(uriTemplate: '/support/sites', provider: SupportProvider::class, name: 'support_sites',
            parameters: [
                'q' => new QueryParameter(description: 'Nom, ville ou téléphone'),
                'company' => new QueryParameter(description: 'Identifiant de la compagnie'),
            ]),
        new Get(uriTemplate: '/support/sites/{id}/users', provider: SupportProvider::class, name: 'support_users'),
        new Get(uriTemplate: '/support/sites/{id}/diagnostic', provider: SupportProvider::class, name: 'support_diagnostic',
            security: "is_granted('ROLE_IMPERSONATOR') or is_granted('ROLE_SUPER_ADMIN')"),
        new Get(uriTemplate: '/support/users', provider: SupportProvider::class, name: 'support_search_users',
            parameters: ['q' => new QueryParameter(description: 'Nom ou téléphone')]),
    ],
    security: "is_granted('ROLE_IMPERSONATOR')",
)]
final class SupportSearch
{
    public ?string $id = null;
}
