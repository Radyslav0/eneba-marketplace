<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Controller\WishlistController;
use App\Entity\Platform;
use App\Entity\Product;
use App\Entity\Region;
use App\Entity\User;
use App\Enum\ProductType;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;

/** HTTP-level tests of /api/me/wishlist against the PostgreSQL test database (real routing, JWT auth, SQL). */
final class WishlistApiTest extends WebTestCase
{
    private static bool $schemaReady = false;
    private KernelBrowser $client;
    private EntityManagerInterface $em;
    /** @var list<int> */
    private array $productIds = [];

    protected function setUp(): void
    {
        $this->client = self::createClient();
        if (!self::$schemaReady) {
            $app = new Application(self::$kernel);
            $app->setAutoExit(false);
            $app->run(new ArrayInput(['command' => 'doctrine:database:create', '--if-not-exists' => true]), new NullOutput());
            $app->run(new ArrayInput(['command' => 'doctrine:migrations:migrate', '--no-interaction' => true]), new NullOutput());
            self::$schemaReady = true;
        }
        $this->em = self::getContainer()->get(EntityManagerInterface::class);
        $this->em->getConnection()->executeStatement(
            'TRUNCATE wishlist_item, digital_key, order_item, orders, offer, product, seller, platform, region, demo_email, email_verification_token, users RESTART IDENTITY CASCADE'
        );

        $platform = new Platform('steam', 'Steam');
        $region = new Region('global', 'Global');
        $this->em->persist($platform);
        $this->em->persist($region);
        foreach (['alpha', 'beta', 'gamma'] as $slug) {
            $product = new Product($slug, ucfirst($slug), ProductType::Game, 'desc', $platform, $region, 1999, '/x.svg');
            $this->em->persist($product);
            $this->em->flush();
            $this->productIds[] = $product->getId();
        }
    }

    public function testRequiresAuthentication(): void
    {
        $this->client->request('GET', '/api/me/wishlist');
        self::assertResponseStatusCodeSame(401);
    }

    public function testAddListRemove(): void
    {
        $token = $this->tokenFor('a@example.com');
        [$alpha, $beta] = $this->productIds;

        $this->call('PUT', "/api/me/wishlist/$alpha", $token);
        self::assertResponseStatusCodeSame(204);
        $this->call('PUT', "/api/me/wishlist/$beta", $token);
        $this->call('PUT', "/api/me/wishlist/$beta", $token); // idempotent
        self::assertResponseStatusCodeSame(204);

        self::assertSame([$beta, $alpha], $this->listIds($token), 'newest first, no duplicates');

        $this->call('DELETE', "/api/me/wishlist/$alpha", $token);
        self::assertResponseStatusCodeSame(204);
        self::assertSame([$beta], $this->listIds($token));
    }

    public function testUnknownProductIs404(): void
    {
        $this->call('PUT', '/api/me/wishlist/999999', $this->tokenFor('a@example.com'));
        self::assertResponseStatusCodeSame(404);
    }

    public function testUsersCannotSeeOrRemoveEachOthersItems(): void
    {
        $alice = $this->tokenFor('alice@example.com');
        $bob = $this->tokenFor('bob@example.com');
        $alpha = $this->productIds[0];

        $this->call('PUT', "/api/me/wishlist/$alpha", $alice);
        self::assertSame([], $this->listIds($bob), "Bob doesn't see Alice's list");

        $this->call('DELETE', "/api/me/wishlist/$alpha", $bob);
        self::assertResponseStatusCodeSame(404);
        self::assertSame([$alpha], $this->listIds($alice), "Alice's item is untouched");
    }

    public function testMergeAddsGuestItemsIgnoringDuplicatesAndUnknownIds(): void
    {
        $token = $this->tokenFor('a@example.com');
        [$alpha, $beta, $gamma] = $this->productIds;
        $this->call('PUT', "/api/me/wishlist/$alpha", $token);

        $this->call('POST', '/api/me/wishlist/merge', $token, ['productIds' => [$alpha, $beta, $gamma, $beta, 999999, -1, 'x']]);
        self::assertResponseIsSuccessful();
        $ids = array_column($this->json()['items'], 'id');
        sort($ids);
        self::assertSame([$alpha, $beta, $gamma], $ids);

        $this->call('POST', '/api/me/wishlist/merge', $token, ['productIds' => 'nope']);
        self::assertResponseStatusCodeSame(422);
    }

    public function testListIsCapped(): void
    {
        $token = $this->tokenFor('a@example.com');
        $conn = $this->em->getConnection();
        $userId = (int) $conn->fetchOne("SELECT id FROM users WHERE email = 'a@example.com'");
        // Fill the list directly with MAX_ITEMS products
        for ($i = 0; $i < WishlistController::MAX_ITEMS; ++$i) {
            $conn->executeStatement("INSERT INTO product (slug, name, type, description, platform_id, region_id, list_price_cents, image_url, sold_count, created_at)
                SELECT 'bulk-$i', 'Bulk $i', 'game', 'd', platform_id, region_id, 100, '/x.svg', 0, NOW() FROM product LIMIT 1");
            $conn->executeStatement("INSERT INTO wishlist_item (user_id, product_id, created_at) SELECT ?, id, NOW() FROM product WHERE slug = 'bulk-$i'", [$userId]);
        }

        $this->call('PUT', '/api/me/wishlist/'.$this->productIds[0], $token);
        self::assertResponseStatusCodeSame(409);
    }

    private function tokenFor(string $email): string
    {
        $user = new User($email, new \DateTimeImmutable());
        $user->setPassword('unused');
        $this->em->persist($user);
        $this->em->flush();

        return self::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
    }

    private function call(string $method, string $uri, string $token, ?array $body = null): void
    {
        $this->client->request($method, $uri, server: ['HTTP_AUTHORIZATION' => "Bearer $token", 'CONTENT_TYPE' => 'application/json'], content: null === $body ? null : json_encode($body));
    }

    /** @return list<int> */
    private function listIds(string $token): array
    {
        $this->call('GET', '/api/me/wishlist', $token);
        self::assertResponseIsSuccessful();

        return array_column($this->json()['items'], 'id');
    }

    private function json(): array
    {
        return json_decode((string) $this->client->getResponse()->getContent(), true);
    }
}
