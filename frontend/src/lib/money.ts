// Pure money helpers (no React, no imports), so they can be unit-tested with `node --test`.
// All prices are stored and charged in EUR cents; other currencies are display-only.

export const DISPLAY_CURRENCIES = ['EUR', 'USD', 'GBP', 'PLN'] as const
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number]

/** GET /api/rates. 1 EUR = rates[X] / scale units of X (integers, no floats). */
export type Rates = {
  base: 'EUR'
  scale: number
  date: string | null
  source: 'ecb' | 'stored' | 'none'
  rates: Record<string, number>
}

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(currency: string): Intl.NumberFormat {
  let f = formatters.get(currency)
  if (!f) {
    // narrowSymbol: "$" / "£" / "zł" instead of "US$" / "PLN"
    f = new Intl.NumberFormat('en-IE', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    formatters.set(currency, f)
  }
  return f
}

/** Minor-unit digits per currency from Intl (EUR/USD/GBP/PLN: 2, JPY: 0) */
export const minorDigits = (currency: string): number => formatter(currency).resolvedOptions().maximumFractionDigits ?? 2

/**
 * EUR cents -> minor units of the target currency, rounded half-up to that currency's precision.
 * BigInt keeps it exact: cents × rateMicros × 10^digits / (100 × scale).
 */
export function convertCents(eurCents: number, rateMicros: number, scale: number, digits: number): number {
  if (!Number.isSafeInteger(eurCents) || eurCents < 0 || !Number.isSafeInteger(rateMicros) || rateMicros <= 0) {
    throw new RangeError('convertCents: non-negative integer cents and a positive integer rate are required')
  }
  const numerator = BigInt(eurCents) * BigInt(rateMicros) * 10n ** BigInt(digits)
  const denominator = 100n * BigInt(scale)
  return Number((numerator + denominator / 2n) / denominator)
}

/** Format minor units of a currency: (2164, 'USD') -> "$21.64" */
export const formatMinor = (minor: number, currency: string): string =>
  formatter(currency).format(minor / 10 ** minorDigits(currency))

/**
 * EUR cents shown in `currency`. Falls back to EUR when that rate isn't available (feed down and
 * nothing stored), so a price is never shown in the wrong currency.
 */
export function formatMoney(eurCents: number, currency: string, rates?: Rates | null): string {
  const rate = rates?.rates[currency]
  if (currency === 'EUR' || !rates || !rate) return formatMinor(eurCents, 'EUR')
  return formatMinor(convertCents(eurCents, rate, rates.scale, minorDigits(currency)), currency)
}
