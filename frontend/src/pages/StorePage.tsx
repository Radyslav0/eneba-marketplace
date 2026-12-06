import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import ProductCard from '../components/ProductCard'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import { eurosToCents } from '../lib/format'
import type { FilterOptions, ProductPage } from '../types'

const SORT_LABELS: Record<string, string> = {
  relevance: 'Best match',
  popular: 'Most popular',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  newest: 'Newest',
  discount: 'Biggest discount',
}

/** The URL is the single source of truth for filters: shareable, back-button friendly. */
export default function StorePage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''

  const filters = useQuery({ queryKey: ['filters'], queryFn: () => api<FilterOptions>('/api/filters') })
  const products = useQuery({
    queryKey: ['products', params.toString()],
    queryFn: () => api<ProductPage>(`/api/products?${params}`),
    placeholderData: keepPreviousData, // keep old results visible while filters change
  })

  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page') // any filter change resets pagination
    setParams(next)
  }

  const onPriceSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    update({
      minPrice: eurosToCents(String(data.get('min')))?.toString(),
      maxPrice: eurosToCents(String(data.get('max')))?.toString(),
    })
  }

  const centsToInput = (v: string | null) => (v ? String(Number(v) / 100) : '')
  const page = products.data?.page ?? 1

  return (
    <div className="grid gap-6 md:grid-cols-[240px_1fr]">
      <aside aria-label="Filters" className="card h-fit space-y-5 p-4">
        <h2 className="text-lg font-bold">Filters</h2>
        {filters.data && (
          <>
            {(['type', 'platform', 'region'] as const).map((key) => {
              const options = key === 'type' ? filters.data.types : key === 'platform' ? filters.data.platforms : filters.data.regions
              const label = key === 'type' ? 'Category' : key[0].toUpperCase() + key.slice(1)
              return (
                <div key={key}>
                  <label htmlFor={`f-${key}`} className="mb-1 block text-sm font-semibold text-muted">
                    {label}
                  </label>
                  <select
                    id={`f-${key}`}
                    className="input"
                    value={params.get(key) ?? ''}
                    onChange={(e) => update({ [key]: e.target.value })}
                  >
                    <option value="">All</option>
                    {options.map((o) => (
                      <option key={o.slug} value={o.slug}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              )
            })}
            <form onSubmit={onPriceSubmit} key={`${params.get('minPrice')}-${params.get('maxPrice')}`}>
              <fieldset>
                <legend className="mb-1 text-sm font-semibold text-muted">Price (EUR)</legend>
                <div className="flex gap-2">
                  <input name="min" aria-label="Minimum price in euros" inputMode="decimal" placeholder="Min" className="input" defaultValue={centsToInput(params.get('minPrice'))} />
                  <input name="max" aria-label="Maximum price in euros" inputMode="decimal" placeholder="Max" className="input" defaultValue={centsToInput(params.get('maxPrice'))} />
                </div>
                <button className="btn-secondary mt-2 w-full py-1.5 text-sm">Apply price</button>
              </fieldset>
            </form>
            <button type="button" className="text-sm text-muted underline hover:text-accent" onClick={() => setParams(q ? { q } : {})}>
              Clear filters
            </button>
          </>
        )}
      </aside>

      <section aria-labelledby="results-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 id="results-heading" className="text-2xl font-bold">
            {q ? <>Results for “{q}”</> : 'Store'}
            {products.data && <span className="ml-2 text-base font-normal text-muted">({products.data.total} products)</span>}
          </h1>
          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-sm text-muted">
              Sort by
            </label>
            <select id="sort" className="input w-auto" value={params.get('sort') ?? (q ? 'relevance' : 'popular')} onChange={(e) => update({ sort: e.target.value })}>
              {Object.entries(SORT_LABELS)
                .filter(([k]) => k !== 'relevance' || q)
                .map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {products.isPending && <Loading />}
        {products.error && <ErrorState error={products.error} />}
        {products.data?.items.length === 0 && (
          <p className="card p-6 text-center text-muted">No products match. Try a different spelling or clear the filters.</p>
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-busy={products.isFetching}>
          {products.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>

        {products.data && products.data.pages > 1 && (
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3">
            <button className="btn-secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
              Previous
            </button>
            <span className="text-sm text-muted">
              Page {page} of {products.data.pages}
            </span>
            <button className="btn-secondary" disabled={page >= products.data.pages} onClick={() => update({ page: String(page + 1) })}>
              Next
            </button>
          </nav>
        )}
      </section>
    </div>
  )
}
