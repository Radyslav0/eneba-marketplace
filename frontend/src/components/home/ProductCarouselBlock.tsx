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
    <section aria-labelledby={headingId} className={`full-bleed py-6 sm:py-10 ${band ? 'bg-nav' : ''}`}>
      <div className="mx-auto max-w-7xl px-4">
        <h2 id={headingId} className="mb-4 text-2xl font-extrabold sm:mb-6 sm:text-3xl">{title}</h2>
        {/* Mobile: a vertical list of row cards (first 4). sm+: native horizontal scroll with snap. */}
        <div className="flex flex-col gap-3 sm:-mx-4 sm:flex-row sm:snap-x sm:gap-5 sm:overflow-x-auto sm:px-4 sm:pb-3">
          {isPending
            ? Array.from({ length: 5 }, (_, i) => <div key={i} className="h-96 w-56 shrink-0 animate-pulse bg-card" aria-hidden />)
            : data!.items.map((p, i) => (
                <div key={p.id} className={`shrink-0 snap-start sm:w-56 ${i >= 4 ? "max-sm:hidden" : ""}`}>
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
