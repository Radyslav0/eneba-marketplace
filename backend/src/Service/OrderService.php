<?php

namespace App\Service;

use App\Entity\Offer;
use App\Entity\Order;
use App\Entity\OrderItem;
use App\Entity\User;
use App\Enum\OrderStatus;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Clock\ClockInterface;

/**
 * Checkout in two steps:
 *  1. create(): a pending order with prices taken from the DB (the client sends only offer ids
 *     and quantities), so the buyer sees the exact final total before paying.
 *  2. pay(): validate card format, then in ONE transaction: decrement stock, bump sold counts,
 *     generate one key per unit, charge, mark paid. Sold out or declined = full rollback.
 */
final class OrderService
{
    public const MAX_QTY_PER_LINE = 10;
    public const MAX_LINES = 20;
    /** Unpaid orders expire after this long (prices shown at checkout are only promised this long) */
    public const PENDING_TTL_MINUTES = 30;
    /** Cap on open unpaid orders per user, so nobody can pile up orders */
    public const MAX_PENDING_PER_USER = 5;
    private const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid misreading

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly PaymentSimulator $payments,
        private readonly ClockInterface $clock,
    ) {
    }

    /** @param mixed $rawItems expected: list<array{offerId: int, quantity: int}> */
    public function create(User $user, mixed $rawItems): Order
    {
        $this->assertVerified($user);
        $this->expireStale();
        $open = (int) $this->em->getConnection()->fetchOne("SELECT COUNT(*) FROM orders WHERE user_id = ? AND status = 'pending'", [$user->getId()]);
        if ($open >= self::MAX_PENDING_PER_USER) {
            throw new OrderException(sprintf('You have %d unpaid orders. Pay one of them or wait until they expire (%d minutes after creation).', $open, self::PENDING_TTL_MINUTES), 429);
        }
        if (!is_array($rawItems) || !$rawItems || count($rawItems) > self::MAX_LINES) {
            throw new OrderException('Your cart is empty or invalid.', 422);
        }

        // Normalize + merge duplicate offers
        $quantities = [];
        foreach ($rawItems as $item) {
            $offerId = filter_var($item['offerId'] ?? null, FILTER_VALIDATE_INT);
            $qty = filter_var($item['quantity'] ?? null, FILTER_VALIDATE_INT);
            if (false === $offerId || false === $qty || $qty < 1) {
                throw new OrderException('Invalid cart item.', 422);
            }
            $quantities[$offerId] = ($quantities[$offerId] ?? 0) + $qty;
        }

        $offers = $this->em->getRepository(Offer::class)->findBy(['id' => array_keys($quantities)]);
        $byId = [];
        foreach ($offers as $offer) {
            $byId[$offer->getId()] = $offer;
        }

        $problems = [];
        foreach ($quantities as $offerId => $qty) {
            $offer = $byId[$offerId] ?? null;
            if (!$offer) {
                $problems[$offerId] = 'This offer is no longer available.';
            } elseif ($qty > self::MAX_QTY_PER_LINE) {
                $problems[$offerId] = sprintf('You can buy at most %d of one item.', self::MAX_QTY_PER_LINE);
            } elseif ($qty > $offer->getStock()) {
                $problems[$offerId] = 0 === $offer->getStock() ? 'Sold out.' : sprintf('Only %d left in stock.', $offer->getStock());
            }
        }
        if ($problems) {
            throw new OrderException('Some items in your cart are unavailable.', 409, $problems);
        }

        $order = new Order($user);
        foreach ($quantities as $offerId => $qty) {
            $order->addItem(new OrderItem($order, $byId[$offerId], $qty));
        }
        $this->em->persist($order);
        $this->em->flush();

        return $order;
    }

    /** @param array<string, mixed> $card */
    public function pay(Order $order, array $card): Order
    {
        if (OrderStatus::Paid === $order->getStatus()) {
            return $order; // idempotent: a double-click or retry doesn't charge or issue keys twice
        }
        if (OrderStatus::Pending === $order->getStatus() && $this->expireStale() > 0) {
            $this->em->refresh($order);
        }
        if (OrderStatus::Expired === $order->getStatus()) {
            throw new OrderException(sprintf('This order expired after %d minutes without payment. Please check out again from your cart.', self::PENDING_TTL_MINUTES), 409);
        }
        if (OrderStatus::Pending !== $order->getStatus()) {
            throw new OrderException('This order can no longer be paid. Please place a new order.', 409);
        }

        $this->assertVerified($order->getUser());
        $cardNumber = $this->payments->validate($card);

        $conn = $this->em->getConnection();
        $items = $order->getItems()->toArray();
        // Lock rows in a consistent order (offer id) so concurrent checkouts can't deadlock
        usort($items, static fn (OrderItem $a, OrderItem $b) => ($a->getOffer()?->getId() ?? 0) <=> ($b->getOffer()?->getId() ?? 0));

        try {
            $this->em->wrapInTransaction(function () use ($conn, $items, $order, $cardNumber) {
                foreach ($items as $item) {
                    $offer = $item->getOffer();
                    // Atomic check-and-decrement: safe under concurrency without SELECT ... FOR UPDATE
                    $updated = $offer ? $conn->executeStatement(
                        'UPDATE offer SET stock = stock - :qty WHERE id = :id AND stock >= :qty',
                        ['qty' => $item->getQuantity(), 'id' => $offer->getId()],
                    ) : 0;
                    if (1 !== $updated) {
                        throw new OrderException(sprintf('"%s" from %s sold out before payment. You were not charged.', $item->getProductName(), $item->getSellerName()), 409);
                    }
                    $conn->executeStatement(
                        'UPDATE product SET sold_count = sold_count + :qty WHERE id = :id',
                        ['qty' => $item->getQuantity(), 'id' => $offer->getProduct()->getId()],
                    );
                    for ($i = 0; $i < $item->getQuantity(); ++$i) {
                        $item->addKey($this->generateKey());
                    }
                }
                // Charge last: if it is declined, the stock changes above are rolled back
                $this->payments->charge($cardNumber, $order->getTotalCents());
                $order->markPaid();
            });
        } catch (OrderException $e) {
            // Decline (402): order stays pending so the buyer can retry with another card.
            // Sold out (409): order can never be fulfilled, mark it failed. The transaction was
            // rolled back and the EntityManager closed, so use a plain SQL update.
            if (409 === $e->status) {
                $conn->executeStatement("UPDATE orders SET status = 'failed' WHERE id = ?", [$order->getId()]);
            }
            throw $e;
        }

        return $order;
    }

    /**
     * Marks pending orders older than PENDING_TTL_MINUTES as expired (one UPDATE, done lazily on
     * order reads/writes instead of a cron job, since the free tier has no scheduler).
     *
     * @return int number of orders expired
     */
    public function expireStale(): int
    {
        $cutoff = $this->clock->now()->modify(sprintf('-%d minutes', self::PENDING_TTL_MINUTES));

        return $this->em->getConnection()->executeStatement(
            "UPDATE orders SET status = 'expired' WHERE status = 'pending' AND created_at < ?",
            [$cutoff->format('Y-m-d H:i:s')],
        );
    }

    /** Checkout requires a verified email (403 with code email_unverified, so the UI can point to the inbox) */
    private function assertVerified(User $user): void
    {
        if (!$user->isEmailVerified()) {
            throw new OrderException('Please verify your email address before checking out.', 403, ['code' => 'email_unverified']);
        }
    }

    /** e.g. "K7XQP-M2RTA-9HWZE": 75 bits of CSPRNG randomness */
    private function generateKey(): string
    {
        $groups = [];
        for ($g = 0; $g < 3; ++$g) {
            $chunk = '';
            for ($i = 0; $i < 5; ++$i) {
                $chunk .= self::KEY_ALPHABET[random_int(0, strlen(self::KEY_ALPHABET) - 1)];
            }
            $groups[] = $chunk;
        }

        return implode('-', $groups);
    }
}
