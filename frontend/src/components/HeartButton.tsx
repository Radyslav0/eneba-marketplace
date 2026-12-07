import { useWishlist } from '../lib/useWishlist'
import type { ProductSummary } from '../types'
import { HeartIcon } from './Icons'

/**
 * Adds/removes a product from the wishlist. The label says what the button will do ("Add … to wishlist" /
 * "Remove … from wishlist"); no aria-pressed, which would be announced on top of the changing label.
 */
export default function HeartButton({ product, className = '', iconClassName = 'h-6 w-6' }: { product: ProductSummary; className?: string; iconClassName?: string }) {
  const { has, toggle } = useWishlist()
  const saved = has(product.id)

  return (
    <button
      type="button"
      onClick={() => toggle(product)}
      aria-label={saved ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
      title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`rounded-sm transition hover:text-pink focus-visible:text-pink ${saved ? 'text-pink' : ''} ${className}`}
    >
      <HeartIcon filled={saved} className={iconClassName} />
    </button>
  )
}
