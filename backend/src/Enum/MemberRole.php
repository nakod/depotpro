<?php

namespace App\Enum;

/**
 * Rôle d'un utilisateur dans une compagnie ou un site (table dp_membership).
 * Stocké en VARCHAR (pas d'ENUM natif). Les rôles de compagnie (OWNER,
 * DIRECTOR) ont site_id NULL et valent sur tous les sites ; les rôles de site
 * (MANAGER, SELLER, STOREKEEPER) ont un site.
 */
enum MemberRole: string
{
    case OWNER = 'owner';
    case DIRECTOR = 'director';
    case MANAGER = 'manager';
    case SELLER = 'seller';
    case STOREKEEPER = 'storekeeper';

    public function label(): string
    {
        return match ($this) {
            self::OWNER => 'Propriétaire',
            self::DIRECTOR => 'Directeur',
            self::MANAGER => 'Gérant',
            self::SELLER => 'Vendeur',
            self::STOREKEEPER => 'Magasinier',
        };
    }

    public function securityRole(): string
    {
        return 'ROLE_'.strtoupper($this->value);
    }

    /** Rôle de compagnie : valable sur tous les sites (site_id NULL). */
    public function isCompanyRole(): bool
    {
        return \in_array($this, [self::OWNER, self::DIRECTOR], true);
    }

    public function isSiteRole(): bool
    {
        return !$this->isCompanyRole();
    }

    /** Ordre de préférence quand un compte a plusieurs rôles. */
    public function poids(): int
    {
        return match ($this) {
            self::OWNER => 5,
            self::DIRECTOR => 4,
            self::MANAGER => 3,
            self::SELLER => 2,
            self::STOREKEEPER => 1,
        };
    }
}
