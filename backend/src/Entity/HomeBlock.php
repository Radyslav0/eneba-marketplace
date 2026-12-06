<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * Ordered homepage layout. The frontend renders the homepage only from
 * GET /api/home/layout, so blocks can be reordered/added via data, not deploys.
 */
#[ORM\Entity]
class HomeBlock
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    public function __construct(
        /** UI component to render: banner | product_carousel */
        #[ORM\Column(length: 30)] private string $type,
        /** Which data endpoint feeds it: banner | bestsellers | deals */
        #[ORM\Column(length: 30)] private string $source,
        #[ORM\Column(length: 80, nullable: true)] private ?string $title,
        #[ORM\Column] private int $position,
    ) {
    }
}
