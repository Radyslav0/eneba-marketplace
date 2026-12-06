<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
class Banner
{
    #[ORM\Id, ORM\GeneratedValue, ORM\Column]
    private ?int $id = null;

    public function __construct(
        #[ORM\Column(length: 120)] private string $title,
        #[ORM\Column(length: 255)] private string $subtitle,
        #[ORM\Column(length: 40)] private string $ctaLabel,
        /** Frontend route, e.g. /store?type=gift_card */
        #[ORM\Column(length: 255)] private string $link,
        #[ORM\Column(length: 255)] private string $imageUrl,
        #[ORM\Column] private int $position,
    ) {
    }
}
