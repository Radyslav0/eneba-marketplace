<?php

namespace App\Controller;

use Doctrine\DBAL\Connection;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Liveness + DB check. Used by Render's health check and by the frontend
 * to prove the full chain (Vercel -> Render -> Neon) works.
 */
final class HealthController
{
    #[Route('/api/health', name: 'api_health', methods: ['GET'])]
    public function __invoke(Connection $db): JsonResponse
    {
        try {
            $db->fetchOne('SELECT 1');
            $trgm = (bool) $db->fetchOne("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'");

            return new JsonResponse(['status' => 'ok', 'database' => 'up', 'pg_trgm' => $trgm]);
        } catch (\Throwable) {
            // Don't leak connection details; the app itself is alive, the DB isn't.
            return new JsonResponse(['status' => 'degraded', 'database' => 'down'], 503);
        }
    }
}
