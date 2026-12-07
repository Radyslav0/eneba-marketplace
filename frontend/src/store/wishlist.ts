import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Same cap as the backend (WishlistController::MAX_ITEMS) */
export const WISHLIST_MAX = 48

/**
 * Guest wishlist: product IDs only, newest first, in localStorage. Prices and names are always
 * loaded fresh from the API, so a saved item never shows a stale price. On sign-in the IDs are
 * merged into the account (see WishlistSync) and this list is cleared.
 */
type GuestWishlist = {
  ids: number[]
  toggle: (id: number) => void
  clear: () => void
}

export const useGuestWishlist = create<GuestWishlist>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids].slice(0, WISHLIST_MAX) })),
      clear: () => set({ ids: [] }),
    }),
    { name: 'wishlist' },
  ),
)
