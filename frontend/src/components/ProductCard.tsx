import { Link } from 'react-router'
import { assetUrl } from '../lib/api'
import { formatPrice } from '../lib/format'
import { useAddToCart } from '../lib/useAddToCart'
import type { ProductSummary } from '../types'
import { PlatformIcon } from './Icons'
import RegionLabel from './RegionLabel'

/**
 * Eneba-style card: tall cover with a platform strip, title, coloured region, "From" price.
 * The whole card is clickable via a stretched link (::after overlay) so the Add-to-cart
 * button can sit on top without nesting a <button> inside an <a> (invalid HTML, bad for a11y).
 */
export default function ProductCard({ product }: { product: ProductSummary }) {
  const { addOffer, addedId } = useAddToCart()
  const offer = product.bestOffer
  const discount = product.discountPercent ?? 0

  return (
    <article className="group relative flex h-full flex-col border border-transparent bg-card transition hover:border-teal focus-within:border-teal">
      <div className="relative">
        <img src={assetUrl(product.imageUrl)} alt={`${product.name} cover art`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-card/85 py-1.5 text-xs font-bold">
          <PlatformIcon platform={product.platform.slug} />
          {product.platform.name}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 pb-3">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug">
          <Link to={`/product/${product.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            {product.name}
          </Link>
        </h3>
        <RegionLabel region={product.region} className="mt-1" />

        <div className="mt-auto pt-2">
          {product.minPriceCents === null ? (
            <p className="py-2 font-bold text-dim">Out of stock</p>
          ) : (
            <>
              <p className="text-sm text-dim">
                From
                {discount > 0 && (
                  <>
                    {' '}
                    <span className="line-through" aria-label={`list price ${formatPrice(product.listPriceCents)}`}>
                      {formatPrice(product.listPriceCents)}
                    </span>{' '}
                    <span className="font-bold text-green">-{discount}%</span>
                  </>
                )}
              </p>
              <p className="text-2xl font-extrabold">{formatPrice(product.minPriceCents)}</p>
            </>
          )}
        </div>

        {/* Shown on hover / keyboard focus on desktop, always on touch screens. z-10 lifts it above the stretched link. */}
        {offer && product.minPriceCents !== null && (
          <button
            type="button"
            className="btn-primary relative z-10 mt-3 w-full py-2 text-sm md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
            onClick={() => addOffer(product, { ...offer, priceCents: product.minPriceCents! })}
            aria-label={`Add ${product.name} to cart for ${formatPrice(product.minPriceCents)}`}
          >
            {addedId === offer.id ? 'Added ✓' : 'Add to cart'}
          </button>
        )}
      </div>
    </article>
  )
}
