<?php

namespace App\Entity;

use App\Enum\OrderStatus;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'orders')] // "order" is reserved in SQL
class Order
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 20, enumType: OrderStatus::class)]
    private OrderStatus $status = OrderStatus::Pending;

    /** Always computed server-side from offer prices; never taken from the client */
    #[ORM\Column]
    private int $totalCents = 0;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $paidAt = null;

    /** @var Collection<int, OrderItem> */
    #[ORM\OneToMany(targetEntity: OrderItem::class, mappedBy: 'order', cascade: ['persist'])]
    private Collection $items;

    public function __construct(
        // Deleting a user deletes their orders (account deletion requirement)
        #[ORM\ManyToOne, ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')] private User $user,
    ) {
        $this->createdAt = new \DateTimeImmutable();
        $this->items = new ArrayCollection();
    }

    public function addItem(OrderItem $item): void
    {
        $this->items->add($item);
        $this->totalCents += $item->getLineTotalCents();
    }

    public function markPaid(): void
    {
        $this->status = OrderStatus::Paid;
        $this->paidAt = new \DateTimeImmutable();
    }

    public function markFailed(): void
    {
        $this->status = OrderStatus::Failed;
    }

    public function getId(): ?int { return $this->id; }
    public function getUser(): User { return $this->user; }
    public function getStatus(): OrderStatus { return $this->status; }
    public function getTotalCents(): int { return $this->totalCents; }
    public function getCreatedAt(): \DateTimeImmutable { return $this->createdAt; }
    public function getPaidAt(): ?\DateTimeImmutable { return $this->paidAt; }
    /** @return Collection<int, OrderItem> */
    public function getItems(): Collection { return $this->items; }

    /** @return list<OrderItem> in insertion (id) order */
    public function getSortedItems(): array
    {
        $items = $this->items->getValues();
        usort($items, static fn (OrderItem $a, OrderItem $b) => $a->getId() <=> $b->getId());

        return $items;
    }
}
