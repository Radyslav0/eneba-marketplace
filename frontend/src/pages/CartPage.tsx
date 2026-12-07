import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import PriceSummary from '../components/PriceSummary'
import VerifyEmailNotice from '../components/VerifyEmailNotice'
import { useMe } from '../lib/useMe'
import { ApiError, api, assetUrl } from '../lib/api'
import ChargeNote from '../components/ChargeNote'
import { useMoney } from '../lib/useMoney'
import { useAuth } from '../store/auth'
import { MAX_QTY_PER_ITEM, cartTotal, useCart } from '../store/cart'
import type { Order } from '../types'

export default function CartPage() {
  const money = useMoney().format
  const { items, setQuantity, remove } = useCart()
  const signedIn = useAuth((s) => !!s.token)
  const navigate = useNavigate()
  const me = useMe()

  // Creates a pending order; the server re-prices everything from the DB
  const checkout = useMutation({
    mutationFn: () =>
      api<Order>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ items: items.map((i) => ({ offerId: i.offerId, quantity: i.quantity })) }),
      }),
    onSuccess: (order) => navigate(`/checkout/${order.id}`),
  })
  const unverified = me.data?.emailVerified === false ||
    (checkout.error instanceof ApiError && checkout.error.status === 403)
  const itemProblems = (checkout.error instanceof ApiError && checkout.error.status === 409 ? checkout.error.details : undefined) as Record<string, string> | undefined

  if (items.length === 0)
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Your cart is empty</h1>
        <Link to="/store" className="btn-primary mt-3">Browse the store</Link>
      </div>
    )

  const total = cartTotal(items)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-labelledby="cart-heading">
        <h1 id="cart-heading" className="mb-4 text-2xl font-bold">Cart</h1>
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.offerId} className="card flex flex-wrap items-center gap-4 p-4">
              <img src={assetUrl(item.imageUrl)} alt={`${item.productName} cover`} className="h-20 w-15 rounded object-cover" />
              <div className="min-w-40 flex-1">
                <Link to={`/product/${item.productSlug}`} className="font-semibold hover:underline">{item.productName}</Link>
                <p className="text-sm text-muted">
                  {item.platformName} · {item.regionName} · Seller: {item.sellerName}
                </p>
                {itemProblems?.[item.offerId] && <p className="text-sm text-danger">{itemProblems[item.offerId]}</p>}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Qty</span>
                <select
                  className="input w-20"
                  value={item.quantity}
                  onChange={(e) => setQuantity(item.offerId, Number(e.target.value))}
                  aria-label={`Quantity for ${item.productName}`}
                >
                  {Array.from({ length: Math.min(MAX_QTY_PER_ITEM, Math.max(item.stock, item.quantity)) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <p className="w-24 text-right font-bold">{money(item.unitPriceCents * item.quantity)}</p>
              <button className="text-sm text-muted underline hover:text-danger" onClick={() => remove(item.offerId)} aria-label={`Remove ${item.productName} from cart`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>

      <aside aria-label="Order summary" className="card h-fit space-y-4 p-5">
        <h2 className="text-lg font-bold">Summary</h2>
        <PriceSummary subtotalCents={total} feesCents={0} totalCents={total} note="Prices are confirmed on the next step before you pay." format={money} />
        <ChargeNote totalCents={total} />
        {checkout.error && !itemProblems && !unverified && <p role="alert" className="text-sm text-danger">{checkout.error.message}</p>}
        {checkout.error && itemProblems && <p role="alert" className="text-sm text-danger">{checkout.error.message} Adjust the items marked above.</p>}
        {signedIn && unverified ? (
          <VerifyEmailNotice />
        ) : signedIn ? (
          <button className="btn-primary w-full" onClick={() => checkout.mutate()} disabled={checkout.isPending}>
            {checkout.isPending ? 'Preparing checkout…' : 'Continue to checkout'}
          </button>
        ) : (
          <Link to="/login?next=/cart" className="btn-primary w-full">Sign in to check out</Link>
        )}
      </aside>
    </div>
  )
}
