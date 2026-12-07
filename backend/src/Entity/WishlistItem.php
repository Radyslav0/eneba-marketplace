<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/** One product on one user's wishlist. The (user, product) pair is unique, so adding twice is a no-op. */
#[ORM\Entity]
#[ORM\Table(name: 'wishlist_item')]
#[ORM\UniqueConstraint(name: 'UNIQ_WISHLIST_USER_PRODUCT', columns: ['user_id', 'product_id'])]
class WishlistItem
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    public function __construct(
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private User $user,
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private Product $product,
    ) {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int { return $this->id; }
    public function getUser(): User { return $this->user; }
    public function getProduct(): Product { return $this->product; }
}
