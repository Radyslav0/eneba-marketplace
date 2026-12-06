<?php

declare(strict_types=1);

namespace App\Tests\Integration;

use App\Entity\Offer;
use App\Entity\Order;
use App\Entity\Platform;
use App\Entity\Product;
use App\Entity\Region;
use App\Entity\Seller;
use App\Entity\User;
use App\Enum\OrderStatus;
use App\Enum\ProductType;
use App\Service\OrderException;
use App\Service\OrderService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;

/**
 * OrderService::pay() against a real PostgreSQL test database (app_test, created and migrated
 * on first run), because the behaviour under test is transactional: stock, keys and status
 * must change together or not at all.
 */
final class OrderServicePayTest extends KernelTestCase
{
    private const GOOD_CARD = ['cardNumber' => '4242 4242 4242 4242', 'expiry' => '12/35', 'cvc' => '123'];
    private const DECLINED_CARD = ['cardNumber' => '4000 0000 0000 0002', 'expiry' => '12/35', 'cvc' => '123'];

    private static bool $schemaReady = false;
    private EntityManagerInterface $em;
    private OrderService $orders;

    protected function setUp(): void
    {
        self::bootKernel();
        if (!self::$schemaReady) {
            $app = new Application(self::$kernel);
            $app->setAutoExit(false);
            $app->run(new ArrayInput(['command' => 'doctrine:database:create', '--if-not-exists' => true]), new NullOutput());
            $app->run(new ArrayInput(['command' => 'doctrine:migrations:migrate', '--no-interaction' => true]), new NullOutput());
            self::$schemaReady = true;
        }
        $this->em = self::getContainer()->get(EntityManagerInterface::class);
        $this->orders = self::getContainer()->get(OrderService::class);
        $this->em->getConnection()->executeStatement(
            'TRUNCATE digital_key, order_item, orders, offer, product, seller, platform, region, demo_email, email_verification_token, users RESTART IDENTITY CASCADE'
        );
    }

    public function testSuccessfulPaymentDecrementsStockIssuesOneKeyPerUnitAndMarksPaid(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 2, verified: true);

        $paid = $this->orders->pay($order, self::GOOD_CARD);

        self::assertSame(OrderStatus::Paid, $paid->getStatus());
        self::assertSame(3, $this->stockOf($offer));
        $keys = $paid->getItems()->first()->getKeys();
        self::assertCount(2, $keys);
        foreach ($keys as $key) {
            self::assertMatchesRegularExpression('/^[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}$/', $key->getCode());
        }
        self::assertSame(2, (int) $this->em->getConnection()->fetchOne('SELECT sold_count FROM product'));
    }

    public function testPayingTwiceIsIdempotent(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 1, verified: true);

        $this->orders->pay($order, self::GOOD_CARD);
        $this->orders->pay($order, self::GOOD_CARD); // double click / retry

        self::assertSame(4, $this->stockOf($offer));
        self::assertSame(1, (int) $this->em->getConnection()->fetchOne('SELECT COUNT(*) FROM digital_key'));
    }

    public function testDeclinedCardRollsBackStockAndKeysAndLeavesOrderPending(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 2, verified: true);

        $this->expectPayFailure($order, self::DECLINED_CARD, 402);

        self::assertSame(5, $this->stockOf($offer));
        self::assertSame(0, (int) $this->em->getConnection()->fetchOne('SELECT COUNT(*) FROM digital_key'));
        self::assertSame('pending', $this->statusOf($order));
    }

    public function testStockSoldOutBeforePaymentFailsOrderWithoutCharging(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 2, quantity: 2, verified: true);
        // Someone else buys the stock between "create order" and "pay"
        $this->em->getConnection()->executeStatement('UPDATE offer SET stock = 1 WHERE id = ?', [$offer->getId()]);

        $this->expectPayFailure($order, self::GOOD_CARD, 409);

        self::assertSame(1, $this->stockOf($offer));
        self::assertSame(0, (int) $this->em->getConnection()->fetchOne('SELECT COUNT(*) FROM digital_key'));
        self::assertSame('failed', $this->statusOf($order));
    }

    public function testInvalidCardIsRejectedBeforeStockIsTouched(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 1, verified: true);

        $this->expectPayFailure($order, ['cardNumber' => '1234', 'expiry' => '01/81', 'cvc' => 'x'], 422);

        self::assertSame(5, $this->stockOf($offer));
        self::assertSame('pending', $this->statusOf($order));
    }

    public function testUnverifiedEmailCannotPay(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 1, verified: true);
        $this->em->getConnection()->executeStatement('UPDATE users SET email_verified_at = NULL');
        $this->em->refresh($order->getUser());

        $this->expectPayFailure($order, self::GOOD_CARD, 403);

        self::assertSame(5, $this->stockOf($offer));
    }

    public function testPriceComesFromTheDatabaseOffer(): void
    {
        [$order] = $this->pendingOrder(stock: 5, quantity: 3, verified: true);

        self::assertSame(3 * 1999, $order->getTotalCents()); // client sends only offer id + quantity
    }

    public function testOrderOlderThan30MinutesExpiresAndCannotBePaid(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 5, quantity: 1, verified: true);
        $this->em->getConnection()->executeStatement("UPDATE orders SET created_at = NOW() - INTERVAL '31 minutes'");

        $this->expectPayFailure($order, self::GOOD_CARD, 409);

        self::assertSame('expired', $this->statusOf($order));
        self::assertSame(5, $this->stockOf($offer));
    }

    public function testAtMostFivePendingOrdersPerUser(): void
    {
        [$order, $offer] = $this->pendingOrder(stock: 50, quantity: 1, verified: true);
        $items = [['offerId' => $offer->getId(), 'quantity' => 1]];
        for ($i = 0; $i < 4; ++$i) {
            $this->orders->create($order->getUser(), $items); // 2nd..5th pending order
        }

        try {
            $this->orders->create($order->getUser(), $items);
            self::fail('Expected the 6th pending order to be refused');
        } catch (OrderException $e) {
            self::assertSame(429, $e->status);
        }

        // Once older orders expire, the user can order again
        $this->em->getConnection()->executeStatement("UPDATE orders SET created_at = NOW() - INTERVAL '31 minutes'");
        self::assertSame(OrderStatus::Pending, $this->orders->create($order->getUser(), $items)->getStatus());
    }

    /** @return array{Order, Offer} */
    private function pendingOrder(int $stock, int $quantity, bool $verified): array
    {
        $platform = new Platform('steam', 'Steam');
        $region = new Region('global', 'Global');
        $seller = new Seller('TestSeller', 4.5, 100);
        $product = new Product('test-game', 'Test Game', ProductType::Game, 'desc', $platform, $region, 2999, '/x.svg');
        $offer = new Offer($product, $seller, 1999, $stock);
        $user = new User('buyer@example.com', new \DateTimeImmutable());
        $user->setPassword('not-a-real-hash');
        foreach ([$platform, $region, $seller, $product, $offer, $user] as $entity) {
            $this->em->persist($entity);
        }
        $this->em->flush();
        if ($verified) {
            $this->em->getConnection()->executeStatement('UPDATE users SET email_verified_at = NOW()');
            $this->em->refresh($user);
        }

        return [$this->orders->create($user, [['offerId' => $offer->getId(), 'quantity' => $quantity]]), $offer];
    }

    private function expectPayFailure(Order $order, array $card, int $status): void
    {
        try {
            $this->orders->pay($order, $card);
            self::fail("Expected payment to fail with $status");
        } catch (OrderException $e) {
            self::assertSame($status, $e->status, $e->getMessage());
        }
    }

    private function stockOf(Offer $offer): int
    {
        return (int) $this->em->getConnection()->fetchOne('SELECT stock FROM offer WHERE id = ?', [$offer->getId()]);
    }

    private function statusOf(Order $order): string
    {
        return (string) $this->em->getConnection()->fetchOne('SELECT status FROM orders WHERE id = ?', [$order->getId()]);
    }
}
