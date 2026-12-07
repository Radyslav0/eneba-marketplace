import { formatMoney } from './money'

/** 1999 -> "€19.99". The real (charged) amount. For display-currency prices use useMoney().format. */
export const formatPrice = (cents: number) => formatMoney(cents, 'EUR')
