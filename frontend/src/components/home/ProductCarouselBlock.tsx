import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api'
import type { ProductSummary } from '../../types'
import ProductCard from '../ProductCard'

export default function ProductCarouselBlock({ title, endpoint }: { title: string | null; endpoint: string }) {
  const headingId = useId()
  const { data, isPending } = useQuery({
    queryKey: ['home', endpoint],
    queryFn: () => api<{ items: ProductSummary[]; link?: string }>(endpoint),
  })
  if (!isPending && !data?.items.length) return null

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-end justify-between">
        <h2 id={headingId} className="text-2xl font-bold">
          {title}
        </h2>
        {data?.link && (
          <Link to={data.link} className="text-sm font-semibold text-accent hover:underline">
            View all
          </Link>
        )}
      </div>
      {/* Native horizontal scroll with snap: works with touch, trackpad and Tab focus */}
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-3">
        {isPending
          ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-80 w-44 shrink-0 animate-pulse rounded-lg bg-surface" aria-hidden />)
          : data!.items.map((p) => (
              <div key={p.id} className="w-44 shrink-0 snap-start sm:w-52">
                <ProductCard product={p} />
              </div>
            ))}
      </div>
    </section>
  )
}
