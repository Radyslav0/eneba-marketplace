import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { BellIcon, HeartIcon } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useWishlist } from '../lib/useWishlist'
import { useAuth } from '../store/auth'
import type { ProductSummary } from '../types'

/** /wishlist: works for guests (IDs in localStorage) and signed-in users (server list). */
export default function WishlistPage() {
  const signedIn = useAuth((s) => !!s.token)
  const { ids, serverItems, serverLoading } = useWishlist()

  // Guests: live card data for the stored IDs, kept in the order they were saved
  const guest = useQuery({
    queryKey: ['wishlist-guest', ids],
    queryFn: () => api<{ items: ProductSummary[] }>(`/api/products?ids=${ids.join(',')}&perPage=48`),
    enabled: !signedIn && ids.length > 0,
    placeholderData: (prev) => prev,
  })
  const items = signedIn
    ? (serverItems ?? [])
    : ids.map((id) => guest.data?.items.find((p) => p.id === id)).filter((p): p is ProductSummary => !!p)
  const loading = signedIn ? serverLoading : ids.length > 0 && guest.isPending

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Wishlist</h1>

      {!signedIn && (
        <p className="flex items-start gap-3">
          <BellIcon className="mt-0.5 h-7 w-7 shrink-0" />
          <span>
            Sign in to get price-drop alerts for products on your wishlist.{' '}
            <Link to="/login?next=/wishlist" className="link">Sign in</Link> or <Link to="/register" className="link">Register</Link>
          </span>
        </p>
      )}

      <p className="text-muted">Results: <span className="font-bold text-white">{loading ? '…' : items.length}</span></p>

      {loading ? (
        <div className="h-48 animate-pulse rounded-sm bg-card" aria-busy />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          {/* Bookmark ribbon with a heart, as on eneba.com */}
          <svg viewBox="0 0 72 96" className="h-28 w-20" aria-hidden>
            <path d="M0 0h72v96L36 70 0 96z" className="fill-panel" />
          </svg>
          <HeartIcon className="-mt-[5.5rem] mb-16 h-10 w-10" />
          <p className="text-xl">No products in your wishlist yet.</p>
          <p className="mt-2 text-xl font-bold">Add products to your wishlist and they will appear here.</p>
          <Link to="/store" className="btn-primary mt-6 px-6 py-3">Browse the store</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  )
}
