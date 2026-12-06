<?php

namespace App\Repository;

use Doctrine\DBAL\Connection;

/**
 * Read side of the catalog, in plain SQL via DBAL.
 * Why not DQL: we need aggregates over offers (lowest price, discount), window
 * functions (total count in the same query) and pg_trgm operators, which DQL
 * doesn't support without custom functions. Writes still go through ORM entities.
 */
final class CatalogRepository
{
    public const SORTS = ['relevance', 'popular', 'price_asc', 'price_desc', 'newest', 'discount'];

    /** pg_trgm thresholds, lowered from defaults (0.3 / 0.6) so 1-2 typos still match */
    private const SIMILARITY_THRESHOLD = '0.25';
    private const WORD_SIMILARITY_THRESHOLD = '0.35';

    public function __construct(private readonly Connection $conn)
    {
    }

    /**
     * Catalog listing + search. Prices are integer cents.
     *
     * @param array{q?: string, platform?: string, region?: string, type?: string, minPrice?: int, maxPrice?: int} $filters
     *
     * @return array{items: list<array<string, mixed>>, total: int}
     */
    public function search(array $filters, string $sort, int $page = 1, int $perPage = 24): array
    {
        $where = [];
        $having = [];
        $params = [];
        $q = trim($filters['q'] ?? '');

        if ('' !== $q) {
            // Session-level thresholds for the % and <% operators (index-backed by the GIN trigram index)
            $this->conn->executeQuery(
                "SELECT set_config('pg_trgm.similarity_threshold', ?, false), set_config('pg_trgm.word_similarity_threshold', ?, false)",
                [self::SIMILARITY_THRESHOLD, self::WORD_SIMILARITY_THRESHOLD],
            );
            $escaped = addcslashes($q, '%_\\');
            $params += ['q' => $q, 'contains' => "%{$escaped}%", 'prefix' => "{$escaped}%"];
            // Substring match OR typo-tolerant whole-name match OR typo-tolerant word match
            $where[] = '(p.name ILIKE :contains OR p.name % :q OR :q <% p.name)';
        }
        foreach (['platform' => 'pl.slug', 'region' => 'r.slug', 'type' => 'p.type'] as $key => $column) {
            if (!empty($filters[$key])) {
                $where[] = "{$column} = :{$key}";
                $params[$key] = $filters[$key];
            }
        }
        // Price filters apply to the lowest offer, i.e. the price the buyer actually pays
        if (isset($filters['minPrice'])) {
            $having[] = 'MIN(o.price_cents) FILTER (WHERE o.stock > 0) >= :minPrice';
            $params['minPrice'] = $filters['minPrice'];
        }
        if (isset($filters['maxPrice'])) {
            $having[] = 'MIN(o.price_cents) FILTER (WHERE o.stock > 0) <= :maxPrice';
            $params['maxPrice'] = $filters['maxPrice'];
        }

        // Exact prefix > contains > fuzzy similarity
        $relevance = '' === $q ? '0' : 'GREATEST(similarity(p.name, :q), word_similarity(:q, p.name))
            + CASE WHEN p.name ILIKE :prefix THEN 0.5 WHEN p.name ILIKE :contains THEN 0.3 ELSE 0 END';

        $orderBy = match ('relevance' === $sort && '' === $q ? 'popular' : $sort) {
            'relevance' => 'relevance DESC, p.sold_count DESC',
            'price_asc' => 'min_price_cents ASC NULLS LAST',
            'price_desc' => 'min_price_cents DESC NULLS LAST',
            'newest' => 'p.created_at DESC',
            'discount' => 'discount_percent DESC NULLS LAST',
            default => 'p.sold_count DESC',
        };

        $sql = sprintf(
            'SELECT p.id, p.slug, p.name, p.type, p.image_url, p.list_price_cents,
                    pl.slug AS platform_slug, pl.name AS platform_name, r.slug AS region_slug, r.name AS region_name,
                    MIN(o.price_cents) FILTER (WHERE o.stock > 0) AS min_price_cents,
                    COUNT(o.id) FILTER (WHERE o.stock > 0) AS offer_count,
                    ROUND(100 - 100.0 * MIN(o.price_cents) FILTER (WHERE o.stock > 0) / p.list_price_cents) AS discount_percent,
                    %s AS relevance,
                    COUNT(*) OVER () AS total
             FROM product p
             JOIN platform pl ON pl.id = p.platform_id
             JOIN region r ON r.id = p.region_id
             LEFT JOIN offer o ON o.product_id = p.id
             %s
             GROUP BY p.id, pl.id, r.id
             %s
             ORDER BY %s, p.id
             LIMIT %d OFFSET %d',
            $relevance,
            $where ? 'WHERE '.implode(' AND ', $where) : '',
            $having ? 'HAVING '.implode(' AND ', $having) : '',
            $orderBy,
            $perPage,
            ($page - 1) * $perPage,
        );

        $rows = $this->conn->fetchAllAssociative($sql, $params);

        return [
            'items' => array_map($this->mapSummary(...), $rows),
            'total' => (int) ($rows[0]['total'] ?? 0),
        ];
    }

    /** @return array<string, mixed>|null product with all seller offers, cheapest first */
    public function findBySlug(string $slug): ?array
    {
        $row = $this->conn->fetchAssociative(
            'SELECT p.*, pl.slug AS platform_slug, pl.name AS platform_name, r.slug AS region_slug, r.name AS region_name
             FROM product p JOIN platform pl ON pl.id = p.platform_id JOIN region r ON r.id = p.region_id
             WHERE p.slug = ?',
            [$slug],
        );
        if (!$row) {
            return null;
        }

        $offers = $this->conn->fetchAllAssociative(
            'SELECT o.id, o.price_cents, o.stock, s.id AS seller_id, s.name AS seller_name, s.rating, s.sales_count
             FROM offer o JOIN seller s ON s.id = o.seller_id
             WHERE o.product_id = ?
             ORDER BY (o.stock > 0) DESC, o.price_cents ASC',
            [$row['id']],
        );

        $inStock = array_filter($offers, static fn (array $o) => $o['stock'] > 0);
        $row['min_price_cents'] = $inStock ? min(array_column($inStock, 'price_cents')) : null;
        $row['offer_count'] = count($inStock);
        $row['discount_percent'] = null !== $row['min_price_cents']
            ? (int) round(100 - 100 * $row['min_price_cents'] / $row['list_price_cents']) : null;

        return $this->mapSummary($row) + [
            'description' => $row['description'],
            'offers' => array_map(static fn (array $o) => [
                'id' => (int) $o['id'],
                'priceCents' => (int) $o['price_cents'],
                'currency' => 'EUR',
                'stock' => (int) $o['stock'],
                'seller' => [
                    'id' => (int) $o['seller_id'],
                    'name' => $o['seller_name'],
                    'rating' => (float) $o['rating'],
                    'salesCount' => (int) $o['sales_count'],
                ],
            ], $offers),
        ];
    }

    /** @return array<string, mixed> options for the store filter UI */
    public function filterOptions(): array
    {
        $range = $this->conn->fetchAssociative('SELECT MIN(price_cents) AS min, MAX(price_cents) AS max FROM offer WHERE stock > 0');

        return [
            'platforms' => $this->conn->fetchAllAssociative('SELECT slug, name FROM platform ORDER BY name'),
            'regions' => $this->conn->fetchAllAssociative('SELECT slug, name FROM region ORDER BY id'),
            'types' => [
                ['slug' => 'game', 'name' => 'Games'],
                ['slug' => 'gift_card', 'name' => 'Gift cards'],
                ['slug' => 'software', 'name' => 'Software'],
            ],
            'priceRange' => ['minCents' => (int) $range['min'], 'maxCents' => (int) $range['max'], 'currency' => 'EUR'],
            'sorts' => self::SORTS,
        ];
    }

    /** @return list<array<string, mixed>> */
    public function banners(): array
    {
        return array_map(static fn (array $b) => [
            'id' => (int) $b['id'],
            'title' => $b['title'],
            'subtitle' => $b['subtitle'],
            'ctaLabel' => $b['cta_label'],
            'link' => $b['link'],
            'imageUrl' => $b['image_url'],
        ], $this->conn->fetchAllAssociative('SELECT * FROM banner ORDER BY position'));
    }

    /** @return list<array<string, mixed>> */
    public function homeBlocks(): array
    {
        return $this->conn->fetchAllAssociative('SELECT type, source, title FROM home_block ORDER BY position');
    }

    /** @return array{name: string, platform: string, type: string}|null */
    public function findImageInfo(string $slug): ?array
    {
        $row = $this->conn->fetchAssociative(
            'SELECT p.name, p.type, pl.name AS platform FROM product p JOIN platform pl ON pl.id = p.platform_id WHERE p.slug = ?',
            [$slug],
        );

        return $row ?: null;
    }

    /** @param array<string, mixed> $r */
    private function mapSummary(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'slug' => $r['slug'],
            'name' => $r['name'],
            'type' => $r['type'],
            'imageUrl' => $r['image_url'],
            'platform' => ['slug' => $r['platform_slug'], 'name' => $r['platform_name']],
            'region' => ['slug' => $r['region_slug'], 'name' => $r['region_name']],
            'currency' => 'EUR',
            'listPriceCents' => (int) $r['list_price_cents'],
            // "from €X": the cheapest in-stock offer; null = out of stock
            'minPriceCents' => null !== $r['min_price_cents'] ? (int) $r['min_price_cents'] : null,
            'offerCount' => (int) $r['offer_count'],
            'discountPercent' => null !== $r['discount_percent'] ? max(0, (int) $r['discount_percent']) : null,
        ];
    }
}
