<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use Symfony\Component\HttpFoundation\InputBag;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api')]
final class CatalogController
{
    private const MAX_PAGE = 500;
    private const PER_PAGE = 24;

    public function __construct(private readonly CatalogRepository $catalog)
    {
    }

    /**
     * GET /api/products?q=&ids=&platform=steam,xbox&region=&type=&minPrice=&maxPrice=&sort=&page=&perPage=
     * platform/region/type accept comma-separated lists (checkbox filters). Prices in cents.
     */
    #[Route('/products', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $query = $request->query;
        $sort = $query->getString('sort', 'relevance');
        if (!in_array($sort, CatalogRepository::SORTS, true)) {
            $sort = 'relevance';
        }
        $page = min(self::MAX_PAGE, max(1, $query->getInt('page', 1))); // bounded OFFSET
        $perPage = min(48, max(1, $query->getInt('perPage', self::PER_PAGE)));

        $filters = array_filter(['q' => mb_substr($query->getString('q'), 0, 100)]);
        foreach (array_keys(CatalogRepository::FACETS) as $key) {
            if ($values = $this->slugList($query, $key)) {
                $filters[$key] = $values;
            }
        }
        // ?ids=3,7,12: a guest's wishlist (IDs from localStorage), digits only, max one page
        if ($ids = array_filter(explode(',', $query->getString('ids')), static fn (string $v) => 1 === preg_match('/^\d{1,9}$/', $v))) {
            $filters['ids'] = array_slice(array_values(array_unique(array_map('intval', $ids))), 0, 48);
        }
        foreach (['minPrice', 'maxPrice'] as $key) {
            if ('' !== $query->getString($key)) {
                $filters[$key] = max(0, $query->getInt($key));
            }
        }

        $result = $this->catalog->search($filters, $sort, $page, $perPage);

        return new JsonResponse([
            'items' => $result['items'],
            'total' => $result['total'],
            'page' => $page,
            'perPage' => $perPage,
            'pages' => (int) ceil($result['total'] / $perPage),
            'facets' => $this->catalog->facets($filters),
        ]);
    }

    #[Route('/products/{slug}', methods: ['GET'])]
    public function show(string $slug): JsonResponse
    {
        return new JsonResponse($this->catalog->findBySlug($slug) ?? throw new NotFoundHttpException('Product not found'));
    }

    #[Route('/filters', methods: ['GET'])]
    public function filters(): JsonResponse
    {
        return new JsonResponse($this->catalog->filterOptions());
    }

    /** "steam,xbox" -> ['steam', 'xbox']; drops anything that isn't a slug, max 10 values */
    private function slugList(InputBag $query, string $key): array
    {
        $values = array_filter(explode(',', $query->getString($key)), static fn (string $v) => 1 === preg_match('/^[a-z0-9_-]{1,50}$/', $v));

        return array_slice(array_values(array_unique($values)), 0, 10);
    }
}
