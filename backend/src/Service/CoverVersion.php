<?php

declare(strict_types=1);

namespace App\Service;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Cache-busting for generated cover images. Covers are served with a long Cache-Control,
 * so their URLs carry ?v=<hash of what the cover is made from>: the renderer version plus the
 * background photo's bytes. A changed cover gets a new URL; an unchanged one stays cached.
 */
final class CoverVersion
{
    /** Bump when the SVG drawing code in ImageController changes. */
    public const RENDERER = '2';

    /** @var array<string, string> per-request memo: slug => version */
    private array $memo = [];

    public function __construct(
        #[Autowire('%kernel.project_dir%')] private readonly string $projectDir,
    ) {
    }

    /** Absolute path of a product's background photo, or null if it has none. */
    public function photoPath(string $slug): ?string
    {
        $file = $this->projectDir.'/assets/covers/'.$slug.'.jpg';

        return preg_match('/^[a-z0-9-]+$/', $slug) && is_file($file) ? $file : null;
    }

    /** Appends ?v=<hash> to an image URL; $slug identifies the photo source (null for banners). */
    public function url(string $url, ?string $slug = null): string
    {
        $key = $slug ?? '';
        $this->memo[$key] ??= substr(md5(self::RENDERER.'|'.(null !== $slug && ($p = $this->photoPath($slug)) ? md5_file($p) : '')), 0, 10);

        return $url.(str_contains($url, '?') ? '&' : '?').'v='.$this->memo[$key];
    }
}
