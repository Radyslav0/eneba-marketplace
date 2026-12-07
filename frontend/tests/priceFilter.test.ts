import assert from 'node:assert/strict'
import { test } from 'node:test'
import { priceParamsFromInput, shownBounds, type Conversion } from '../src/lib/priceFilter.ts'

const SCALE = 1_000_000
const PLN: Conversion = { currency: 'PLN', rate: 4_267_500, scale: SCALE, digits: 2 }
const USD: Conversion = { currency: 'USD', rate: 1_082_300, scale: SCALE, digits: 2 }
const EUR: Conversion = { currency: 'EUR', rate: SCALE, scale: SCALE, digits: 2 }

/** URL params as the store page would hold them after a submit */
const url = (p: Record<string, string | undefined>) => {
  const s = new URLSearchParams()
  for (const [k, v] of Object.entries(p)) if (v !== undefined) s.set(k, v)
  return (k: string) => s.get(k)
}

test('shows what was typed, not the rounding-inverted amount (the 34 / 454 PLN bug)', () => {
  const params = priceParamsFromInput('34', '454', PLN)
  assert.deepEqual(params, { minPrice: '797', maxPrice: '10638', priceCur: 'PLN', minShown: '34', maxShown: '454' })

  // Without the shown values the inputs would read 34.01 / 453.98
  assert.equal(shownBounds(url({ minPrice: '797', maxPrice: '10638' }), PLN).min?.text, '34.01')

  const shown = shownBounds(url(params), PLN)
  assert.deepEqual(shown, { min: { text: '34', minor: 3400 }, max: { text: '454', minor: 45400 } })
})

test('another currency re-displays the EUR bounds converted (shown values ignored)', () => {
  const shown = shownBounds(url(priceParamsFromInput('34', '454', PLN)), USD)
  assert.equal(shown.min?.text, '8.63') // €7.97 × 1.0823
  assert.equal(shown.max?.text, '115.14') // €106.38 × 1.0823 = 115.135 -> half-up
})

test('shown values that no longer match the EUR bound are not trusted', () => {
  // edited link: claims "1" but filters from €7.97
  assert.equal(shownBounds(url({ minPrice: '797', priceCur: 'PLN', minShown: '1' }), PLN).min?.text, '34.01')
  // next day's rate: the same typed amount would map to a different EUR bound
  const tomorrow = { ...PLN, rate: 4_300_000 }
  assert.equal(shownBounds(url(priceParamsFromInput('34', '', PLN)), tomorrow).min?.text, '34.27')
  // garbage
  assert.equal(shownBounds(url({ minPrice: '797', priceCur: 'PLN', minShown: 'abc' }), PLN).min?.text, '34.01')
  assert.equal(shownBounds(url({ minPrice: '7.97' }), PLN).min, null)
})

test('typed amounts round-trip exactly, normalized', () => {
  for (const c of [PLN, USD, EUR]) {
    for (const typed of ['0', '1', '9.99', '16.62', '34', '100.5', '454', '1234.56']) {
      const params = priceParamsFromInput(typed, typed, c)
      const shown = shownBounds(url(params), c)
      const expected = typed === '100.5' ? '100.50' : typed
      assert.equal(shown.min?.text, expected, `${c.currency} min ${typed}`)
      assert.equal(shown.max?.text, expected, `${c.currency} max ${typed}`)
    }
  }
})

test('empty inputs clear every price param; one side only is fine', () => {
  assert.deepEqual(priceParamsFromInput('', ' ', PLN), { minPrice: undefined, maxPrice: undefined, priceCur: undefined, minShown: undefined, maxShown: undefined })
  const onlyMax = priceParamsFromInput('', '454', PLN)
  assert.equal(onlyMax.minPrice, undefined)
  assert.equal(onlyMax.priceCur, 'PLN')
  assert.deepEqual(shownBounds(url(onlyMax), PLN), { min: null, max: { text: '454', minor: 45400 } })
})
