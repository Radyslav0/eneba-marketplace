<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Header autocomplete. Reuses the catalog search (same typo tolerance and
 * ranking), so suggestions and the full results page always agree.
 */
final class SearchController
{
    private const LIMIT = 6;

    public function __construct(private readonly CatalogRepository $catalog)
    {
    }

    #[Route('/api/search/suggest', methods: ['GET'])]
    public function suggest(Request $request): JsonResponse
    {
        $q = trim(mb_substr($request->query->getString('q'), 0, 100));
        if (mb_strlen($q) < 2) {
            return new JsonResponse(['query' => $q, 'items' => []]);
        }

        $result = $this->catalog->search(['q' => $q], 'relevance', 1, self::LIMIT);

        return new JsonResponse(['query' => $q, 'items' => $result['items'], 'total' => $result['total']]);
    }
}
