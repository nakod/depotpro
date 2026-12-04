<?php

namespace App\Entity;

interface SoftDeletableInterface
{
    public function getVersion(): int;

    public function getExpectedVersion(): ?int;

    public function getDeletedAt(): ?\DateTimeImmutable;

    public function softDelete(): void;
}
