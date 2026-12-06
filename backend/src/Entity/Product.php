<?php

namespace App\Entity;

use App\Enum\ProductType;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

/**
 * A sellable item (game / gift card / software) for one platform + region.
 * It has no price of its own: price comes from sellers' offers (lowest = "from €X").
 * listPriceCents is the publisher's RRP, used to compute the discount for "Deals".
 * A GIN trigram index on name (product_name_trgm_idx) is created in a migration: Doctrine
 * attributes cannot express gin_trgm_ops, so `doctrine:migrations:diff` will propose
 * "DROP INDEX product_name_trgm_idx": delete that line from any generated migration.
 */
#[ORM\Entity]
class Product
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column]
    private int $soldCount = 0;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    /** @var Collection<int, Offer> */
    #[ORM\OneToMany(targetEntity: Offer::class, mappedBy: 'product')]
    private Collection $offers;

    public function __construct(
        #[ORM\Column(length: 160, unique: true)] private string $slug,
        #[ORM\Column(length: 160)] private string $name,
        #[ORM\Column(length: 20, enumType: ProductType::class)] private ProductType $type,
        #[ORM\Column(type: 'text')] private string $description,
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false)] private Platform $platform,
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false)] private Region $region,
        #[ORM\Column] private int $listPriceCents,
        #[ORM\Column(length: 255)] private string $imageUrl,
        ?\DateTimeImmutable $createdAt = null,
    ) {
        $this->createdAt = $createdAt ?? new \DateTimeImmutable();
        $this->offers = new ArrayCollection();
    }

    public function getId(): ?int { return $this->id; }
    public function getSlug(): string { return $this->slug; }
    public function getName(): string { return $this->name; }
    public function getPlatform(): Platform { return $this->platform; }
    public function getRegion(): Region { return $this->region; }
    public function getImageUrl(): string { return $this->imageUrl; }

    public function addSold(int $quantity): void
    {
        $this->soldCount += $quantity;
    }

    public function setSoldCount(int $soldCount): void
    {
        $this->soldCount = $soldCount;
    }
}
