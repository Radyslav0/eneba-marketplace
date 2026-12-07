import { useQuery } from '@tanstack/react-query'
import { useCurrency } from '../store/currency'
import { api } from './api'
import { formatMoney, type Rates } from './money'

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

  return {
    currency: converted ? currency : 'EUR',
    converted,
    format: (eurCents: number) => formatMoney(eurCents, currency, rates),
    rates,
  }
}
