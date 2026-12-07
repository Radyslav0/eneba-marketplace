import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../store/auth'
import { useGuestWishlist } from '../store/wishlist'
import type { ProductSummary } from '../types'
import { api } from './api'

type WishlistResponse = { items: ProductSummary[] }

/** Query key includes the email so a different account in the same tab never sees cached data. */
export const wishlistKey = (email: string | null) => ['wishlist', email] as const

/**
 * One wishlist API for the whole UI. Signed in: server list (/api/me/wishlist) with optimistic
 * updates. Guest: IDs in localStorage. Components only see `has`, `toggle` and `count`.
 */
export function useWishlist() {
  const qc = useQueryClient()
  const signedIn = useAuth((s) => !!s.token)
  const email = useAuth((s) => s.email)
  const guest = useGuestWishlist()

  const server = useQuery({
    queryKey: wishlistKey(email),
    queryFn: () => api<WishlistResponse>('/api/me/wishlist'),
    enabled: signedIn,
  })

  const mutation = useMutation({
    mutationFn: ({ product, add }: { product: ProductSummary; add: boolean }) =>
      api<void>(`/api/me/wishlist/${product.id}`, { method: add ? 'PUT' : 'DELETE' }),
    // Optimistic: the heart fills immediately; rolled back if the request fails (e.g. list full)
    onMutate: async ({ product, add }) => {
      const key = wishlistKey(email)
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<WishlistResponse>(key)
      qc.setQueryData<WishlistResponse>(key, (old) => {
        const items = (old?.items ?? []).filter((p) => p.id !== product.id)
        return { items: add ? [product, ...items] : items }
      })
      return { previous }
    },
    onError: (_e, _v, ctx) => qc.setQueryData(wishlistKey(email), ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: wishlistKey(email) }),
  })

  const ids = signedIn ? (server.data?.items.map((p) => p.id) ?? []) : guest.ids

  return {
    ids,
    count: ids.length,
    has: (id: number) => ids.includes(id),
    toggle: (product: ProductSummary) =>
      signedIn ? mutation.mutate({ product, add: !ids.includes(product.id) }) : guest.toggle(product.id),
    error: mutation.error,
    /** Signed-in list with full card data (guests load theirs on the wishlist page) */
    serverItems: server.data?.items,
    serverLoading: signedIn && server.isPending,
  }
}
