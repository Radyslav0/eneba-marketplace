import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import OrderStatusBadge from '../components/OrderStatusBadge'
import ChargeNote from '../components/ChargeNote'
import PriceSummary from '../components/PriceSummary'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import { formatPrice } from '../lib/format'
import type { Order } from '../types'

/** One digital key, masked until revealed; copy works without revealing. */
function KeyRow({ code, label }: { code: string; label: string }) {
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-md bg-nav px-3 py-2">
      <code className="flex-1 font-mono text-base tracking-wider" aria-label={revealed ? `${label}: ${code}` : `${label}, hidden`}>
        {revealed ? code : code.replace(/[A-Z0-9]/g, '•')}
      </code>
      {/* The label says what the button will do and which key (an order can have several); it starts with the visible word */}
      <button type="button" className="btn-secondary px-3 py-1 text-sm" onClick={() => setRevealed(!revealed)} aria-label={`${revealed ? 'Hide' : 'Reveal'} ${label}`}>
        {revealed ? 'Hide' : 'Reveal'}
      </button>
      <button type="button" className="btn-secondary px-3 py-1 text-sm" onClick={copy} aria-label={`${copied ? 'Copied' : 'Copy'} ${label}`}>
        {copied ? 'Copied ✓' : 'Copy'}
      </button>
      <span role="status" className="sr-only">{copied ? 'Key copied to clipboard' : ''}</span>
    </li>
  )
}

export default function OrderPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { data: order, isPending, error } = useQuery({ queryKey: ['orders', id], queryFn: () => api<Order>(`/api/orders/${id}`) })

  if (isPending) return <Loading />
  if (error) return <ErrorState error={error} />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {params.get('new') && order.status === 'paid' && (
        <div role="status" className="rounded-lg border border-green/50 bg-green/10 p-4">
          <p className="font-bold text-green">Payment successful! Your keys are ready below.</p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Order #{order.id}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="text-sm text-muted">
        Placed {new Date(order.createdAt).toLocaleString('en-GB')}
        {order.paidAt && ` · Paid ${new Date(order.paidAt).toLocaleString('en-GB')}`}
      </p>
      {order.status === 'pending' && (
        <Link to={`/checkout/${order.id}`} className="btn-primary">Complete payment</Link>
      )}

      <ul className="space-y-4">
        {order.items.map((item) => (
          <li key={item.id} className="card space-y-3 p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <Link to={`/product/${item.productSlug}`} className="font-semibold hover:underline">{item.productName}</Link>
                <p className="text-sm text-muted">
                  {item.platformName} · {item.regionName} · Seller: {item.sellerName}
                </p>
              </div>
              <p className="text-sm">
                {item.quantity} × {formatPrice(item.unitPriceCents)} = <strong>{formatPrice(item.lineTotalCents)}</strong>
              </p>
            </div>
            {item.keys.length > 0 && (
              <div>
                <h2 className="mb-2 text-sm font-semibold text-muted">Your {item.keys.length > 1 ? `${item.keys.length} keys` : 'key'}</h2>
                <ul className="space-y-2">
                  {item.keys.map((code, i) => (
                    <KeyRow key={code} code={code} label={`${item.productName} key ${i + 1}`} />
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="card ml-auto max-w-sm p-5">
        <PriceSummary subtotalCents={order.subtotalCents} feesCents={order.feesCents} totalCents={order.totalCents} />
        {order.status === 'paid' && <ChargeNote totalCents={order.totalCents} past />}
      </div>
    </div>
  )
}
