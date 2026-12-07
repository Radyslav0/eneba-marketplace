<?php

namespace App\Repository;

use Doctrine\DBAL\ArrayParameterType;
use App\Service\CoverVersion;
use Doctrine\DBAL\Connection;

/**
 * Read side of the catalog, in plain SQL via DBAL.
 * Why not DQL: we need aggregates over offers (lowest price, discount, best offer),
 * window functions (total count in the same query) and pg_trgm operators, which DQL
 * doesn't support without custom functions. Writes still go through ORM entities.
 */
final class CatalogRepository
{
    public const SORTS = ['relevance', 'popular', 'price_asc', 'price_desc', 'newest', 'discount'];

    /** Multi-select filters (checkbox facets) => SQL column */
    public const FACETS = ['platform' => 'pl.slug', 'region' => 'r.slug', 'type' => 'p.type'];

    /** pg_trgm thresholds, lowered from defaults (0.3 / 0.6) so 1-2 typos still match */
    private const SIMILARITY_THRESHOLD = '0.25';
    private const WORD_SIMILARITY_THRESHOLD = '0.35';

    private const FROM = 'FROM product p
             JOIN platform pl ON pl.id = p.platform_id
             JOIN region r ON r.id = p.region_id
             LEFT JOIN offer o ON o.product_id = p.id
             LEFT JOIN seller s ON s.id = o.seller_id';

    public function __construct(private readonly Connection $conn, private readonly CoverVersion $covers)
    {
    }

    /**
     * Catalog listing + search. Prices are integer cents.
     *
     * @param array{q?: string, ids?: list<int>, platform?: list<string>, region?: list<string>, type?: list<string>, minPrice?: int, maxPrice?: int} $filters
     *
     * @return array{items: list<array<string, mixed>>, total: int}
     */
    public function search(array $filters, string $sort, int $page = 1, int $perPage = 24): array
    {
        [$where, $having, $params, $types] = $this->conditions($filters);
        $hasQuery = isset($params['q']);

        // Exact prefix > contains > fuzzy similarity
        $relevance = $hasQuery ? 'GREATEST(similarity(p.name, :q), word_similarity(:q, p.name))
            + CASE WHEN p.name ILIKE :prefix THEN 0.5 WHEN p.name ILIKE :contains THEN 0.3 ELSE 0 END' : '0';

        $orderBy = match ('relevance' === $sort && !$hasQuery ? 'popular' : $sort) {
            'relevance' => 'relevance DESC, p.sold_count DESC',
            'price_asc' => 'min_price_cents ASC NULLS LAST',
            'price_desc' => 'min_price_cents DESC NULLS LAST',
            'newest' => 'p.created_at DESC',
            'discount' => 'discount_percent DESC NULLS LAST',
            default => 'p.sold_count DESC',
        };

        // "In stock, cheapest first" ordering used to pick the best offer per product
        $best = 'ORDER BY o.price_cents, o.id) FILTER (WHERE o.stock > 0))[1]';
        $sql = sprintf(
            'SELECT p.id, p.slug, p.name, p.type, p.image_url, p.list_price_cents,
                    pl.slug AS platform_slug, pl.name AS platform_name, r.slug AS region_slug, r.name AS region_name,
                    MIN(o.price_cents) FILTER (WHERE o.stock > 0) AS min_price_cents,
                    COUNT(o.id) FILTER (WHERE o.stock > 0) AS offer_count,
                    ROUND(100 - 100.0 * MIN(o.price_cents) FILTER (WHERE o.stock > 0) / p.list_price_cents) AS discount_percent,
                    (ARRAY_AGG(o.id %4$s AS best_offer_id,
                    (ARRAY_AGG(o.stock %4$s AS best_offer_stock,
                    (ARRAY_AGG(s.name %4$s AS best_offer_seller,
                    %1$s AS relevance,
                    COUNT(*) OVER () AS total
             %2$s %3$s
             GROUP BY p.id, pl.id, r.id
             %5$s
             ORDER BY %6$s, p.id
             LIMIT %7$d OFFSET %8$d',
            $relevance, self::FROM, $where, $best, $having, $orderBy, $perPage, ($page - 1) * $perPage,
        );

        $rows = $this->conn->fetchAllAssociative($sql, $params, $types);

        return [
            'items' => array_map($this->mapSummary(...), $rows),
            'total' => (int) ($rows[0]['total'] ?? 0),
        ];
    }

    /**
     * Product cards for a list of IDs, returned in the order given (wishlist pages).
     *
     * @param list<int> $ids
     */
    public function summariesByIds(array $ids): array
    {
        if (!$ids) {
            return [];
        }
        $byId = array_column($this->search(['ids' => $ids], 'popular', 1, count($ids))['items'], null, 'id');

        return array_values(array_filter(array_map(static fn (int $id) => $byId[$id] ?? null, $ids)));
    }

    /**
     * Counts for the sidebar checkboxes. Standard faceting: each facet's counts apply all
     * OTHER active filters but not its own, so you can see what ticking another box adds.
     *
     * @return array<string, array<string, int>> e.g. ['platform' => ['steam' => 12, ...], ...]
     */
    public function facets(array $filters): array
    {
        $result = [];
        foreach (self::FACETS as $key => $column) {
            [$where, $having, $params, $types] = $this->conditions($filters, exclude: $key);
            $rows = $this->conn->fetchAllKeyValue(
                sprintf('SELECT k, COUNT(*) FROM (SELECT %1$s AS k %2$s %3$s GROUP BY p.id, %1$s %4$s) t GROUP BY k', $column, self::FROM, $where, $having),
                $params,
                $types,
            );
            $result[$key] = array_map('intval', $rows);
        }

        return $result;
    }

    /**
     * Shared WHERE/HAVING builder for listing and facets.
     *
     * @return array{0: string, 1: string, 2: array<string, mixed>, 3: array<string, mixed>}
     */
    private function conditions(array $filters, ?string $exclude = null): array
    {
        $where = [];
        $having = [];
        $params = [];
        $types = [];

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
        if (!empty($filters['ids'])) {
            $where[] = 'p.id IN (:ids)';
            $params['ids'] = $filters['ids'];
            $types['ids'] = ArrayParameterType::INTEGER;
        }
        foreach (self::FACETS as $key => $column) {
            if ($key !== $exclude && !empty($filters[$key])) {
                $where[] = "{$column} IN (:{$key})";
                $params[$key] = $filters[$key];
                $types[$key] = ArrayParameterType::STRING;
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

        return [
            $where ? 'WHERE '.implode(' AND ', $where) : '',
            $having ? 'HAVING '.implode(' AND ', $having) : '',
            $params,
            $types,
        ];
    }

    /** @return array<string, mixed>|null product with all seller offers, cheapest in-stock first */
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
             ORDER BY (o.stock > 0) DESC, o.price_cents ASC, o.id',
            [$row['id']],
        );

        $inStock = array_values(array_filter($offers, static fn (array $o) => $o['stock'] > 0));
        $row['min_price_cents'] = $inStock[0]['price_cents'] ?? null;
        $row['offer_count'] = count($inStock);
        $row['discount_percent'] = null !== $row['min_price_cents']
            ? (int) round(100 - 100 * $row['min_price_cents'] / $row['list_price_cents']) : null;
        $row['best_offer_id'] = $inStock[0]['id'] ?? null;
        $row['best_offer_stock'] = $inStock[0]['stock'] ?? null;
        $row['best_offer_seller'] = $inStock[0]['seller_name'] ?? null;

        return $this->mapSummary($row) + [
            'description' => $row['description'],
            'releasedAt' => (new \DateTimeImmutable($row['created_at']))->format('Y-m-d'),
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
        return array_map(fn (array $b) => [
            'id' => (int) $b['id'],
            'title' => $b['title'],
            'subtitle' => $b['subtitle'],
            'ctaLabel' => $b['cta_label'],
            'link' => $b['link'],
            'imageUrl' => $this->covers->url($b['image_url']),
        ], $this->conn->fetchAllAssociative('SELECT * FROM banner ORDER BY position'));
    }

    /** @return list<array<string, mixed>> */
    public function homeBlocks(): array
    {
        return $this->conn->fetchAllAssociative('SELECT type, source, title FROM home_block ORDER BY position');
    }

    /** @return array{name: string, platform: string, type: string, list_price_cents: int}|null */
    public function findImageInfo(string $slug): ?array
    {
        $row = $this->conn->fetchAssociative(
            'SELECT p.name, p.type, p.list_price_cents, pl.name AS platform FROM product p JOIN platform pl ON pl.id = p.platform_id WHERE p.slug = ?',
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
            'imageUrl' => $this->covers->url($r['image_url'], $r['slug']),
            'platform' => ['slug' => $r['platform_slug'], 'name' => $r['platform_name']],
            'region' => ['slug' => $r['region_slug'], 'name' => $r['region_name']],
            'currency' => 'EUR',
            'listPriceCents' => (int) $r['list_price_cents'],
            // "from €X": the cheapest in-stock offer; null = out of stock
            'minPriceCents' => null !== $r['min_price_cents'] ? (int) $r['min_price_cents'] : null,
            'offerCount' => (int) $r['offer_count'],
            'discountPercent' => null !== $r['discount_percent'] ? max(0, (int) $r['discount_percent']) : null,
            // Lets a product card add the cheapest offer to the cart without opening the product page
            'bestOffer' => null !== $r['best_offer_id'] ? [
                'id' => (int) $r['best_offer_id'],
                'stock' => (int) $r['best_offer_stock'],
                'sellerName' => $r['best_offer_seller'],
            ] : null,
        ];
    }
}
