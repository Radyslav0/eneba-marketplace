<?php

namespace App\Service;

use Doctrine\DBAL\Connection;
use Psr\Log\LoggerInterface;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Display-only exchange rates: the ECB's daily euro reference rates (free, no API key).
 * Prices are stored and charged in EUR cents; these rates only convert what is shown.
 *
 * Rates are integers: 1 EUR = micros / 1,000,000 units, parsed digit by digit from the ECB's decimal
 * strings, so no float ever touches a rate.
 *
 * Order of sources: cache (24h) -> ECB feed (saved to the exchange_rate table on success)
 * -> last stored rates (cached for 1h, so a down feed isn't retried on every request) -> EUR only.
 */
final class ExchangeRates
{
    public const FEED_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
    public const SUPPORTED = ['USD', 'GBP', 'PLN'];
    public const SCALE = 1_000_000;
    private const CACHE_KEY = 'ecb_rates_v1';

    public function __construct(
        private readonly HttpClientInterface $http,
        private readonly CacheInterface $cache,
        private readonly Connection $conn,
        private readonly LoggerInterface $logger,
    ) {
    }

    /**
     * @return array{base: 'EUR', scale: int, date: ?string, source: 'ecb'|'stored'|'none', rates: array<string, int>}
     */
    public function current(): array
    {
        return $this->cache->get(self::CACHE_KEY, function (ItemInterface $item): array {
            try {
                $fresh = $this->fetch();
                $this->store($fresh['date'], $fresh['rates']);
                $item->expiresAfter(24 * 3600);

                return $this->result($fresh['date'], $fresh['rates'], 'ecb');
            } catch (\Throwable $e) {
                $this->logger->warning('ECB rates unavailable, using stored rates: {error}', ['error' => $e->getMessage()]);
                $item->expiresAfter(3600);
                $stored = $this->stored();

                return $stored
                    ? $this->result($stored['date'], $stored['rates'], 'stored')
                    : $this->result(null, [], 'none');
            }
        });
    }

    /**
     * "4.2675" -> 4267500. Exact: whole and fractional digits are combined as integers.
     */
    public static function toMicros(string $rate): int
    {
        if (1 !== preg_match('/^(\d{1,6})(?:\.(\d{1,12}))?$/', $rate, $m)) {
            throw new \UnexpectedValueException(sprintf('Invalid rate "%s".', $rate));
        }
        $fraction = substr(str_pad($m[2] ?? '', 6, '0'), 0, 6);
        $micros = (int) $m[1] * self::SCALE + (int) $fraction;
        if ($micros <= 0) {
            throw new \UnexpectedValueException('Rate must be positive.');
        }

        return $micros;
    }

    /** @return array{date: string, rates: array<string, int>} */
    private function fetch(): array
    {
        $xml = $this->http->request('GET', self::FEED_URL, ['timeout' => 4, 'max_duration' => 6])->getContent();

        // The feed is a tiny fixed format: <Cube time='YYYY-MM-DD'> with <Cube currency='USD' rate='1.0823'/> children.
        // A pattern match is enough and doesn't parse untrusted XML (no entity expansion).
        if (1 !== preg_match("/time=['\"](\\d{4}-\\d{2}-\\d{2})['\"]/", $xml, $date)) {
            throw new \UnexpectedValueException('ECB feed: no reference date.');
        }
        preg_match_all("/currency=['\"]([A-Z]{3})['\"]\\s+rate=['\"]([0-9.]+)['\"]/", $xml, $pairs, PREG_SET_ORDER);
        $rates = [];
        foreach ($pairs as [, $currency, $rate]) {
            if (in_array($currency, self::SUPPORTED, true)) {
                $rates[$currency] = self::toMicros($rate);
            }
        }
        if ($missing = array_diff(self::SUPPORTED, array_keys($rates))) {
            throw new \UnexpectedValueException('ECB feed: missing '.implode(', ', $missing).'.');
        }

        return ['date' => $date[1], 'rates' => $rates];
    }

    /** @param array<string, int> $rates */
    private function store(string $date, array $rates): void
    {
        foreach ($rates as $currency => $micros) {
            $this->conn->executeStatement(
                'INSERT INTO exchange_rate (currency, rate_micros, rate_date, fetched_at) VALUES (?, ?, ?, NOW())
                 ON CONFLICT (currency) DO UPDATE SET rate_micros = EXCLUDED.rate_micros, rate_date = EXCLUDED.rate_date, fetched_at = EXCLUDED.fetched_at',
                [$currency, $micros, $date],
            );
        }
    }

    /** @return array{date: string, rates: array<string, int>}|null */
    private function stored(): ?array
    {
        $rows = $this->conn->fetchAllAssociative('SELECT currency, rate_micros, rate_date FROM exchange_rate WHERE currency IN (?)', [self::SUPPORTED], [\Doctrine\DBAL\ArrayParameterType::STRING]);
        if (!$rows) {
            return null;
        }

        return [
            'date' => min(array_column($rows, 'rate_date')),
            'rates' => array_map('intval', array_column($rows, 'rate_micros', 'currency')),
        ];
    }

    private function result(?string $date, array $rates, string $source): array
    {
        return ['base' => 'EUR', 'scale' => self::SCALE, 'date' => $date, 'source' => $source, 'rates' => ['EUR' => self::SCALE] + $rates];
    }
}
