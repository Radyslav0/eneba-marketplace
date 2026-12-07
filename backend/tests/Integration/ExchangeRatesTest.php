<?php

declare(strict_types=1);

namespace App\Tests\Integration;

use App\Service\ExchangeRates;
use Doctrine\DBAL\Connection;
use Psr\Log\NullLogger;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

/** ECB rates: parsing, integer conversion, caching, and the fallback to stored rates (real Postgres). */
final class ExchangeRatesTest extends KernelTestCase
{
    private const FEED = <<<'XML'
        <?xml version="1.0" encoding="UTF-8"?>
        <gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
          <Cube><Cube time='2026-12-04'>
            <Cube currency='USD' rate='1.0823'/><Cube currency='JPY' rate='162.41'/>
            <Cube currency='GBP' rate='0.84563'/><Cube currency='PLN' rate='4.2675'/>
          </Cube></Cube>
        </gesmes:Envelope>
        XML;

    private static bool $schemaReady = false;
    private Connection $conn;

    protected function setUp(): void
    {
        self::bootKernel();
        if (!self::$schemaReady) {
            $app = new Application(self::$kernel);
            $app->setAutoExit(false);
            $app->run(new ArrayInput(['command' => 'doctrine:database:create', '--if-not-exists' => true]), new NullOutput());
            $app->run(new ArrayInput(['command' => 'doctrine:migrations:migrate', '--no-interaction' => true]), new NullOutput());
            self::$schemaReady = true;
        }
        $this->conn = self::getContainer()->get(Connection::class);
        $this->conn->executeStatement('TRUNCATE exchange_rate');
    }

    public function testParsesFeedIntoExactIntegerRatesAndStoresThem(): void
    {
        $result = $this->service(new MockResponse(self::FEED))->current();

        self::assertSame('ecb', $result['source']);
        self::assertSame('2026-12-04', $result['date']);
        self::assertSame(['EUR' => 1_000_000, 'USD' => 1_082_300, 'GBP' => 845_630, 'PLN' => 4_267_500], $result['rates']);
        self::assertSame(1_082_300, (int) $this->conn->fetchOne("SELECT rate_micros FROM exchange_rate WHERE currency = 'USD'"));
    }

    public function testServesFromCacheWithoutCallingTheFeedAgain(): void
    {
        $calls = 0;
        $http = new MockHttpClient(function () use (&$calls) {
            ++$calls;

            return new MockResponse(self::FEED);
        });
        $rates = new ExchangeRates($http, new ArrayAdapter(), $this->conn, new NullLogger());
        $rates->current();
        $rates->current();

        self::assertSame(1, $calls);
    }

    public function testFallsBackToStoredRatesWhenTheFeedIsDown(): void
    {
        $this->service(new MockResponse(self::FEED))->current(); // a successful day stores the rates

        $result = $this->service(new MockResponse('Service Unavailable', ['http_code' => 503]))->current();

        self::assertSame('stored', $result['source']);
        self::assertSame('2026-12-04', $result['date']);
        self::assertSame(1_082_300, $result['rates']['USD']);
    }

    public function testMalformedFeedCountsAsDown(): void
    {
        $this->service(new MockResponse(self::FEED))->current();

        $result = $this->service(new MockResponse("<Cube time='2026-12-05'><Cube currency='USD' rate='1.09'/></Cube>"))->current();

        self::assertSame('stored', $result['source'], 'GBP and PLN missing: the partial feed is rejected');
        self::assertSame(1_082_300, $result['rates']['USD']);
    }

    public function testEurOnlyWhenFeedIsDownAndNothingIsStored(): void
    {
        $result = $this->service(new MockResponse('', ['error' => 'Could not resolve host']))->current();

        self::assertSame('none', $result['source']);
        self::assertSame(['EUR' => 1_000_000], $result['rates']);
    }

    /** @return iterable<array{string, int}> */
    public static function rates(): iterable
    {
        yield ['1.0823', 1_082_300];
        yield ['0.84563', 845_630];
        yield ['162.41', 162_410_000];
        yield ['4.2675', 4_267_500];
        yield ['1', 1_000_000];
        yield ['1.12345678', 1_123_456]; // beyond 6 decimals is truncated, never float-rounded
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('rates')]
    public function testToMicrosIsExact(string $rate, int $micros): void
    {
        self::assertSame($micros, ExchangeRates::toMicros($rate));
    }

    public function testToMicrosRejectsGarbage(): void
    {
        $this->expectException(\UnexpectedValueException::class);
        ExchangeRates::toMicros('1,08');
    }

    private function service(MockResponse $response): ExchangeRates
    {
        return new ExchangeRates(new MockHttpClient($response), new ArrayAdapter(), $this->conn, new NullLogger());
    }
}
