<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** One seller's price + stock of keys for a product. */
#[ORM\Entity]
#[ORM\UniqueConstraint(columns: ['product_id', 'seller_id'])]
class Offer
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'offers'), ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private Product $product,
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false)] private Seller $seller,
        #[ORM\Column] private int $priceCents,
        #[ORM\Column] private int $stock,
    ) {
    }

    public function getId(): ?int { return $this->id; }
    public function getProduct(): Product { return $this->product; }
    public function getSeller(): Seller { return $this->seller; }
    public function getPriceCents(): int { return $this->priceCents; }
    public function getStock(): int { return $this->stock; }

    public function decreaseStock(int $quantity): void
    {
        if ($quantity > $this->stock) {
            throw new \LogicException('Not enough stock');
        }
        $this->stock -= $quantity;
    }
}
