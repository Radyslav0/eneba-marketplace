import { Link } from 'react-router'
import { assetUrl } from '../lib/api'
import type { ProductSummary } from '../types'
import Price from './Price'

export default function ProductCard({ product }: { product: ProductSummary }) {
  return (
    <Link
      to={`/product/${product.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:bg-surface-2"
    >
      <img
        src={assetUrl(product.imageUrl)}
        alt={`${product.name} cover`}
        loading="lazy"
        className="aspect-[3/4] w-full object-cover"
      />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex flex-wrap gap-1 text-[11px] font-semibold uppercase tracking-wide">
          <span className="rounded bg-header px-1.5 py-0.5 text-muted">{product.platform.name}</span>
          <span className="rounded bg-header px-1.5 py-0.5 text-muted">{product.region.name}</span>
        </div>
        <h3 className="line-clamp-2 font-semibold leading-snug group-hover:underline">{product.name}</h3>
        <div className="mt-auto">
          <Price cents={product.minPriceCents} listCents={product.listPriceCents} discount={product.discountPercent} from />
        </div>
      </div>
    </Link>
  )
}
