<?php

namespace App\Service;

/**
 * Fake payment provider: validates card format like a real one would, but moves no money.
 * Card data is only validated in memory: never stored or logged.
 *   4000 0000 0000 0002 -> declined (to demo the failure path)
 *   any other Luhn-valid number (e.g. 4242 4242 4242 4242) -> approved
 */
final class PaymentSimulator
{
    public const DECLINED_TEST_CARD = '4000000000000002';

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
        if (!preg_match('#^(0[1-9]|1[0-2])\s*/\s*(\d{2})$#', $expiry, $m) || $this->isExpired((int) $m[1], (int) $m[2])) {
            $errors['expiry'] = 'Expiry must be a future date in MM/YY format.';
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

    private function isExpired(int $month, int $year): bool
    {
        $endOfMonth = (new \DateTimeImmutable(sprintf('20%02d-%02d-01', $year, $month)))->modify('last day of this month 23:59:59');

        return $endOfMonth < new \DateTimeImmutable();
    }
}
