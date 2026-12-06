import { formatPrice } from '../lib/format'

/** Lowest-offer price with optional RRP strikethrough + discount badge */
export default function Price({ cents, listCents, discount, from = false, size = 'md' }: {
  cents: number | null
  listCents?: number
  discount?: number | null
  from?: boolean
  size?: 'md' | 'lg'
}) {
  if (cents === null) return <span className="text-sm text-muted">Out of stock</span>
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      {from && <span className="text-xs text-muted">From</span>}
      <span className={size === 'lg' ? 'text-3xl font-bold' : 'text-lg font-bold'}>{formatPrice(cents)}</span>
      {!!discount && discount > 0 && listCents && (
        <>
          <span className="text-xs text-muted line-through">{formatPrice(listCents)}</span>
          <span className="rounded bg-success/20 px-1.5 text-xs font-bold text-success">-{discount}%</span>
        </>
      )}
    </div>
  )
}
