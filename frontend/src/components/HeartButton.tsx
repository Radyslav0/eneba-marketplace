import { useWishlist } from '../lib/useWishlist'
import type { ProductSummary } from '../types'
import { HeartIcon } from './Icons'

/** Toggle button (aria-pressed) that adds/removes a product from the wishlist. */
export default function HeartButton({ product, className = '', iconClassName = 'h-6 w-6' }: { product: ProductSummary; className?: string; iconClassName?: string }) {
  const { has, toggle } = useWishlist()
  const saved = has(product.id)

  return (
    <button
      type="button"
      onClick={() => toggle(product)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
      title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`rounded-sm transition hover:text-pink focus-visible:text-pink ${saved ? 'text-pink' : ''} ${className}`}
    >
      <HeartIcon filled={saved} className={iconClassName} />
    </button>
  )
}
