<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\RateLimiter\LimiterInterface;

final class RateLimit
{
    /** Consumes one token; returns a 429 response (with Retry-After) when the limit is exceeded, otherwise null. */
    public static function exceeded(LimiterInterface $limiter): ?JsonResponse
    {
        $limit = $limiter->consume();
        if ($limit->isAccepted()) {
            return null;
        }
        $seconds = max(1, $limit->getRetryAfter()->getTimestamp() - time());

        return new JsonResponse(
            ['error' => sprintf('Too many attempts. Please try again in %d minute(s).', (int) ceil($seconds / 60))],
            429,
            ['Retry-After' => (string) $seconds],
        );
    }
}
