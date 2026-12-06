<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Homepage is data-driven: /layout says which blocks to show and in what order,
 * and each block loads from its own endpoint. Nothing is hardcoded in the frontend.
 */
#[Route('/api/home')]
final class HomeController
{
    /** home_block.source -> endpoint (whitelist, so the DB can't point the frontend anywhere) */
    private const SOURCES = [
        'banner' => '/api/home/banner',
        'bestsellers' => '/api/home/bestsellers',
        'deals' => '/api/home/deals',
        'categories' => '/api/home/categories',
    ];

    public function __construct(private readonly CatalogRepository $catalog)
    {
    }

    /** Category shortcuts (product types, then platforms), built from catalog data */
    #[Route('/categories', methods: ['GET'])]
    public function categories(): JsonResponse
    {
        $options = $this->catalog->filterOptions();
        $items = [];
        foreach ($options['types'] as $t) {
            $items[] = ['slug' => $t['slug'], 'label' => $t['name'], 'kind' => 'type', 'link' => '/store?type='.$t['slug']];
        }
        foreach ($options['platforms'] as $p) {
            $items[] = ['slug' => $p['slug'], 'label' => $p['name'], 'kind' => 'platform', 'link' => '/store?platform='.$p['slug']];
        }

        return $this->cached(['items' => $items]);
    }

    #[Route('/layout', methods: ['GET'])]
    public function layout(): JsonResponse
    {
        $blocks = [];
        foreach ($this->catalog->homeBlocks() as $i => $block) {
            if (isset(self::SOURCES[$block['source']])) {
                $blocks[] = [
                    'id' => "{$block['source']}-{$i}",
                    'type' => $block['type'],
                    'title' => $block['title'],
                    'endpoint' => self::SOURCES[$block['source']],
                ];
            }
        }

        return $this->cached(['blocks' => $blocks]);
    }

    #[Route('/banner', methods: ['GET'])]
    public function banner(): JsonResponse
    {
        return $this->cached(['items' => $this->catalog->banners()]);
    }

    #[Route('/bestsellers', methods: ['GET'])]
    public function bestsellers(): JsonResponse
    {
        return $this->cached(['items' => $this->catalog->search([], 'popular', 1, 10)['items'], 'link' => '/store?sort=popular']);
    }

    #[Route('/deals', methods: ['GET'])]
    public function deals(): JsonResponse
    {
        $items = array_values(array_filter(
            $this->catalog->search([], 'discount', 1, 10)['items'],
            static fn (array $p) => ($p['discountPercent'] ?? 0) > 0,
        ));

        return $this->cached(['items' => $items, 'link' => '/store?sort=discount']);
    }

    /** Short public cache: homepage data changes rarely, and it softens cold starts */
    private function cached(array $data): JsonResponse
    {
        return (new JsonResponse($data))->setPublic()->setMaxAge(60);
    }
}
