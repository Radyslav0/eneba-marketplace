<?php

namespace App\Command;

use App\Entity\Banner;
use App\Entity\HomeBlock;
use App\Entity\Offer;
use App\Entity\Platform;
use App\Entity\Product;
use App\Entity\Region;
use App\Entity\Seller;
use App\Enum\ProductType;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Demo catalog. Runs on every container start (entrypoint) but is a no-op once
 * data exists, so it is safe in production. Game titles are fictional; images are
 * generated SVG placeholders (see ImageController), so no copyrighted content.
 * Deterministic (fixed random seed) so every environment gets the same data.
 */
#[AsCommand(name: 'app:seed', description: 'Seed demo catalog (idempotent)')]
final class SeedCommand extends Command
{
    private const PLATFORMS = [
        'steam' => 'Steam', 'epic' => 'Epic Games', 'playstation' => 'PlayStation',
        'xbox' => 'Xbox', 'nintendo' => 'Nintendo', 'windows' => 'Windows',
    ];

    private const REGIONS = ['global' => 'Global', 'europe' => 'Europe', 'north-america' => 'North America'];

    /** name, rating, total sales */
    private const SELLERS = [
        ['PixelVault', 4.9, 125000], ['KeyNest', 4.7, 48000],
        ['GameDrop EU', 4.5, 23000], ['LootLane', 4.2, 9100],
    ];

    /** name, type, platform, region, list price in cents */
    private const PRODUCTS = [
        ['Starfall Odyssey', 'game', 'steam', 'global', 5999],
        ['Neon Drift Racing', 'game', 'steam', 'europe', 3999],
        ['Shadow of the Iron Crown', 'game', 'playstation', 'europe', 6999],
        ['Kingdoms of Ashvale', 'game', 'steam', 'global', 4999],
        ['Galactic Frontier Tactics', 'game', 'steam', 'global', 2999],
        ['Abyssal Depths', 'game', 'xbox', 'global', 3499],
        ['Cyber Ronin 2088', 'game', 'steam', 'global', 5999],
        ['Moonlit Farmstead', 'game', 'nintendo', 'europe', 2499],
        ['Dragonspire Legends', 'game', 'playstation', 'north-america', 6999],
        ['Polar Rescue Squad', 'game', 'nintendo', 'global', 1999],
        ['Velocity Underground', 'game', 'xbox', 'europe', 4499],
        ['Hollow Lantern', 'game', 'steam', 'global', 1999],
        ['Mech Arena Uprising', 'game', 'epic', 'global', 2999],
        ['Sands of Eternity', 'game', 'epic', 'europe', 3999],
        ['Pixel Dungeon Crawler', 'game', 'steam', 'global', 999],
        ['Ironclad Siege', 'game', 'playstation', 'global', 5499],
        ['Witchwood Chronicles', 'game', 'xbox', 'north-america', 4999],
        ['Sky Pirates of Zephyr', 'game', 'steam', 'europe', 3499],
        ['Steam Gift Card 20 EUR', 'gift_card', 'steam', 'europe', 2000],
        ['Steam Gift Card 50 EUR', 'gift_card', 'steam', 'europe', 5000],
        ['PlayStation Store Gift Card 25 EUR', 'gift_card', 'playstation', 'europe', 2500],
        ['Xbox Gift Card 25 EUR', 'gift_card', 'xbox', 'europe', 2500],
        ['Nintendo eShop Card 15 EUR', 'gift_card', 'nintendo', 'europe', 1500],
        ['Steam Gift Card 20 USD', 'gift_card', 'steam', 'north-america', 1850],
        ['ShieldGuard Antivirus 1 Year', 'software', 'windows', 'global', 3999],
        ['DocuSuite Office 2026', 'software', 'windows', 'global', 9999],
        ['PhotoForge Studio', 'software', 'windows', 'global', 7999],
        ['SecureTunnel VPN 1 Year', 'software', 'windows', 'global', 4999],
        ['CodeCraft IDE Pro', 'software', 'windows', 'global', 8999],
        ['CloudVault Backup 1 TB', 'software', 'windows', 'europe', 5999],
    ];

    public function __construct(private readonly EntityManagerInterface $em)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('reset', null, InputOption::VALUE_NONE, 'DEV ONLY: wipe catalog AND orders, then reseed');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $conn = $this->em->getConnection();

        if ($input->getOption('reset')) {
            $conn->executeStatement('TRUNCATE digital_key, order_item, orders, offer, product, seller, platform, region, banner, home_block RESTART IDENTITY CASCADE');
        } elseif ((int) $conn->fetchOne('SELECT COUNT(*) FROM product') > 0) {
            $io->writeln('Catalog already seeded, skipping.');

            return Command::SUCCESS;
        }

        mt_srand(2026);

        $platforms = [];
        foreach (self::PLATFORMS as $slug => $name) {
            $this->em->persist($platforms[$slug] = new Platform($slug, $name));
        }
        $regions = [];
        foreach (self::REGIONS as $slug => $name) {
            $this->em->persist($regions[$slug] = new Region($slug, $name));
        }
        $sellers = [];
        foreach (self::SELLERS as [$name, $rating, $sales]) {
            $this->em->persist($sellers[] = new Seller($name, $rating, $sales));
        }

        foreach (self::PRODUCTS as $i => [$name, $type, $platform, $region, $listPrice]) {
            $slug = $this->slugify($name);
            $productType = ProductType::from($type);
            $product = new Product(
                $slug, $name, $productType, $this->describe($name, $productType, self::PLATFORMS[$platform], self::REGIONS[$region]),
                $platforms[$platform], $regions[$region], $listPrice,
                "/api/images/products/{$slug}.svg",
                new \DateTimeImmutable(sprintf('-%d days', $i * 7 + mt_rand(0, 6))),
            );
            $product->setSoldCount(mt_rand(50, 5000));
            $this->em->persist($product);

            // 2-4 sellers per product, each with its own price and stock
            $sellerPool = $sellers;
            shuffle($sellerPool);
            foreach (array_slice($sellerPool, 0, mt_rand(2, 4)) as $seller) {
                // Gift cards trade near face value; games/software at a discount to RRP
                $factor = ProductType::GiftCard === $productType ? mt_rand(90, 100) / 100 : mt_rand(45, 95) / 100;
                $price = max(99, (int) (round($listPrice * $factor / 10) * 10) - 1); // e.g. 2349 -> €23.49
                $this->em->persist(new Offer($product, $seller, $price, mt_rand(3, 60)));
            }
        }

        $this->em->persist(new Banner('Winter Sale: discounts of 50% and more', 'Game keys, gift cards and software from trusted sellers. Instant digital delivery.', 'Shop deals', '/store?sort=discount', '/api/images/banners/winter-sale.svg', 1));
        $this->em->persist(new Banner('Gift cards for every platform', 'Top up Steam, PlayStation, Xbox and Nintendo wallets in seconds.', 'Browse gift cards', '/store?type=gift_card', '/api/images/banners/gift-cards.svg', 2));

        $this->em->persist(new HomeBlock('banner', 'banner', null, 1));
        $this->em->persist(new HomeBlock('category_nav', 'categories', null, 2));
        $this->em->persist(new HomeBlock('product_carousel', 'bestsellers', 'Best sellers', 3));
        $this->em->persist(new HomeBlock('product_carousel', 'deals', 'Top deals', 4));

        $this->em->flush();
        $io->success(sprintf('Seeded %d products from %d sellers.', count(self::PRODUCTS), count(self::SELLERS)));

        return Command::SUCCESS;
    }

    private function slugify(string $name): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-');
    }

    private function describe(string $name, ProductType $type, string $platform, string $region): string
    {
        return match ($type) {
            ProductType::Game => "{$name} is an original adventure available as a digital key for {$platform}. Redeem the key in your {$platform} account to download and play. Region: {$region}.",
            ProductType::GiftCard => "{$name}: add funds to your {$platform} wallet instantly. The code is delivered right after payment. Region: {$region}; check your account region before buying.",
            ProductType::Software => "{$name}: a full license key for {$platform}. Activate it in the app after installing. Region: {$region}.",
        };
    }
}
