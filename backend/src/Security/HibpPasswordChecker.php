<?php

declare(strict_types=1);

namespace App\Security;

use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Have I Been Pwned "range" API with k-anonymity: only the first 5 hex chars of the password's
 * SHA-1 leave the server; the match against the returned suffixes happens locally. Responses are
 * padded (Add-Padding) so their size doesn't leak anything either.
 * Fails OPEN: if the API is slow or down, sign-up still works (the local common-password list still applies).
 */
final class HibpPasswordChecker implements BreachedPasswordChecker
{
    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly LoggerInterface $logger,
        #[Autowire('%env(bool:HIBP_ENABLED)%')] private readonly bool $enabled,
    ) {
    }

    public function isBreached(string $password): bool
    {
        if (!$this->enabled) {
            return false;
        }
        $sha1 = strtoupper(sha1($password));
        [$prefix, $suffix] = [substr($sha1, 0, 5), substr($sha1, 5)];

        try {
            $body = $this->http->request('GET', 'https://api.pwnedpasswords.com/range/'.$prefix, [
                'headers' => ['Add-Padding' => 'true', 'User-Agent' => 'demo-marketplace-signup'],
                'timeout' => 2,
                'max_duration' => 3,
            ])->getContent();
        } catch (\Throwable $e) {
            // Never log the password or its hash, only that the check was skipped
            $this->logger->warning('HIBP check skipped: {reason}', ['reason' => $e->getMessage()]);

            return false;
        }

        foreach (explode("\n", $body) as $line) {
            [$candidate, $count] = array_pad(explode(':', trim($line)), 2, '0');
            if (hash_equals($suffix, $candidate) && (int) $count > 0) { // padding rows have count 0
                return true;
            }
        }

        return false;
    }
}
