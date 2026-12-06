<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api')]
final class CatalogController
{
    private const PER_PAGE = 24;

    public function __construct(private readonly CatalogRepository $catalog)
    {
    }

    /** GET /api/products?q=&platform=&region=&type=&minPrice=&maxPrice=&sort=&page= (prices in cents) */
    #[Route('/products', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $query = $request->query;
        $sort = $query->getString('sort', 'relevance');
        if (!in_array($sort, CatalogRepository::SORTS, true)) {
            $sort = 'relevance';
        }
        $page = max(1, $query->getInt('page', 1));

        $filters = array_filter([
            'q' => mb_substr($query->getString('q'), 0, 100),
            'platform' => $query->getString('platform'),
            'region' => $query->getString('region'),
            'type' => $query->getString('type'),
        ]);
        foreach (['minPrice', 'maxPrice'] as $key) {
            if ($query->has($key) && '' !== $query->getString($key)) {
                $filters[$key] = max(0, $query->getInt($key));
            }
        }

        $result = $this->catalog->search($filters, $sort, $page, self::PER_PAGE);

        return new JsonResponse([
            'items' => $result['items'],
            'total' => $result['total'],
            'page' => $page,
            'perPage' => self::PER_PAGE,
            'pages' => (int) ceil($result['total'] / self::PER_PAGE),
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
}
