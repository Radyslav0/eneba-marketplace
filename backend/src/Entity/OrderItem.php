<?php

namespace App\Entity;

use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

/**
 * Product/seller names and the unit price are copied at purchase time, so order
 * history stays correct even if the offer later changes price or is removed.
 */
#[ORM\Entity]
class OrderItem
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(inversedBy: 'items'), ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Order $order;

    #[ORM\ManyToOne, ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?Offer $offer;

    #[ORM\Column(length: 160)]
    private string $productName;

    #[ORM\Column(length: 160)]
    private string $productSlug;

    #[ORM\Column(length: 100)]
    private string $sellerName;

    #[ORM\Column(length: 100)]
    private string $platformName;

    #[ORM\Column(length: 100)]
    private string $regionName;

    #[ORM\Column]
    private int $unitPriceCents;

    #[ORM\Column]
    private int $quantity;

    /** @var Collection<int, DigitalKey> */
    #[ORM\OneToMany(targetEntity: DigitalKey::class, mappedBy: 'orderItem', cascade: ['persist'])]
    private Collection $keys;

    public function __construct(Order $order, Offer $offer, int $quantity)
    {
        $product = $offer->getProduct();
        $this->order = $order;
        $this->offer = $offer;
        $this->productName = $product->getName();
        $this->productSlug = $product->getSlug();
        $this->sellerName = $offer->getSeller()->getName();
        $this->platformName = $product->getPlatform()->getName();
        $this->regionName = $product->getRegion()->getName();
        $this->unitPriceCents = $offer->getPriceCents();
        $this->quantity = $quantity;
        $this->keys = new ArrayCollection();
    }

    public function addKey(string $code): void
    {
        $this->keys->add(new DigitalKey($this, $code));
    }

    public function getLineTotalCents(): int { return $this->unitPriceCents * $this->quantity; }
    public function getId(): ?int { return $this->id; }
    public function getOffer(): ?Offer { return $this->offer; }
    public function getProductName(): string { return $this->productName; }
    public function getProductSlug(): string { return $this->productSlug; }
    public function getSellerName(): string { return $this->sellerName; }
    public function getPlatformName(): string { return $this->platformName; }
    public function getRegionName(): string { return $this->regionName; }
    public function getUnitPriceCents(): int { return $this->unitPriceCents; }
    public function getQuantity(): int { return $this->quantity; }
    /** @return Collection<int, DigitalKey> */
    public function getKeys(): Collection { return $this->keys; }
}
