import { Link } from 'react-router'
import { assetUrl } from '../lib/api'
import { useAddToCart } from '../lib/useAddToCart'
import { useMoney } from '../lib/useMoney'
import type { ProductSummary } from '../types'
import { CartIcon, PlatformIcon } from './Icons'
import HeartButton from './HeartButton'
import RegionLabel from './RegionLabel'

/**
 * Eneba-style card: tall cover with a platform strip, title, coloured region, "From" price.
 * The whole card is clickable via a stretched link (::after overlay) so the Add-to-cart
 * button can sit on top without nesting a <button> inside an <a> (invalid HTML, bad for a11y).
 * Below 640px it becomes a horizontal list row (cover left, details right, cart icon button) like
 * Eneba's mobile cards; from sm up it is the tall grid card.
 */
export default function ProductCard({ product }: { product: ProductSummary }) {
  const { addOffer, addedId } = useAddToCart()
  const money = useMoney().format
  const offer = product.bestOffer
  const discount = product.discountPercent ?? 0

  return (
    <article className="group relative flex h-full flex-row border border-transparent bg-card sm:flex-col transition hover:border-teal focus-within:border-teal">
      <div className="relative w-28 shrink-0 self-start sm:w-auto sm:self-auto">
        <img src={assetUrl(product.imageUrl)} alt={`${product.name} cover art`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-card/85 py-1 text-[11px] font-bold sm:py-1.5 sm:text-xs">
          <PlatformIcon platform={product.platform.slug} />
          {product.platform.name}
        </div>
      </div>

      {/* z-10: above the stretched link. Over the cover on grid cards, top-right corner on mobile rows */}
      <HeartButton product={product} className="absolute right-2 top-2 z-10 p-1.5 sm:bg-card/70" iconClassName="h-5 w-5" />

      <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4 sm:pb-3">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug max-sm:pr-8">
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
                    <span className="line-through" aria-label={`list price ${money(product.listPriceCents)}`}>
                      {money(product.listPriceCents)}
                    </span>{' '}
                    <span className="font-bold text-green">-{discount}%</span>
                  </>
                )}
              </p>
              <p className="text-2xl font-extrabold">{money(product.minPriceCents)}</p>
            </>
          )}
        </div>

        {/* Shown on hover / keyboard focus on desktop, always on touch screens. z-10 lifts it above the stretched link. */}
        {offer && product.minPriceCents !== null && (
          <button
            type="button"
            className="btn-primary z-10 py-2 text-sm max-sm:absolute max-sm:bottom-3 max-sm:right-3 max-sm:px-3 sm:relative sm:mt-3 sm:w-full md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
            onClick={() => addOffer(product, { ...offer, priceCents: product.minPriceCents! })}
            aria-label={`Add ${product.name} to cart for ${money(product.minPriceCents)}`}
          >
            <span className="sm:hidden" aria-hidden>{addedId === offer.id ? '✓' : <CartIcon className="h-5 w-5" />}</span>
            <span className="hidden sm:inline">{addedId === offer.id ? 'Added ✓' : 'Add to cart'}</span>
          </button>
        )}
      </div>
    </article>
  )
}
