<?php

namespace App\Dto;

use App\Entity\Product;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

final class CrateReturnInput
{
    #[Assert\Uuid]
    #[Groups(['customer:action'])]
    public ?string $id = null;

    #[Assert\Positive(message: 'Indiquez le nombre de casiers rendus.')]
    #[Groups(['customer:action'])]
    public int $crates = 0;

    /** Produit des casiers rendus (sinon : le produit consigné le plus vendu au client). */
    #[Groups(['customer:action'])]
    public ?Product $product = null;

    #[Groups(['customer:action'])]
    #[Assert\Length(max: 255)]
    public ?string $siteProduct = null;

    #[Groups(['customer:action'])]
    public ?\DateTimeImmutable $occurredAt = null;
}
