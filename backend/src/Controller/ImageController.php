<?php

namespace App\Controller;

use App\Repository\CatalogRepository;
use App\Service\CoverVersion;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Generated SVG placeholder "box art": no copyrighted images, no external image host.
 * Colours and decoration are derived from a hash of the slug, so every product gets a
 * stable, distinct cover. SVGs loaded via <img> can't fetch web fonts, so a bold system
 * font stack is used (Arial Black on Windows/macOS).
 */
#[Route('/api/images')]
final class ImageController
{
    private const FONT = "'Montserrat','Arial Black','Helvetica Neue',Arial,sans-serif";

    /** Curated hues (purples, pinks, oranges, blues, teal) so covers sit well on the violet UI */
    private const HUES = [262, 285, 312, 335, 350, 12, 28, 205, 222, 190, 245, 170];

    public function __construct(private readonly CatalogRepository $catalog, private readonly CoverVersion $covers)
    {
    }

    #[Route('/products/{slug}.svg', methods: ['GET'])]
    public function product(string $slug): Response
    {
        $info = $this->catalog->findImageInfo($slug) ?? throw new NotFoundHttpException();
        $hash = (int) hexdec(substr(md5($slug), 0, 7)); // well-mixed, stable per slug

        return $this->svg(match ($info['type']) {
            'gift_card' => $this->giftCard($info['name'], $info['platform'], $hash),
            'software' => $this->software($info['name'], $hash),
            default => $this->photoGame($slug, $info['name'], $hash) ?? $this->game($info['name'], $hash),
        });
    }

    #[Route('/banners/{name}.svg', methods: ['GET'], requirements: ['name' => '[a-z0-9-]+'])]
    public function banner(string $name): Response
    {
        $hue = [312, 190, 335][crc32($name) % 3]; // on-brand pink / teal accents
        $cards = '';
        foreach ([[980, -14, 0.10], [1130, -4, 0.16], [1290, 8, 0.24]] as $i => [$x, $rot, $op]) {
            $h = ($hue + $i * 40) % 360;
            $cards .= "<g transform=\"rotate({$rot} ".($x + 90)." 250)\"><rect x=\"{$x}\" y=\"110\" width=\"180\" height=\"250\" rx=\"14\" fill=\"hsl({$h},80%,60%)\" opacity=\".9\"/><rect x=\"{$x}\" y=\"110\" width=\"180\" height=\"250\" rx=\"14\" fill=\"#fff\" opacity=\"{$op}\"/></g>";
        }

        return $this->svg(<<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 500" width="1600" height="500" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#2a0e7a"/><stop offset=".55" stop-color="#5420d6"/><stop offset="1" stop-color="hsl({$hue},80%,55%)"/>
  </linearGradient></defs>
  <rect width="1600" height="500" fill="url(#b)"/>
  <circle cx="1250" cy="250" r="330" fill="#fff" opacity=".06"/>
  <circle cx="1480" cy="70" r="150" fill="#fad10a" opacity=".25"/>
  {$cards}
</svg>
SVG);
    }

    /**
     * Game with a CC0 / public-domain background photo from assets/covers/{slug}.jpg
     * (sources and licenses: README, Credits). The photo is embedded as a data URI because
     * an SVG shown through <img> may not load external files. Null = no photo, use generated art.
     */
    private function photoGame(string $slug, string $name, int $hash): ?string
    {
        $file = $this->covers->photoPath($slug);
        if (null === $file) {
            return null;
        }
        $hue = self::HUES[$hash % 12];
        $photo = '<image href="data:image/jpeg;base64,'.base64_encode((string) file_get_contents($file)).'" width="600" height="800" preserveAspectRatio="xMidYMid slice"/>'
            ."<rect width=\"600\" height=\"800\" fill=\"hsl({$hue},70%,30%)\" opacity=\".18\"/>"; // light brand tint

        return $this->cover($hue, $hue, $photo, $this->titleText($name, 680, '#fff'));
    }

    /** Game: gradient sky, generated scenery, big title like a real box cover */
    private function game(string $name, int $hash): string
    {
        $hue = self::HUES[$hash % 12];
        $hue2 = self::HUES[($hash >> 4) % 12];
        $scene = match (($hash >> 9) % 3) {
            // Sun + mountain range
            0 => "<circle cx=\"300\" cy=\"300\" r=\"150\" fill=\"hsl({$hue2},90%,70%)\" opacity=\".85\"/>
                  <path d=\"M0 520 L130 360 L230 450 L360 290 L470 420 L600 330 L600 800 L0 800Z\" fill=\"hsl({$hue},60%,18%)\" opacity=\".9\"/>
                  <path d=\"M0 600 L160 470 L300 560 L450 460 L600 560 L600 800 L0 800Z\" fill=\"hsl({$hue},70%,10%)\"/>",
            // Planet + rings + stars
            1 => "<circle cx=\"420\" cy=\"250\" r=\"170\" fill=\"hsl({$hue2},80%,55%)\"/>
                  <ellipse cx=\"420\" cy=\"250\" rx=\"260\" ry=\"50\" fill=\"none\" stroke=\"#fff\" stroke-width=\"8\" opacity=\".5\" transform=\"rotate(-20 420 250)\"/>
                  <g fill=\"#fff\" opacity=\".7\"><circle cx=\"80\" cy=\"90\" r=\"3\"/><circle cx=\"160\" cy=\"210\" r=\"2\"/><circle cx=\"60\" cy=\"340\" r=\"3\"/><circle cx=\"230\" cy=\"60\" r=\"2\"/><circle cx=\"530\" cy=\"520\" r=\"3\"/></g>
                  <rect y=\"560\" width=\"600\" height=\"240\" fill=\"hsl({$hue},70%,10%)\" opacity=\".8\"/>",
            // Neon city / diagonal light beams
            default => "<g opacity=\".35\" fill=\"hsl({$hue2},100%,70%)\"><path d=\"M-50 0 L60 0 L650 800 L540 800Z\"/><path d=\"M200 0 L260 0 L650 520 L650 600Z\"/></g>
                  <g fill=\"hsl({$hue},70%,10%)\"><rect x=\"20\" y=\"420\" width=\"90\" height=\"380\"/><rect x=\"120\" y=\"350\" width=\"70\" height=\"450\"/><rect x=\"200\" y=\"470\" width=\"110\" height=\"330\"/><rect x=\"320\" y=\"300\" width=\"80\" height=\"500\"/><rect x=\"410\" y=\"440\" width=\"80\" height=\"360\"/><rect x=\"500\" y=\"380\" width=\"100\" height=\"420\"/></g>",
        };

        return $this->cover($hue, $hue2, $scene, $this->titleText($name, 580, '#fff'));
    }

    /** Gift card: a card graphic with the face value */
    private function giftCard(string $name, string $platform, int $hash): string
    {
        $hue = self::HUES[$hash % 12];
        preg_match('/(\d+)\s*(EUR|USD)/', $name, $m);
        $value = $m ? ('USD' === $m[2] ? '$' : '€').$m[1] : '';
        $platformEsc = htmlspecialchars(strtoupper($platform), ENT_XML1);
        $fontAttr = 'font-family="'.self::FONT.'" font-weight="900" text-anchor="middle"';
        $card = "<g transform=\"rotate(-8 300 300)\">
              <rect x=\"90\" y=\"170\" width=\"420\" height=\"270\" rx=\"24\" fill=\"hsl({$hue},75%,52%)\"/>
              <rect x=\"90\" y=\"170\" width=\"420\" height=\"270\" rx=\"24\" fill=\"url(#shine)\"/>
              <text x=\"300\" y=\"240\" {$fontAttr} font-size=\"26\" fill=\"#fff\" letter-spacing=\"4\" opacity=\".9\">{$platformEsc}</text>
              <text x=\"300\" y=\"360\" {$fontAttr} font-size=\"110\" fill=\"#fff\">{$value}</text>
              <text x=\"300\" y=\"410\" {$fontAttr} font-size=\"22\" fill=\"#fff\" letter-spacing=\"6\" opacity=\".9\">GIFT CARD</text></g>";

        return $this->cover(($hue + 200) % 360, $hue, $card, $this->titleText(preg_replace('/\s*\d+\s*(EUR|USD)$/', '', $name), 640, '#fff', 48));
    }

    /** Software: big circular emblem */
    private function software(string $name, int $hash): string
    {
        $hue = self::HUES[$hash % 12];
        $hue2 = self::HUES[($hash >> 4) % 12];
        $initial = htmlspecialchars(strtoupper($name[0]), ENT_XML1);
        $emblem = "<circle cx=\"300\" cy=\"290\" r=\"170\" fill=\"hsl({$hue2},80%,58%)\"/>
            <circle cx=\"300\" cy=\"290\" r=\"130\" fill=\"hsl({$hue},70%,20%)\"/>
            <text x=\"300\" y=\"345\" font-family=\"".self::FONT."\" font-weight=\"900\" font-size=\"160\" text-anchor=\"middle\" fill=\"hsl({$hue2},90%,75%)\">{$initial}</text>";

        return $this->cover($hue, $hue2, $emblem, $this->titleText($name, 610, '#fff', 62));
    }

    private function cover(int $hue, int $hue2, string $art, string $title): string
    {
        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2=".4" y2="1">
      <stop offset="0" stop-color="hsl({$hue2},75%,45%)"/><stop offset="1" stop-color="hsl({$hue},70%,14%)"/>
    </linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/>
    </linearGradient>
  </defs>
  <rect width="600" height="800" fill="url(#bg)"/>
  {$art}
  <rect width="600" height="800" fill="url(#fade)"/>
  {$title}
</svg>
SVG;
    }

    /** Big bold uppercase title, wrapped and auto-sized to fit the 600px width, bottom-anchored at $bottomY */
    private function titleText(string $name, int $bottomY, string $fill, int $maxSize = 96): string
    {
        $lines = explode("\n", wordwrap(strtoupper($name), 11, "\n", false)); // never split a word
        $longest = max(array_map('strlen', $lines));
        $size = (int) min($maxSize, floor(540 / ($longest * 0.74))); // ~0.74em per heavy uppercase glyph
        $lineHeight = (int) ($size * 1.02);
        $y = $bottomY - (count($lines) - 1) * $lineHeight;

        $tspans = '';
        foreach ($lines as $i => $line) {
            $tspans .= sprintf('<tspan x="300" y="%d">%s</tspan>', $y + $i * $lineHeight, htmlspecialchars($line, ENT_XML1));
        }
        $attrs = sprintf('font-family="%s" font-weight="900" font-size="%d" text-anchor="middle" letter-spacing="-1"', self::FONT, $size);

        // Dark offset copy underneath works as a cheap drop shadow
        return "<text {$attrs} fill=\"#000\" opacity=\".45\" transform=\"translate(4 5)\">{$tspans}</text><text {$attrs} fill=\"{$fill}\">{$tspans}</text>";
    }

    private function svg(string $svg): Response
    {
        return new Response($svg, 200, [
            'Content-Type' => 'image/svg+xml',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
