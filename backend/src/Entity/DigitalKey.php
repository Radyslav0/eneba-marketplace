<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** One activation key, generated on successful payment (one per unit bought). */
#[ORM\Entity]
class DigitalKey
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'keys'), ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private OrderItem $orderItem,
        #[ORM\Column(length: 40, unique: true)] private string $code,
    ) {
    }

    public function getCode(): string { return $this->code; }
}
