import { formatPrice } from '../lib/format'

/** Itemized total, so the buyer sees exactly what they pay. No hidden fees. */
/** `format` defaults to EUR (the charged amount); the cart passes the display-currency formatter. */
export default function PriceSummary({ subtotalCents, feesCents, totalCents, note, format = formatPrice }: {
  subtotalCents: number
  feesCents: number
  totalCents: number
  note?: string
  format?: (cents: number) => string
}) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Subtotal</dt>
        <dd>{format(subtotalCents)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Service fee</dt>
        <dd>{feesCents === 0 ? 'Free' : format(feesCents)}</dd>
      </div>
      <div className="flex justify-between border-t border-line pt-2 text-lg font-bold">
        <dt>Total</dt>
        <dd>{format(totalCents)}</dd>
      </div>
      {note && <p className="pt-1 text-xs text-muted">{note}</p>}
    </dl>
  )
}
