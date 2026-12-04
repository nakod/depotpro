<?php

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\QueryParameter;
use App\State\Provider\ReportProvider;

/**
 * Ressources calculées (sans table) : tableau de bord, rapports, rapport de
 * caisse. Les chiffres viennent de App\Service\RapportService et CaisseService.
 */
#[ApiResource(
    shortName: 'Rapports',
    operations: [
        new Get(uriTemplate: '/dashboard', provider: ReportProvider::class, name: 'dashboard',
            security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')",
            parameters: [
                'date' => new QueryParameter(description: 'Jour (AAAA-MM-JJ), aujourd\'hui par défaut'),
                'site' => new QueryParameter(description: '« all » : vue « Tous les sites » (OWNER, DIRECTOR ; défaut sans site actif), ou UUID d\'un site de la compagnie'),
                'company' => new QueryParameter(description: 'Super-admin (consultation) : UUID de la compagnie'),
            ]),
        new Get(uriTemplate: '/reports/sales', provider: ReportProvider::class, name: 'sales_report',
            security: "is_granted('ROLE_MANAGER') or is_granted('ROLE_SUPER_ADMIN')",
            parameters: [
                'period' => new QueryParameter(description: 'week | month | quarter'),
                'site' => new QueryParameter(description: '« all » ou UUID'),
                'company' => new QueryParameter(description: 'Super-admin (consultation) : UUID de la compagnie'),
                'format' => new QueryParameter(description: 'csv pour un export'),
            ]),
        new Get(uriTemplate: '/cash-report', provider: ReportProvider::class, name: 'cash_report',
            security: "is_granted('ROLE_SELLER')",
            parameters: ['session' => new QueryParameter(description: 'UUID de la session de caisse (sinon la caisse ouverte)')]),
    ],
)]
final class Dashboard
{
}
