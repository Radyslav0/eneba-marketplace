// Run with `npm test` (Node's built-in test runner; Node 22.6+ strips the TypeScript types).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertCents, formatMinor, formatMoney, minorDigits, type Rates } from '../src/lib/money.ts'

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
