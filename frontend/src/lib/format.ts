import { formatMoney } from './money'

/** 1999 -> "€19.99". The real (charged) amount. For display-currency prices use useMoney().format. */
export const formatPrice = (cents: number) => formatMoney(cents, 'EUR')
/** "12.5" (user input in euros) -> 1250, or undefined if empty/invalid */
export function eurosToCents(value: string): number | undefined {
  const n = Number(value.replace(',', '.'))
  return value.trim() === '' || Number.isNaN(n) || n < 0 ? undefined : Math.round(n * 100)
}
