<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Generated SVG placeholder art: no copyrighted images, no external image host.
 * The colour is derived from the slug, so every product gets a stable, distinct cover.
 */
#[Route('/api/images')]
final class ImageController
{
    public function __construct(private readonly CatalogRepository $catalog)
    {
    }

    #[Route('/products/{slug}.svg', methods: ['GET'])]
    public function product(string $slug): Response
    {
        $info = $this->catalog->findImageInfo($slug) ?? throw new NotFoundHttpException();
        $hue = crc32($slug) % 360;
        $hue2 = ($hue + 50) % 360;

        // Wrap the title into lines of ~14 chars
        $lines = explode("\n", wordwrap($info['name'], 14, "\n", true));
        $text = '';
        $y = 330 - (count($lines) - 1) * 32;
        foreach ($lines as $i => $line) {
            $text .= sprintf('<tspan x="300" y="%d">%s</tspan>', $y + $i * 64, htmlspecialchars($line, ENT_XML1));
        }
        $label = htmlspecialchars(strtoupper($info['platform']), ENT_XML1);
        $icon = match ($info['type']) { 'gift_card' => '🎁', 'software' => '💿', default => '🎮' };

        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl({$hue},70%,45%)"/><stop offset="1" stop-color="hsl({$hue2},75%,22%)"/>
  </linearGradient></defs>
  <rect width="600" height="800" fill="url(#g)"/>
  <circle cx="520" cy="110" r="190" fill="#fff" opacity=".08"/>
  <circle cx="60" cy="720" r="240" fill="#000" opacity=".15"/>
  <text x="300" y="190" font-size="90" text-anchor="middle">{$icon}</text>
  <text font-family="Arial, Helvetica, sans-serif" font-size="54" font-weight="700" fill="#fff" text-anchor="middle">{$text}</text>
  <rect x="190" y="660" width="220" height="56" rx="28" fill="#000" opacity=".35"/>
  <text x="300" y="697" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="2">{$label}</text>
</svg>
SVG;

        return $this->svg($svg);
    }

    #[Route('/banners/{name}.svg', methods: ['GET'], requirements: ['name' => '[a-z0-9-]+'])]
    public function banner(string $name): Response
    {
        $hue = crc32($name) % 360;
        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 500" width="1600" height="500" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#2b1360"/><stop offset="1" stop-color="hsl({$hue},70%,40%)"/>
  </linearGradient></defs>
  <rect width="1600" height="500" fill="url(#b)"/>
  <circle cx="1300" cy="250" r="320" fill="#fff" opacity=".06"/>
  <circle cx="1450" cy="80" r="160" fill="#fad10a" opacity=".18"/>
  <rect x="1050" y="120" width="180" height="240" rx="18" fill="#fff" opacity=".12" transform="rotate(-12 1140 240)"/>
  <rect x="1220" y="140" width="180" height="240" rx="18" fill="#fff" opacity=".18" transform="rotate(8 1310 260)"/>
</svg>
SVG;

        return $this->svg($svg);
    }

    private function svg(string $svg): Response
    {
        return new Response($svg, 200, [
            'Content-Type' => 'image/svg+xml',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
