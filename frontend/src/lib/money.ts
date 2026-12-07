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

/**
 * Typed amount -> minor units, exactly (string digits, no float). Accepts "16", "16.6", "16,62".
 * Digits beyond the currency's precision are rounded down for 'floor' (a "From" bound) and up for
 * 'ceil' (a "To" bound), so the bound never gets narrower than what was typed. Empty/invalid -> undefined.
 */
export function parseAmount(value: string, digits: number, mode: 'floor' | 'ceil'): number | undefined {
  const m = value.trim().replace(',', '.').match(/^(\d{0,9})(?:\.(\d*))?$/)
  if (!m || (m[1] === '' && !m[2])) return undefined
  const fraction = m[2] ?? ''
  const minor = Number(m[1] || 0) * 10 ** digits + Number(fraction.slice(0, digits).padEnd(digits, '0') || 0)
  return mode === 'ceil' && /[1-9]/.test(fraction.slice(digits)) ? minor + 1 : minor
}

/** Minor units -> input text: (1662, 2) -> "16.62", (1000, 2) -> "10" */
export function minorToInput(minor: number, digits: number): string {
  const unit = 10 ** digits
  const whole = Math.floor(minor / unit)
  const fraction = minor % unit
  return fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(digits, '0')}`
}

/*
 * Price filter bounds: display amount -> EUR cents, so the backend can keep filtering in EUR.
 * They invert convertCents exactly. A price shows as  D = floor((cents × step + den/2) / den)
 * with step = rate × 10^digits and den = 100 × scale, so:
 *   shown >= D  <=>  cents × step >= D × den − den/2
 *   shown <= D  <=>  cents × step <  (D + 1) × den − den/2
 * The bounds are therefore the widest EUR range that matches what the shopper sees, including a
 * product shown as exactly D.
 */

/** Lowest EUR cents whose displayed price is >= `minor` ("From", rounds down in effect) */
export function minEurCents(minor: number, rateMicros: number, scale: number, digits: number): number {
  const den = 100n * BigInt(scale)
  const step = BigInt(rateMicros) * 10n ** BigInt(digits)
  const threshold = BigInt(minor) * den - den / 2n
  return threshold <= 0n ? 0 : Number((threshold + step - 1n) / step) // ceil
}

/** Highest EUR cents whose displayed price is <= `minor` ("To", rounds up in effect) */
export function maxEurCents(minor: number, rateMicros: number, scale: number, digits: number): number {
  const den = 100n * BigInt(scale)
  const step = BigInt(rateMicros) * 10n ** BigInt(digits)
  const limit = (BigInt(minor) + 1n) * den - den / 2n // shown <= minor  <=>  cents × step < limit
  return Number((limit - 1n) / step)
}
