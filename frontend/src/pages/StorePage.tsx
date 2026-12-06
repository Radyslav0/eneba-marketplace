import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import FilterSection, { Checkbox } from '../components/FilterSection'
import { CloseIcon, SortIcon } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import { eurosToCents, formatPrice } from '../lib/format'
import type { FilterOptions, ProductPage, Ref } from '../types'

const SORT_LABELS: Record<string, string> = {
  relevance: 'Best match',
  popular: 'Most popular',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  newest: 'Newest',
  discount: 'Biggest discount',
}

type ListKey = 'platform' | 'region' | 'type'

/** The URL is the single source of truth for filters: shareable, back-button friendly. */
export default function StorePage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const list = (key: ListKey) => params.get(key)?.split(',').filter(Boolean) ?? []

  const filters = useQuery({ queryKey: ['filters'], queryFn: () => api<FilterOptions>('/api/filters') })
  const products = useQuery({
    queryKey: ['products', params.toString()],
    queryFn: () => api<ProductPage>(`/api/products?${params}`),
    placeholderData: keepPreviousData, // keep old results visible while filters change
  })
  const facets = products.data?.facets

  const update = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page') // any filter change resets pagination
    setParams(next)
  }
  const toggle = (key: ListKey, slug: string) => {
    const current = list(key)
    update({ [key]: (current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug]).join(',') })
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

  // Active-filter chips
  const nameOf = (options: Ref[] | undefined, slug: string) => options?.find((o) => o.slug === slug)?.name ?? slug
  const chips: { label: string; remove: () => void }[] = []
  if (q) chips.push({ label: `Search: ${q}`, remove: () => update({ q: undefined }) })
  for (const [key, label, options] of [
    ['type', 'Type', filters.data?.types],
    ['platform', 'Platform', filters.data?.platforms],
    ['region', 'Region', filters.data?.regions],
  ] as const) {
    for (const slug of list(key)) chips.push({ label: `${label}: ${nameOf(options, slug)}`, remove: () => toggle(key, slug) })
  }
  const minP = params.get('minPrice')
  const maxP = params.get('maxPrice')
  if (minP || maxP) {
    chips.push({
      label: `Price: ${minP ? formatPrice(Number(minP)) : '€0'} – ${maxP ? formatPrice(Number(maxP)) : 'any'}`,
      remove: () => update({ minPrice: undefined, maxPrice: undefined }),
    })
  }

  const page = products.data?.page ?? 1
  const sort = params.get('sort') ?? (q ? 'relevance' : 'popular')

  return (
    <div>
      <h1 className="mb-8 text-3xl font-extrabold leading-tight md:text-[2.6rem]">Games, gift cards, software and more | Best deals</h1>

      <div className="grid gap-8 md:grid-cols-[280px_1fr]">
        <aside aria-label="Filters" className="flex h-fit flex-col gap-1">
          <FilterSection title="Price range (EUR)">
            <form onSubmit={onPriceSubmit} key={`${minP}-${maxP}`} className="flex items-center gap-3">
              <input name="min" aria-label="Minimum price in euros" inputMode="decimal" placeholder="From" className="input bg-bg" defaultValue={centsToInput(minP)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
              <span aria-hidden>–</span>
              <input name="max" aria-label="Maximum price in euros" inputMode="decimal" placeholder="To" className="input bg-bg" defaultValue={centsToInput(maxP)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
              <button className="sr-only">Apply price</button>
            </form>
          </FilterSection>
          <FilterSection title="Region">
            <label htmlFor="f-region" className="sr-only">Region</label>
            <select id="f-region" className="input bg-bg" value={list('region')[0] ?? ''} onChange={(e) => update({ region: e.target.value })}>
              <option value="">All regions</option>
              {filters.data?.regions.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name} ({facets?.region[r.slug] ?? 0})
                </option>
              ))}
            </select>
          </FilterSection>
          <FilterSection title="Product type">
            <fieldset>
              <legend className="sr-only">Product type</legend>
              {filters.data?.types.map((t) => (
                <Checkbox key={t.slug} label={t.name} count={facets?.type[t.slug] ?? 0} checked={list('type').includes(t.slug)} onChange={() => toggle('type', t.slug)} />
              ))}
            </fieldset>
          </FilterSection>
          <FilterSection title="Platforms">
            <fieldset>
              <legend className="sr-only">Platforms</legend>
              {filters.data?.platforms.map((p) => (
                <Checkbox key={p.slug} label={p.name} count={facets?.platform[p.slug] ?? 0} checked={list('platform').includes(p.slug)} onChange={() => toggle('platform', p.slug)} />
              ))}
            </fieldset>
          </FilterSection>
        </aside>

        <section aria-label="Results">
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-3">
              {chips.map((c) => (
                <button key={c.label} onClick={c.remove} className="flex items-center gap-2 rounded-full bg-card px-4 py-2 font-semibold hover:bg-nav" aria-label={`Remove filter ${c.label}`}>
                  {c.label}
                  <CloseIcon className="h-5 w-5" />
                </button>
              ))}
              <button className="font-semibold text-accent hover:underline" onClick={() => setParams({})}>
                Clear all
              </button>
            </div>
          )}

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold" role="status">
              Results: <strong>{products.data?.total ?? '…'}</strong>
            </p>
            <div className="flex items-center gap-2 font-bold">
              <SortIcon className="h-6 w-6" />
              <label htmlFor="sort" className="sr-only">Sort by</label>
              <select id="sort" className="cursor-pointer bg-transparent font-bold focus:outline-none [&>option]:bg-card" value={sort} onChange={(e) => update({ sort: e.target.value })}>
                {Object.entries(SORT_LABELS)
                  .filter(([k]) => k !== 'relevance' || q)
                  .map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
              </select>
            </div>
          </div>

          {products.isPending && <Loading />}
          {products.error && <ErrorState error={products.error} />}
          {products.data?.items.length === 0 && (
            <p className="panel p-8 text-center text-lg">No products match. Try a different spelling or clear some filters.</p>
          )}
          <div className={`grid grid-cols-2 gap-6 lg:grid-cols-3 xl:grid-cols-4 ${products.isFetching ? 'opacity-70' : ''}`} aria-busy={products.isFetching}>
            {products.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>

          {products.data && products.data.pages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4">
              <button className="btn-outline" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</button>
              <span>Page {page} of {products.data.pages}</span>
              <button className="btn-outline" disabled={page >= products.data.pages} onClick={() => update({ page: String(page + 1) })}>Next</button>
            </nav>
          )}
        </section>
      </div>
    </div>
  )
}
