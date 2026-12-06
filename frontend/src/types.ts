// API contract types (mirror the JSON returned by the Symfony API). Money is always integer cents.
export type Ref = { slug: string; name: string }

export type ProductSummary = {
  id: number
  slug: string
  name: string
  type: 'game' | 'gift_card' | 'software'
  imageUrl: string
  platform: Ref
  region: Ref
  currency: 'EUR'
  listPriceCents: number
  minPriceCents: number | null
  offerCount: number
  discountPercent: number | null
  /** Cheapest in-stock offer, so a card can add to cart directly */
  bestOffer: { id: number; stock: number; sellerName: string } | null
}

export type Offer = {
  id: number
  priceCents: number
  currency: 'EUR'
  stock: number
  seller: { id: number; name: string; rating: number; salesCount: number }
}

export type ProductDetail = ProductSummary & { description: string; releasedAt: string; offers: Offer[] }

export type Facets = Record<'platform' | 'region' | 'type', Record<string, number>>

export type ProductPage = { items: ProductSummary[]; total: number; page: number; perPage: number; pages: number; facets: Facets }

export type FilterOptions = {
  platforms: Ref[]
  regions: Ref[]
  types: Ref[]
  priceRange: { minCents: number; maxCents: number; currency: 'EUR' }
  sorts: string[]
}

export type HomeBlock = { id: string; type: 'banner' | 'product_carousel' | string; title: string | null; endpoint: string }

export type Banner = { id: number; title: string; subtitle: string; ctaLabel: string; link: string; imageUrl: string }

export type OrderItem = {
  id: number
  productName: string
  productSlug: string
  sellerName: string
  platformName: string
  regionName: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
  keys: string[]
}

export type Order = {
  id: number
  status: 'pending' | 'paid' | 'failed' | 'expired'
  /** Pending orders only: payment deadline (30 minutes after creation) */
  expiresAt: string | null
  currency: 'EUR'
  subtotalCents: number
  feesCents: number
  totalCents: number
  createdAt: string
  paidAt: string | null
  items: OrderItem[]
}
