import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { api } from '../lib/api'
import { wishlistKey } from '../lib/useWishlist'
import { useAuth } from '../store/auth'
import { useGuestWishlist } from '../store/wishlist'
import type { ProductSummary } from '../types'

/**
 * After sign-in (or sign-up + sign-in), moves the guest wishlist into the account:
 * one POST /api/me/wishlist/merge, then the local list is cleared. Renders nothing.
 */
export default function WishlistSync() {
  const qc = useQueryClient()
  const token = useAuth((s) => s.token)
  const email = useAuth((s) => s.email)
  const guestIds = useGuestWishlist((s) => s.ids)
  const clearGuest = useGuestWishlist((s) => s.clear)
  const inFlight = useRef(false) // StrictMode runs effects twice in dev

  useEffect(() => {
    if (!token || guestIds.length === 0 || inFlight.current) return
    inFlight.current = true
    api<{ items: ProductSummary[] }>('/api/me/wishlist/merge', { method: 'POST', body: JSON.stringify({ productIds: guestIds }) })
      .then((res) => {
        qc.setQueryData(wishlistKey(email), res)
        clearGuest()
      })
      .catch(() => {}) // keep the guest list; it is retried on the next sign-in
      .finally(() => (inFlight.current = false))
  }, [token, email, guestIds, qc, clearGuest])

  return null
}
