import { formatPrice } from '../lib/format'
import { useMoney } from '../lib/useMoney'

/** Checkout/order: the real EUR amount, plus the approximate display-currency amount when one is selected. */
export default function ChargeNote({ totalCents, past = false }: { totalCents: number; past?: boolean }) {
  const { converted, format } = useMoney()
  if (!converted) return null

  return (
    <p className="rounded-sm bg-row px-3 py-2 text-sm">
      {past ? 'You were charged' : "You'll be charged"} <strong>{formatPrice(totalCents)}</strong> (≈ {format(totalCents)}).
      <span className="block text-muted">Payments are always in EUR. Other currencies are shown for reference at the ECB daily rate.</span>
    </p>
  )
}
