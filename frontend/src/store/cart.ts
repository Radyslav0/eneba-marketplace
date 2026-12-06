import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const MAX_QTY_PER_ITEM = 10

/** Display data is cached for the cart UI only; the server recalculates prices when the order is created. */
export type CartItem = {
  offerId: number
  productSlug: string
  productName: string
  imageUrl: string
  sellerName: string
  platformName: string
  regionName: string
  unitPriceCents: number
  stock: number
  quantity: number
}

type CartState = {
  items: CartItem[]
  add: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void
  setQuantity: (offerId: number, quantity: number) => void
  remove: (offerId: number) => void
  clear: () => void
}

const clampQty = (qty: number, stock: number) => Math.max(1, Math.min(qty, stock, MAX_QTY_PER_ITEM))

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      add: (item, quantity = 1) =>
        set((s) => {
          const existing = s.items.find((i) => i.offerId === item.offerId)
          if (existing) {
            return {
              items: s.items.map((i) =>
                i.offerId === item.offerId ? { ...i, ...item, quantity: clampQty(i.quantity + quantity, item.stock) } : i,
              ),
            }
          }
          return { items: [...s.items, { ...item, quantity: clampQty(quantity, item.stock) }] }
        }),
      setQuantity: (offerId, quantity) =>
        set((s) => ({ items: s.items.map((i) => (i.offerId === offerId ? { ...i, quantity: clampQty(quantity, i.stock) } : i)) })),
      remove: (offerId) => set((s) => ({ items: s.items.filter((i) => i.offerId !== offerId) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'cart' }, // localStorage key
  ),
)

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0)
export const cartTotal = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity * i.unitPriceCents, 0)
