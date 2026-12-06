<?php

declare(strict_types=1);

namespace App\Tests\Unit;

use App\Service\OrderException;
use App\Service\PaymentSimulator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Clock\MockClock;

final class PaymentSimulatorTest extends TestCase
{
    private PaymentSimulator $payments;

    protected function setUp(): void
    {
        $this->payments = new PaymentSimulator(new MockClock('2026-12-15 12:00:00'));
    }

    private function card(string $expiry, string $number = '4242 4242 4242 4242', string $cvc = '123'): array
    {
        return ['cardNumber' => $number, 'expiry' => $expiry, 'cvc' => $cvc];
    }

    #[DataProvider('validExpiry')]
    public function testAcceptsExpiryFromCurrentMonthTo20YearsAhead(string $expiry): void
    {
        self::assertSame('4242424242424242', $this->payments->validate($this->card($expiry)));
    }

    public static function validExpiry(): iterable
    {
        yield 'current month' => ['12/26'];
        yield 'next month' => ['01/27'];
        yield 'with spaces' => ['03 / 30'];
        yield 'four-digit year' => ['06/2031'];
        yield 'exactly 20 years ahead' => ['12/46'];
    }

    #[DataProvider('invalidExpiry')]
    public function testRejectsInvalidExpiry(string $expiry, string $fragment): void
    {
        $errors = $this->errorsFor($this->card($expiry));

        self::assertArrayHasKey('expiry', $errors);
        self::assertStringContainsString($fragment, $errors['expiry']);
    }

    public static function invalidExpiry(): iterable
    {
        yield 'last month' => ['11/26', 'expired'];
        yield 'last year' => ['12/25', 'expired'];
        yield '20 years + 1 month' => ['01/47', '20 years'];
        yield 'year 2081 (the reported bug)' => ['01/81', '20 years'];
        yield 'month 00' => ['00/28', 'between 01 and 12'];
        yield 'month 13' => ['13/28', 'between 01 and 12'];
        yield 'not a date' => ['abc', 'MM/YY'];
        yield 'missing slash' => ['1228', 'MM/YY'];
    }

    public function testRejectsBadNumberAndCvc(): void
    {
        $errors = $this->errorsFor($this->card('12/28', '4242 4242 4242 4241', '12'));

        self::assertArrayHasKey('cardNumber', $errors); // Luhn check fails
        self::assertArrayHasKey('cvc', $errors);
    }

    public function testDeclinedTestCardIsDeclinedAtChargeTime(): void
    {
        $number = $this->payments->validate($this->card('12/28', '4000 0000 0000 0002'));

        try {
            $this->payments->charge($number, 999);
            self::fail('Expected a decline');
        } catch (OrderException $e) {
            self::assertSame(402, $e->status);
        }
    }

    private function errorsFor(array $card): array
    {
        try {
            $this->payments->validate($card);
        } catch (OrderException $e) {
            self::assertSame(422, $e->status);

            return $e->details;
        }
        self::fail('Expected validation to fail');
    }
}
