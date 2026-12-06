<?php

namespace App\Service;

use Symfony\Component\Clock\ClockInterface;

/**
 * Fake payment provider: validates card format like a real one would, but moves no money.
 * Card data is only validated in memory: never stored or logged.
 *   4000 0000 0000 0002 -> declined (to demo the failure path)
 *   any other Luhn-valid number (e.g. 4242 4242 4242 4242) -> approved
 */
final class PaymentSimulator
{
    public const DECLINED_TEST_CARD = '4000000000000002';
    /** Cards are issued for a few years; anything further out than this is a typo or a fake */
    public const MAX_YEARS_AHEAD = 20;

    public function __construct(private readonly ClockInterface $clock)
    {
    }

    /**
     * Step 1, before touching stock: format checks only (like a provider's tokenization step).
     *
     * @param array{cardNumber?: mixed, expiry?: mixed, cvc?: mixed} $card
     *
     * @return string normalized card number (kept in memory only)
     */
    public function validate(array $card): string
    {
        $number = preg_replace('/\D/', '', (string) ($card['cardNumber'] ?? ''));
        $expiry = trim((string) ($card['expiry'] ?? ''));
        $cvc = trim((string) ($card['cvc'] ?? ''));

        $errors = [];
        if (strlen($number) < 12 || strlen($number) > 19 || !$this->luhn($number)) {
            $errors['cardNumber'] = 'Card number is invalid.';
        }
        if (null !== ($expiryError = $this->expiryError($expiry))) {
            $errors['expiry'] = $expiryError;
        }
        if (!preg_match('/^\d{3,4}$/', $cvc)) {
            $errors['cvc'] = 'CVC must be 3 or 4 digits.';
        }
        if ($errors) {
            throw new OrderException('Please check your card details.', 422, $errors);
        }

        return $number;
    }

    /** Step 2, inside the order transaction: the actual (fake) charge. Throws 402 on decline. */
    public function charge(string $number, int $amountCents): void
    {
        if ($amountCents <= 0) {
            throw new OrderException('Nothing to pay.', 422);
        }
        if (self::DECLINED_TEST_CARD === $number) {
            throw new OrderException('Your card was declined (test card). No money was taken; try another card.', 402);
        }
    }

    private function luhn(string $number): bool
    {
        $sum = 0;
        foreach (array_reverse(str_split($number)) as $i => $digit) {
            $d = (int) $digit * (1 === $i % 2 ? 2 : 1);
            $sum += $d > 9 ? $d - 9 : $d;
        }

        return 0 === $sum % 10;
    }

    /**
     * MM/YY or MM/YYYY; month 01-12; valid from the current month (a card works until the end of
     * its expiry month) up to MAX_YEARS_AHEAD years from now.
     */
    private function expiryError(string $expiry): ?string
    {
        if (!preg_match('#^(\d{1,2})\s*/\s*(\d{2}|\d{4})$#', $expiry, $m)) {
            return 'Enter the expiry date as MM/YY.';
        }
        $month = (int) $m[1];
        if ($month < 1 || $month > 12) {
            return 'Expiry month must be between 01 and 12.';
        }
        $year = 2 === strlen($m[2]) ? 2000 + (int) $m[2] : (int) $m[2];
        $now = $this->clock->now();
        $current = (int) $now->format('Y') * 12 + (int) $now->format('n');
        $given = $year * 12 + $month;
        if ($given < $current) {
            return 'This card has expired.';
        }
        if ($given > $current + self::MAX_YEARS_AHEAD * 12) {
            return sprintf('Expiry date can be at most %d years ahead.', self::MAX_YEARS_AHEAD);
        }

        return null;
    }
}
