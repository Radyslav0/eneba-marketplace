import { useQuery } from '@tanstack/react-query'
import { useCurrency } from '../store/currency'
import { api } from './api'
import { convertCents, formatMoney, maxEurCents, minEurCents, minorDigits, minorToInput, parseAmount, type Rates } from './money'

/** ECB rates from the backend; they change once a day, so an hour of client cache is plenty. */
export function useRates() {
  return useQuery({ queryKey: ['rates'], queryFn: () => api<Rates>('/api/rates'), staleTime: 60 * 60_000 })
}

/**
 * Prices in the visitor's display currency. `converted` is false for EUR, and also when the rate is
 * unavailable (then everything is shown in EUR rather than in a wrong currency).
 */
export function useMoney() {
  const currency = useCurrency((s) => s.currency)
  const { data: rates } = useRates()
  const converted = currency !== 'EUR' && !!rates?.rates[currency]
  const shown = converted ? currency : 'EUR'
  // EUR is the identity conversion: rate = scale
  const rate = converted ? rates!.rates[currency] : 1_000_000
  const scale = converted ? rates!.scale : 1_000_000
  const digits = minorDigits(shown)

  return {
    currency: shown,
    converted,
    format: (eurCents: number) => formatMoney(eurCents, currency, rates),
    rates,
    /** Price filter: EUR cents (URL) <-> amount typed in the display currency */
    toInput: (eurCents: number) => minorToInput(convertCents(eurCents, rate, scale, digits), digits),
    /** "From": lowest EUR cents shown as >= the typed amount */
    fromInputMin: (value: string) => {
      const minor = parseAmount(value, digits, 'floor')
      return minor === undefined ? undefined : minEurCents(minor, rate, scale, digits)
    },
    /** "To": highest EUR cents shown as <= the typed amount */
    fromInputMax: (value: string) => {
      const minor = parseAmount(value, digits, 'ceil')
      return minor === undefined ? undefined : maxEurCents(minor, rate, scale, digits)
    },
  }
}
