const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

/** 1999 -> "€19.99". All money in the app is integer cents; only formatting converts. */
export const formatPrice = (cents: number) => eur.format(cents / 100)

/** "12.5" (user input in euros) -> 1250, or undefined if empty/invalid */
export function eurosToCents(value: string): number | undefined {
  const n = Number(value.replace(',', '.'))
  return value.trim() === '' || Number.isNaN(n) || n < 0 ? undefined : Math.round(n * 100)
}
