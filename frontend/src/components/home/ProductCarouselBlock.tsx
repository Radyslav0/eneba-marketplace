import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import { Link } from 'react-router'
import { api } from '../../lib/api'
import type { ProductSummary } from '../../types'
import ProductCard from '../ProductCard'

/** Product row on a full-width band; `band` alternates the darker background like eneba.com. */
export default function ProductCarouselBlock({ title, endpoint, band = false }: { title: string | null; endpoint: string; band?: boolean }) {
  const headingId = useId()
  const { data, isPending } = useQuery({
    queryKey: ['home', endpoint],
    queryFn: () => api<{ items: ProductSummary[]; link?: string }>(endpoint),
  })
  if (!isPending && !data?.items.length) return null

  return (
    <section aria-labelledby={headingId} className={`full-bleed py-10 ${band ? 'bg-nav' : ''}`}>
      <div className="mx-auto max-w-7xl px-4">
        <h2 id={headingId} className="mb-6 text-3xl font-extrabold">{title}</h2>
        {/* Native horizontal scroll with snap: works with touch, trackpad and Tab focus */}
        <div className="-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-3">
          {isPending
            ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-96 w-56 shrink-0 animate-pulse bg-card" aria-hidden />)
            : data!.items.map((p) => (
                <div key={p.id} className="w-44 shrink-0 snap-start sm:w-56">
                  <ProductCard product={p} />
                </div>
              ))}
        </div>
        {data?.link && (
          <div className="mt-6 text-center">
            <Link to={data.link} className="btn-outline min-w-48">See all</Link>
          </div>
        )}
      </div>
    </section>
  )
}
