<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\ResponseEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Security headers on every API response. The API only serves JSON and SVG images, so its CSP
 * can deny everything: a browser should never run scripts or load anything from this origin.
 * SVG covers get a slightly wider policy (inline styles + embedded data: photos) but still no scripts,
 * so even if an SVG is opened directly it can't execute code.
 */
#[AsEventListener(event: KernelEvents::RESPONSE, priority: -10)]
final class SecurityHeadersListener
{
    private const CSP_DEFAULT = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    private const CSP_SVG = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

    public function __invoke(ResponseEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }
        $response = $event->getResponse();
        $headers = $response->headers;
        $isSvg = str_starts_with((string) $headers->get('Content-Type'), 'image/svg+xml');

        $headers->set('Content-Security-Policy', $isSvg ? self::CSP_SVG : self::CSP_DEFAULT);
        $headers->set('X-Content-Type-Options', 'nosniff'); // never guess a different content type
        $headers->set('X-Frame-Options', 'DENY'); // legacy twin of frame-ancestors 'none'
        $headers->set('Referrer-Policy', 'no-referrer');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
        if ($event->getRequest()->isSecure()) { // https behind Render's proxy (X-Forwarded-Proto is trusted)
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }
        // Images are loaded by the frontend on another origin; JSON is for CORS-checked fetches only
        $headers->set('Cross-Origin-Resource-Policy', $isSvg ? 'cross-origin' : 'same-site');
    }
}
