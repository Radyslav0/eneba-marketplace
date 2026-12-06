import { useState } from 'react'
import { useCart } from '../store/cart'
import type { ProductSummary } from '../types'

type OfferLike = { id: number; priceCents: number; stock: number; sellerName: string }

/** Adds one offer of a product to the cart and exposes a short-lived "added" flag for button feedback. */
export function useAddToCart() {
  const add = useCart((s) => s.add)
  const [addedId, setAddedId] = useState<number | null>(null)

  const addOffer = (product: ProductSummary, offer: OfferLike) => {
    add({
      offerId: offer.id,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: product.imageUrl,
      sellerName: offer.sellerName,
      platformName: product.platform.name,
      regionName: product.region.name,
      unitPriceCents: offer.priceCents,
      stock: offer.stock,
    })
    setAddedId(offer.id)
    setTimeout(() => setAddedId((id) => (id === offer.id ? null : id)), 2000)
  }

  return { addOffer, addedId }
}
