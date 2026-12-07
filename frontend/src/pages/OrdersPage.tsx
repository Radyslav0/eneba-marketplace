import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import OrderStatusBadge from '../components/OrderStatusBadge'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import { formatPrice } from '../lib/format'
import { useMoney } from '../lib/useMoney'
import type { Order } from '../types'

export default function OrdersPage() {
  const { converted, currency } = useMoney()
  const { data, isPending, error } = useQuery({ queryKey: ['orders'], queryFn: () => api<{ items: Order[] }>('/api/orders') })

  if (isPending) return <Loading />
  if (error) return <ErrorState error={error} />

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">My orders</h1>
      {converted && <p className="text-sm text-muted">Totals are what you were charged, in EUR (prices elsewhere are shown in {currency}).</p>}
      {data.items.length === 0 ? (
        <p className="card p-6 text-muted">
          No orders yet. <Link to="/store" className="text-accent underline">Find something you like</Link>
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((o) => (
            <li key={o.id}>
              <Link to={o.status === 'pending' ? `/checkout/${o.id}` : `/orders/${o.id}`} className="card flex flex-wrap items-center gap-4 p-4 hover:bg-row">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold">
                    Order #{o.id} <span className="ml-2"><OrderStatusBadge status={o.status} /></span>
                  </p>
                  <p className="truncate text-sm text-muted">{o.items.map((i) => `${i.productName} × ${i.quantity}`).join(', ')}</p>
                </div>
                <p className="text-sm text-muted">{new Date(o.createdAt).toLocaleDateString('en-GB')}</p>
                <p className="w-24 text-right font-bold">{formatPrice(o.totalCents)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
