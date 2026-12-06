import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Price from '../components/Price'
import { ErrorState, Loading } from '../components/Status'
import { ApiError, api, assetUrl } from '../lib/api'
import { formatPrice } from '../lib/format'
import { useCart } from '../store/cart'
import type { Offer, ProductDetail } from '../types'

export default function ProductPage() {
  const { slug = '' } = useParams()
  const { data: product, isPending, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`),
  })
  const add = useCart((s) => s.add)
  const [addedOfferId, setAddedOfferId] = useState<number | null>(null)

  if (isPending) return <Loading />
  if (error instanceof ApiError && error.status === 404)
    return (
      <p className="card p-6">
        Product not found. <Link to="/store" className="text-accent underline">Back to the store</Link>
      </p>
    )
  if (error) return <ErrorState error={error} />

  const addToCart = (offer: Offer) => {
    add({
      offerId: offer.id,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: product.imageUrl,
      sellerName: offer.seller.name,
      platformName: product.platform.name,
      regionName: product.region.name,
      unitPriceCents: offer.priceCents,
      stock: offer.stock,
    })
    setAddedOfferId(offer.id)
  }

  const best = product.offers.find((o) => o.stock > 0)

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/" className="hover:text-accent">Home</Link> / <Link to="/store" className="hover:text-accent">Store</Link> /{' '}
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
        <img src={assetUrl(product.imageUrl)} alt={`${product.name} cover`} className="w-full rounded-lg" />
        <div className="space-y-4">
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <dl className="flex flex-wrap gap-2 text-sm">
            {[
              ['Platform', product.platform.name],
              ['Region', product.region.name],
              ['Type', { game: 'Game', gift_card: 'Gift card', software: 'Software' }[product.type]],
              ['Delivery', 'Instant digital key'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-md bg-surface px-3 py-1.5">
                <dt className="inline text-muted">{k}: </dt>
                <dd className="inline font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-prose leading-relaxed text-muted">{product.description}</p>

          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm text-muted">Best price{best && ` · sold by ${best.seller.name}`}</p>
              <Price cents={best?.priceCents ?? null} listCents={product.listPriceCents} discount={product.discountPercent} size="lg" />
            </div>
            {best && (
              <button className="btn-primary px-8" onClick={() => addToCart(best)}>
                {addedOfferId === best.id ? 'Added ✓' : 'Add to cart'}
              </button>
            )}
          </div>
          {addedOfferId && (
            <p role="status" className="text-sm text-success">
              Added to cart. <Link to="/cart" className="underline">Go to cart</Link>
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="mb-3 text-xl font-bold">
          Compare {product.offers.length} offers
        </h2>
        <ul className="space-y-2">
          {product.offers.map((offer, i) => (
            <li key={offer.id} className={`card flex flex-wrap items-center gap-4 p-4 ${i === 0 && offer.stock > 0 ? 'ring-2 ring-accent' : ''}`}>
              <div className="min-w-40 flex-1">
                <p className="font-semibold">
                  {offer.seller.name}
                  {i === 0 && offer.stock > 0 && <span className="ml-2 rounded bg-accent px-1.5 text-xs font-bold text-header">Best price</span>}
                </p>
                <p className="text-sm text-muted">
                  ★ {offer.seller.rating.toFixed(1)} · {offer.seller.salesCount.toLocaleString('en')} sales
                </p>
              </div>
              <p className="text-sm text-muted">{offer.stock > 0 ? `${offer.stock} in stock` : 'Out of stock'}</p>
              <p className="w-24 text-right text-lg font-bold">{formatPrice(offer.priceCents)}</p>
              <button
                className="btn-secondary"
                disabled={offer.stock === 0}
                onClick={() => addToCart(offer)}
                aria-label={`Add ${product.name} from ${offer.seller.name} for ${formatPrice(offer.priceCents)} to cart`}
              >
                {addedOfferId === offer.id ? 'Added ✓' : 'Add to cart'}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
