<?php

namespace App\Entity;

/**
 * Opération créée sur un appareil (vente, paiement, réception…) : porte
 * l'auteur, l'appareil, l'impersonateur éventuel, l'heure de l'appareil
 * (creeLe) et l'heure de réception au serveur (recuLe).
 */
interface OperationInterface extends SiteScopedInterface
{
    public function getUser(): ?User;

    public function setUser(?User $user): static;

    public function getDevice(): ?Device;

    public function setDevice(?Device $device): static;

    public function getImpersonator(): ?User;

    public function setImpersonator(?User $impersonator): static;

    public function getOccurredAt(): ?\DateTimeImmutable;

    public function setOccurredAt(?\DateTimeImmutable $occurredAt): static;

    public function getReceivedAt(): ?\DateTimeImmutable;

    public function setReceivedAt(?\DateTimeImmutable $receivedAt): static;
}
