// Price filter <-> URL. Pure (no React), tested with `node --test`.
//
// The URL keeps two things:
// - the filter itself, canonical in EUR cents (minPrice/maxPrice): what the backend filters on, and what a
//   shared link means in any currency;
// - what the shopper typed and in which currency (priceCur/minShown/maxShown): display only, so the
//   inputs and the chip show "34" rather than the rounding-inverted "34.03".
// Shown values are used only when the currency matches AND they still map to the same EUR bound;
// otherwise (other currency, edited link, new day's rate) the EUR bound is shown converted.
import { convertCents, maxEurCents, minEurCents, minorToInput, parseAmount } from './money.ts'

/** How amounts in the display currency relate to EUR (EUR itself: rate = scale) */
export type Conversion = { currency: string; rate: number; scale: number; digits: number }

export const PRICE_PARAMS = ['minPrice', 'maxPrice', 'priceCur', 'minShown', 'maxShown'] as const
export type PriceParams = Record<(typeof PRICE_PARAMS)[number], string | undefined>

type Side = 'min' | 'max'
const toEur = (side: Side, minor: number, c: Conversion) =>
  (side === 'min' ? minEurCents : maxEurCents)(minor, c.rate, c.scale, c.digits)
const parse = (side: Side, text: string, c: Conversion) => parseAmount(text, c.digits, side === 'min' ? 'floor' : 'ceil')

/** Submit: typed From/To -> all five URL params (undefined = remove) */
export function priceParamsFromInput(minText: string, maxText: string, c: Conversion): PriceParams {
  const min = parse('min', minText, c)
  const max = parse('max', maxText, c)
  const any = min !== undefined || max !== undefined
  return {
    minPrice: min === undefined ? undefined : String(toEur('min', min, c)),
    maxPrice: max === undefined ? undefined : String(toEur('max', max, c)),
    priceCur: any ? c.currency : undefined,
    minShown: min === undefined ? undefined : minorToInput(min, c.digits),
    maxShown: max === undefined ? undefined : minorToInput(max, c.digits),
  }
}

/** A bound as displayed: input text, and minor units for formatting the chip */
export type ShownBound = { text: string; minor: number }

/** Display: what the From/To inputs and the chip show, in c.currency */
export function shownBounds(get: (key: string) => string | null, c: Conversion): { min: ShownBound | null; max: ShownBound | null } {
  const bound = (side: Side): ShownBound | null => {
    const eurText = get(side === 'min' ? 'minPrice' : 'maxPrice')
    if (!eurText || !/^\d{1,12}$/.test(eurText)) return null
    const eur = Number(eurText)
    const shownText = get(side === 'min' ? 'minShown' : 'maxShown')
    if (get('priceCur') === c.currency && shownText !== null) {
      const minor = parse(side, shownText, c)
      if (minor !== undefined && toEur(side, minor, c) === eur) return { text: minorToInput(minor, c.digits), minor }
    }
    const minor = convertCents(eur, c.rate, c.scale, c.digits)
    return { text: minorToInput(minor, c.digits), minor }
  }
  return { min: bound('min'), max: bound('max') }
}
