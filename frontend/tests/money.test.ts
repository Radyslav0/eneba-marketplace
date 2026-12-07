// Run with `npm test` (Node's built-in test runner; Node 22.6+ strips the TypeScript types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertCents, formatMinor, formatMoney, maxEurCents, minEurCents, minorDigits, minorToInput, parseAmount, type Rates } from '../src/lib/money.ts'

const SCALE = 1_000_000
const rates: Rates = { base: 'EUR', scale: SCALE, date: '2026-12-04', source: 'ecb', rates: { EUR: SCALE, USD: 1_082_300, GBP: 845_630, PLN: 4_267_500 } }

test('converts EUR cents with integer math', () => {
  // €19.99 × 1.0823 = 21.635177 -> $21.64
  assert.equal(convertCents(1999, 1_082_300, SCALE, 2), 2164)
  // €19.99 × 0.84563 = 16.9041... -> £16.90
  assert.equal(convertCents(1999, 845_630, SCALE, 2), 1690)
  // €100.00 × 4.2675 = 426.75 exactly
  assert.equal(convertCents(10_000, 4_267_500, SCALE, 2), 42_675)
})

test('rounds half-up at the exact midpoint', () => {
  // €0.50 × 1.01 = 0.505 -> 0.51 (a float would give 0.5049999… -> 0.50)
  assert.equal(convertCents(50, 1_010_000, SCALE, 2), 51)
  // €0.50 × 1.009 = 0.5045 -> 0.50
  assert.equal(convertCents(50, 1_009_000, SCALE, 2), 50)
})

test('rounds to the precision of the target currency', () => {
  assert.equal(minorDigits('USD'), 2)
  assert.equal(minorDigits('JPY'), 0)
  // €19.99 × 162.41 = 3246.5759 -> ¥3247 (no minor units)
  assert.equal(convertCents(1999, 162_410_000, SCALE, minorDigits('JPY')), 3247)
})

test('stays exact for large amounts', () => {
  // €90,071,992.54 × 1.0823 = $97,484,917.526042 -> $97,484,917.53 (the product cents × rate exceeds 2^53)
  assert.equal(convertCents(9_007_199_254, 1_082_300, SCALE, 2), 9_748_491_753)
})

test('rejects floats and invalid rates', () => {
  assert.throws(() => convertCents(19.99, 1_082_300, SCALE, 2), RangeError)
  assert.throws(() => convertCents(1999, 0, SCALE, 2), RangeError)
})

test('formats per currency', () => {
  assert.equal(formatMinor(2164, 'USD'), '$21.64')
  assert.equal(formatMoney(1999, 'GBP', rates), '£16.90')
  assert.match(formatMoney(1999, 'PLN', rates), /^(zł\s?85\.31|85\.31\s?zł)$/)
  assert.equal(formatMoney(1999, 'EUR', rates), '€19.99')
})

test('falls back to EUR when the rate is missing', () => {
  assert.equal(formatMoney(1999, 'USD', null), '€19.99')
  assert.equal(formatMoney(1999, 'USD', { ...rates, source: 'none', rates: { EUR: SCALE } }), '€19.99')
})

// --- Price filter: display-currency input <-> EUR cents ---

const USD = 1_082_300
const shown = (cents: number, rate: number) => convertCents(cents, rate, SCALE, 2)

test('parses typed amounts exactly, rounding extra digits outward', () => {
  assert.equal(parseAmount('16.62', 2, 'floor'), 1662)
  assert.equal(parseAmount('16,6', 2, 'floor'), 1660)
  assert.equal(parseAmount(' 16 ', 2, 'ceil'), 1600)
  assert.equal(parseAmount('.5', 2, 'floor'), 50)
  assert.equal(parseAmount('16.629', 2, 'floor'), 1662) // From: down
  assert.equal(parseAmount('16.621', 2, 'ceil'), 1663) // To: up
  assert.equal(parseAmount('16.620', 2, 'ceil'), 1662) // trailing zeros don't round up
  assert.equal(parseAmount('3247.9', 0, 'ceil'), 3248) // JPY
  for (const bad of ['', ' ', '.', '-5', '1e3', 'abc', '1.2.3']) assert.equal(parseAmount(bad, 2, 'floor'), undefined, bad)
})

test('formats minor units for the inputs', () => {
  assert.equal(minorToInput(1662, 2), '16.62')
  assert.equal(minorToInput(1605, 2), '16.05')
  assert.equal(minorToInput(1000, 2), '10')
  assert.equal(minorToInput(3247, 0), '3247')
})

test('a product shown as exactly $16.62 is inside "From $16.62" and "To $16.62"', () => {
  const cents = 1536 // €15.36 × 1.0823 = 16.6241 -> $16.62
  assert.equal(shown(cents, USD), 1662)
  assert.ok(minEurCents(1662, USD, SCALE, 2) <= cents)
  assert.ok(maxEurCents(1662, USD, SCALE, 2) >= cents)
})

test('filter bounds match the displayed price exactly (exhaustive, several rates)', () => {
  for (const rate of [USD, 845_630, 4_267_500, 1_000_000, 162_410_000]) {
    const digits = rate === 162_410_000 ? 0 : 2
    for (const bound of [0, 1, 99, 1662, 1663, 2500, 9999]) {
      const lo = minEurCents(bound, rate, SCALE, digits)
      const hi = maxEurCents(bound, rate, SCALE, digits)
      for (let cents = 0; cents <= 12_000; cents++) {
        const s = convertCents(cents, rate, SCALE, digits)
        assert.equal(cents >= lo, s >= bound, `rate ${rate} From ${bound}: €${cents / 100} shown ${s}`)
        assert.equal(cents <= hi, s <= bound, `rate ${rate} To ${bound}: €${cents / 100} shown ${s}`)
      }
    }
  }
})

test('EUR bounds are the identity', () => {
  assert.equal(minEurCents(1662, SCALE, SCALE, 2), 1662)
  assert.equal(maxEurCents(1662, SCALE, SCALE, 2), 1662)
})
