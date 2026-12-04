<?php

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * Tâche exécutée par la commande unique app:cron (modèle mimmo
 * dp_scheduled_task) : expression cron, dernière exécution, résultat.
 */
#[ORM\Table(name: 'dp_scheduled_task')]
#[ORM\UniqueConstraint(name: 'UNIQ_TASK_NAME', columns: ['name'])]
#[ORM\Entity]
class ScheduledTask extends BaseEntity
{
    #[ORM\Column(type: Types::STRING, length: 60)]
    private string $name;

    /** Commande Symfony (app:alertes:envoyer). */
    #[ORM\Column(type: Types::STRING, length: 120)]
    private string $command;

    #[ORM\Column(type: Types::STRING, length: 60)]
    private string $expression;

    #[ORM\Column(type: Types::BOOLEAN)]
    private bool $active = true;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $lastRunAt = null;

    #[ORM\Column(type: Types::INTEGER, nullable: true)]
    private ?int $lastCode = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $lastOutflowAt = null;

    public function __construct(string $name, string $command, string $expression)
    {
        parent::__construct();
        $this->name = $name;
        $this->command = $command;
        $this->expression = $expression;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getCommand(): string
    {
        return $this->command;
    }

    public function getExpression(): string
    {
        return $this->expression;
    }

    public function setExpression(string $expression): static
    {
        $this->expression = $expression;

        return $this;
    }

    public function isActive(): bool
    {
        return $this->active;
    }

    public function setActive(bool $active): static
    {
        $this->active = $active;

        return $this;
    }

    public function getLastRunAt(): ?\DateTimeImmutable
    {
        return $this->lastRunAt;
    }

    public function getLastCode(): ?int
    {
        return $this->lastCode;
    }

    public function getLastOutflowAt(): ?string
    {
        return $this->lastOutflowAt;
    }

    public function recordRun(\DateTimeImmutable $le, int $code, string $sortie): void
    {
        $this->lastRunAt = $le;
        $this->lastCode = $code;
        $this->lastOutflowAt = mb_substr($sortie, 0, 5000);
    }
}
