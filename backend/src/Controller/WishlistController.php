<?php

namespace App\Controller;

use App\Entity\User;
use App\Repository\CatalogRepository;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

/**
 * Signed-in user's wishlist (access_control ^/api/me requires a valid JWT).
 * Every query is scoped to the current user and routes take a product ID, never a wishlist ID,
 * so there is no way to address another user's list: removing a product that isn't on YOUR
 * list is a 404, even if someone else saved it.
 */
#[Route('/api/me/wishlist')]
final class WishlistController
{
    /** Keeps the list in one catalog page and stops unbounded growth */
    public const MAX_ITEMS = 48;

    public function __construct(private readonly Connection $conn, private readonly CatalogRepository $catalog)
    {
    }

    /** GET -> {items: ProductSummary[]} newest first */
    #[Route('', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(['items' => $this->items($user)]);
    }

    /** PUT /{productId} -> 204. Idempotent; 404 for unknown products, 409 when the list is full. */
    #[Route('/{productId<\d+>}', methods: ['PUT'])]
    public function add(#[CurrentUser] User $user, int $productId): Response
    {
        if (!$this->conn->fetchOne('SELECT 1 FROM product WHERE id = ?', [$productId])) {
            return new JsonResponse(['error' => 'product_not_found', 'message' => 'Product not found.'], 404);
        }
        if (!$this->contains($user, $productId) && $this->count($user) >= self::MAX_ITEMS) {
            return new JsonResponse(['error' => 'wishlist_full', 'message' => sprintf('Your wishlist can hold up to %d products.', self::MAX_ITEMS)], 409);
        }
        $this->insert($user, [$productId]);

        return new Response(null, 204);
    }

    /** DELETE /{productId} -> 204, or 404 if the product isn't on the current user's list */
    #[Route('/{productId<\d+>}', methods: ['DELETE'])]
    public function remove(#[CurrentUser] User $user, int $productId): Response
    {
        $deleted = $this->conn->executeStatement('DELETE FROM wishlist_item WHERE user_id = ? AND product_id = ?', [$user->getId(), $productId]);

        return $deleted
            ? new Response(null, 204)
            : new JsonResponse(['error' => 'not_in_wishlist', 'message' => 'This product is not on your wishlist.'], 404);
    }

    /**
     * POST /merge {productIds: int[]} -> {items}. Called after sign-in with the guest list from
     * localStorage. Unknown IDs are ignored, duplicates are no-ops, and the total stays capped.
     */
    #[Route('/merge', methods: ['POST'])]
    public function merge(#[CurrentUser] User $user, Request $request): JsonResponse
    {
        $raw = (json_decode($request->getContent(), true) ?? [])['productIds'] ?? null;
        if (!is_array($raw)) {
            return new JsonResponse(['error' => 'validation', 'message' => 'productIds must be an array.'], 422);
        }
        $ids = array_values(array_unique(array_filter($raw, static fn ($id) => is_int($id) && $id > 0)));
        $ids = array_slice($ids, 0, self::MAX_ITEMS);
        if ($ids) {
            // Only real products, minus what's already saved, within the remaining room
            $existing = $this->conn->fetchFirstColumn('SELECT id FROM product WHERE id IN (?)', [$ids], [ArrayParameterType::INTEGER]);
            $new = array_values(array_diff(array_intersect($ids, $existing), $this->productIds($user)));
            $new = array_slice($new, 0, max(0, self::MAX_ITEMS - $this->count($user)));
            // Guest IDs are newest first; insert oldest first so the list order is preserved
            $this->insert($user, array_reverse($new));
        }

        return new JsonResponse(['items' => $this->items($user)]);
    }

    /** @param list<int> $productIds */
    private function insert(User $user, array $productIds): void
    {
        foreach ($productIds as $productId) {
            // ON CONFLICT: a double click or two tabs can't create duplicates or a 500
            $this->conn->executeStatement(
                'INSERT INTO wishlist_item (user_id, product_id, created_at) VALUES (?, ?, NOW()) ON CONFLICT (user_id, product_id) DO NOTHING',
                [$user->getId(), $productId],
            );
        }
    }

    /** @return list<int> newest first */
    private function productIds(User $user): array
    {
        return array_map('intval', $this->conn->fetchFirstColumn(
            'SELECT product_id FROM wishlist_item WHERE user_id = ? ORDER BY created_at DESC, id DESC',
            [$user->getId()],
        ));
    }

    private function contains(User $user, int $productId): bool
    {
        return (bool) $this->conn->fetchOne('SELECT 1 FROM wishlist_item WHERE user_id = ? AND product_id = ?', [$user->getId(), $productId]);
    }

    private function count(User $user): int
    {
        return (int) $this->conn->fetchOne('SELECT COUNT(*) FROM wishlist_item WHERE user_id = ?', [$user->getId()]);
    }

    /** Same card data as the catalog (live lowest price), in wishlist order */
    private function items(User $user): array
    {
        return $this->catalog->summariesByIds($this->productIds($user));
    }
}
