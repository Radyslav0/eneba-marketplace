import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import FormField from '../components/FormField'
import ChargeNote from '../components/ChargeNote'
import PriceSummary from '../components/PriceSummary'
import VerifyEmailNotice from '../components/VerifyEmailNotice'
import { ErrorState, Loading } from '../components/Status'
import { ApiError, api } from '../lib/api'
import { formatPrice } from '../lib/format'
import { useCart } from '../store/cart'
import type { Order } from '../types'

/** Groups card digits as "4242 4242 4242 4242" while typing */
const formatCard = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ')
const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

export default function CheckoutPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const clearCart = useCart((s) => s.clear)
  const [card, setCard] = useState({ cardNumber: '', expiry: '', cvc: '' })

  const order = useQuery({ queryKey: ['orders', id], queryFn: () => api<Order>(`/api/orders/${id}`) })
  const pay = useMutation({
    mutationFn: () => api<Order>(`/api/orders/${id}/pay`, { method: 'POST', body: JSON.stringify(card) }),
    onSuccess: (paid) => {
      clearCart()
      queryClient.setQueryData(['orders', id], paid)
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      navigate(`/orders/${paid.id}?new=1`, { replace: true })
    },
    onError: () => queryClient.invalidateQueries({ queryKey: ['orders', id] }), // status may now be "failed"
  })
  const fieldErrors = (pay.error instanceof ApiError && pay.error.status === 422 ? pay.error.details : undefined) as Record<string, string> | undefined

  if (order.isPending) return <Loading />
  if (order.error) return <ErrorState error={order.error} />
  if (order.data.status === 'paid') return <Navigate to={`/orders/${order.data.id}`} replace />

  const o = order.data
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    pay.mutate()
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-labelledby="pay-heading" className="card space-y-5 p-6">
        <h1 id="pay-heading" className="text-2xl font-bold">Payment</h1>
        {o.status === 'failed' || o.status === 'expired' ? (
          <div role="alert" className="space-y-3">
            <p className="text-danger">
              {pay.error?.message ??
                (o.status === 'expired'
                  ? 'This order expired after 30 minutes without payment. Please check out again from your cart.'
                  : 'This order could not be completed because an item sold out. You were not charged.')}
            </p>
            <Link to="/cart" className="btn-secondary">Back to cart</Link>
          </div>
        ) : (
          <>
            <p className="rounded-md bg-nav p-3 text-sm text-muted">
              <strong className="text-white">Demo payment: no real money.</strong> Use <code className="text-accent">4242 4242 4242 4242</code> (approved) or{' '}
              <code className="text-accent">4000 0000 0000 0002</code> (declined), an expiry from this month up to 20 years ahead, any 3-digit CVC. Card details are never stored.
            </p>
            {pay.error instanceof ApiError && pay.error.status === 403 && <VerifyEmailNotice />}
            {o.expiresAt && (
              <p className="text-sm text-muted">
                Please pay by <strong className="text-white">{new Date(o.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>; unpaid orders expire after 30 minutes.
              </p>
            )}
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <FormField
                label="Card number"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="4242 4242 4242 4242"
                value={card.cardNumber}
                onChange={(e) => setCard({ ...card, cardNumber: formatCard(e.target.value) })}
                error={fieldErrors?.cardNumber}
                required
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  label="Expiry (MM/YY)"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="12/30"
                  value={card.expiry}
                  onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })}
                  error={fieldErrors?.expiry}
                  required
                />
                <FormField
                  label="CVC"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder="123"
                  maxLength={4}
                  value={card.cvc}
                  onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, '') })}
                  error={fieldErrors?.cvc}
                  required
                />
              </div>
              {pay.error && !fieldErrors && (
                <p role="alert" className="rounded-md bg-danger/15 p-3 text-sm text-danger">{pay.error.message}</p>
              )}
              <ChargeNote totalCents={o.totalCents} />
              <button className="btn-primary w-full py-3 text-lg" disabled={pay.isPending}>
                {pay.isPending ? 'Processing…' : `Pay ${formatPrice(o.totalCents)}`}
              </button>
              <p className="text-center text-xs text-muted">
                By paying you agree to the <Link to="/terms" className="underline">Terms</Link> and{' '}
                <Link to="/refunds" className="underline">Refund Policy</Link>. Keys are delivered instantly after payment.
              </p>
            </form>
          </>
        )}
      </section>

      <aside aria-label="Order summary" className="card h-fit space-y-4 p-5">
        <h2 className="text-lg font-bold">Order #{o.id}</h2>
        <ul className="space-y-2 text-sm">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span>
                {i.productName} × {i.quantity}
                <span className="block text-xs text-muted">{i.sellerName} · {i.platformName} · {i.regionName}</span>
              </span>
              <span className="font-semibold">{formatPrice(i.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        <PriceSummary subtotalCents={o.subtotalCents} feesCents={o.feesCents} totalCents={o.totalCents} note="Final price, VAT included. No hidden fees." />
      </aside>
    </div>
  )
}
