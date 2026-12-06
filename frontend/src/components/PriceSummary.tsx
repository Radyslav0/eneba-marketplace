import { formatPrice } from '../lib/format'

/** Itemized total, so the buyer sees exactly what they pay. No hidden fees. */
export default function PriceSummary({ subtotalCents, feesCents, totalCents, note }: {
  subtotalCents: number
  feesCents: number
  totalCents: number
  note?: string
}) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Subtotal</dt>
        <dd>{formatPrice(subtotalCents)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Service fee</dt>
        <dd>{feesCents === 0 ? 'Free' : formatPrice(feesCents)}</dd>
      </div>
      <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
        <dt>Total</dt>
        <dd>{formatPrice(totalCents)}</dd>
      </div>
      {note && <p className="pt-1 text-xs text-muted">{note}</p>}
    </dl>
  )
}
