<?php

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * Last known EUR reference rate per currency (from the ECB), kept so the shop can still show converted
 * prices when the ECB feed is unreachable. Written and read with plain SQL by ExchangeRates.
 */
#[ORM\Entity]
#[ORM\Table(name: 'exchange_rate')]
class ExchangeRate
{
    public function __construct(
        #[ORM\Id, ORM\Column(length: 3)] private string $currency,
        /** 1 EUR = rateMicros / 1,000,000 units of the currency (integer, no float rounding) */
        #[ORM\Column(type: 'bigint')] private string $rateMicros,
        /** ECB reference date the rate belongs to */
        #[ORM\Column(type: 'date_immutable')] private \DateTimeImmutable $rateDate,
        #[ORM\Column] private \DateTimeImmutable $fetchedAt,
    ) {
    }

    public function getCurrency(): string { return $this->currency; }
}
