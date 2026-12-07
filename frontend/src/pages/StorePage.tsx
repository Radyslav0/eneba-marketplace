import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import FilterSection, { FacetList, FilterDropdown } from '../components/FilterSection'
import { CloseIcon, SortIcon } from '../components/Icons'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import { formatMinor } from '../lib/money'
import { PRICE_PARAMS, priceParamsFromInput, shownBounds } from '../lib/priceFilter'
import { useMoney } from '../lib/useMoney'
import { useCurrency } from '../store/currency'
import type { FilterOptions, ProductPage } from '../types'

const SORT_LABELS: Record<string, string> = {
  relevance: 'Best match',
  popular: 'Most popular',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  newest: 'Newest',
  discount: 'Biggest discount',
}

/** Keys are region-locked, so a country maps to the regions whose keys can be activated there. */
const COUNTRIES = [
  { code: 'LT', name: 'Lithuania', regions: ['global', 'europe'] },
  { code: 'DE', name: 'Germany', regions: ['global', 'europe'] },
  { code: 'PL', name: 'Poland', regions: ['global', 'europe'] },
  { code: 'GB', name: 'United Kingdom', regions: ['global', 'europe'] },
  { code: 'US', name: 'United States', regions: ['global', 'north-america'] },
  { code: 'CA', name: 'Canada', regions: ['global', 'north-america'] },
]

const TAGS: { label: string | ((money: (cents: number) => string) => string); to: string }[] = [
  { label: 'Steam games', to: '/store?platform=steam&type=game' },
  { label: 'PlayStation games', to: '/store?platform=playstation&type=game' },
  { label: 'Xbox games', to: '/store?platform=xbox&type=game' },
  { label: 'Nintendo games', to: '/store?platform=nintendo&type=game' },
  { label: 'Gift cards', to: '/store?type=gift_card' },
  { label: 'Software', to: '/store?type=software' },
  // The link filters in EUR cents (canonical URL); the label shows that amount in the display currency
  { label: (money) => `Games under ${money(1000)}`, to: '/store?type=game&maxPrice=1000' },
  { label: 'Biggest discounts', to: '/store?sort=discount' },
  { label: 'New releases', to: '/store?sort=newest' },
  { label: 'Global keys', to: '/store?region=global' },
]

type ListKey = 'platform' | 'region' | 'type'

/** The URL is the single source of truth for filters: shareable, back-button friendly. */
export default function StorePage() {
  const [params, setParams] = useSearchParams()
  const { currency, format: money, conversion } = useMoney()
  const selectedCurrency = useCurrency((s) => s.currency)
  const priceCur = params.get('priceCur')
  // The typed amounts belong to the currency they were typed in. When the visitor switches currency
  // (or opens a link shared from another one), drop them: the EUR bounds are then shown converted.
  useEffect(() => {
    if (!priceCur || priceCur === selectedCurrency) return
    const next = new URLSearchParams(params)
    for (const k of ['priceCur', 'minShown', 'maxShown']) next.delete(k)
    setParams(next, { replace: true })
  }, [priceCur, selectedCurrency, params, setParams])
  const [filtersOpen, setFiltersOpen] = useState(false) // mobile only: sidebar hidden behind a toggle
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
    const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug]
    // Editing regions by hand means the country preset no longer applies
    update({ [key]: next.join(','), ...(key === 'region' ? { country: undefined } : {}) })
  }
  const setCountry = (code: string) => {
    const country = COUNTRIES.find((c) => c.code === code)
    update({ country: country?.code, region: country?.regions.join(',') })
  }

  const onPriceSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    // Filter in EUR cents (what the backend uses) + the typed amounts for display (lib/priceFilter.ts)
    update(priceParamsFromInput(String(data.get('min')), String(data.get('max')), conversion))
  }
  const minP = params.get('minPrice')
  const maxP = params.get('maxPrice')
  const shown = shownBounds((k) => params.get(k), conversion)

  const facetConfig = [
    { key: 'type' as const, label: 'Type', options: filters.data?.types ?? [] },
    { key: 'platform' as const, label: 'Platforms', options: filters.data?.platforms ?? [] },
    { key: 'region' as const, label: 'Regions', options: filters.data?.regions ?? [] },
  ]
  const hasFilters = [...params.keys()].some((k) => k !== 'sort' && k !== 'page')
  const page = products.data?.page ?? 1
  const sort = params.get('sort') ?? (q ? 'relevance' : 'popular')

  return (
    <div>
      <h1 className="mb-8 text-3xl font-extrabold leading-tight md:text-[2.6rem]">Games, gift cards, software and more | Best deals</h1>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-[280px_minmax(0,1fr)]">
        <button type="button" className="btn-primary w-full md:hidden" aria-expanded={filtersOpen} aria-controls="filter-sidebar" onClick={() => setFiltersOpen(!filtersOpen)}>
          {filtersOpen ? 'Hide filters' : 'All filters'}
        </button>
        <aside id="filter-sidebar" aria-label="Filters" className={`h-fit flex-col gap-1 md:flex ${filtersOpen ? 'flex' : 'hidden'}`}>
          <FilterSection title={`Price range (${currency})`}>
            <form onSubmit={onPriceSubmit} key={`${minP}-${maxP}-${currency}-${shown.min?.text}-${shown.max?.text}`} className="flex items-center gap-3">
              <input name="min" aria-label={`Minimum price in ${currency}`} inputMode="decimal" placeholder="From" className="input bg-nav" defaultValue={shown.min?.text ?? ''} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
              <span aria-hidden>–</span>
              <input name="max" aria-label={`Maximum price in ${currency}`} inputMode="decimal" placeholder="To" className="input bg-nav" defaultValue={shown.max?.text ?? ''} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
              <button className="sr-only">Apply price</button>
            </form>
          </FilterSection>
          <FilterSection title="Country">
            <label htmlFor="f-country" className="sr-only">Country where you will activate the key</label>
            <select id="f-country" className="input bg-nav" value={params.get('country') ?? ''} onChange={(e) => setCountry(e.target.value)}>
              <option value="">All countries</option>
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
            <p className="mt-2 text-xs text-muted">Shows only keys that can be activated there.</p>
          </FilterSection>
          <FilterSection title="Product type">
            <FacetList label="Product type" options={filters.data?.types ?? []} counts={facets?.type} selected={list('type')} onToggle={(s) => toggle('type', s)} />
          </FilterSection>
          <FilterSection title="Platforms">
            <FacetList label="Platforms" searchable limit={8} options={filters.data?.platforms ?? []} counts={facets?.platform} selected={list('platform')} onToggle={(s) => toggle('platform', s)} />
          </FilterSection>
          <FilterSection title="Regions">
            <FacetList label="Regions" searchable limit={8} options={filters.data?.regions ?? []} counts={facets?.region} selected={list('region')} onToggle={(s) => toggle('region', s)} />
          </FilterSection>
        </aside>

        <section aria-label="Results">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {q && (
              <button onClick={() => update({ q: undefined })} className="flex items-center gap-2 rounded-full bg-card px-4 py-2 font-semibold hover:bg-nav" aria-label={`Remove search ${q}`}>
                Search: {q} <CloseIcon className="h-5 w-5" />
              </button>
            )}
            {facetConfig.map(({ key, label, options }) => (
              <FilterDropdown key={key} label={label} selectedCount={list(key).length} onClear={() => update({ [key]: undefined, ...(key === 'region' ? { country: undefined } : {}) })}>
                <FacetList label={label} searchable options={options} counts={facets?.[key]} selected={list(key)} onToggle={(s) => toggle(key, s)} />
              </FilterDropdown>
            ))}
            {(minP || maxP) && (
              <button onClick={() => update(Object.fromEntries(PRICE_PARAMS.map((k) => [k, undefined])))} className="flex items-center gap-2 rounded-full bg-card px-4 py-2 font-semibold hover:bg-nav" aria-label="Remove price filter">
                Price: {formatMinor(shown.min?.minor ?? 0, currency)} – {shown.max ? formatMinor(shown.max.minor, currency) : 'any'} <CloseIcon className="h-5 w-5" />
              </button>
            )}
            {hasFilters && (
              <button className="font-semibold text-accent hover:underline" onClick={() => setParams({})}>Clear all</button>
            )}
          </div>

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
                  .map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
          </div>

          {products.isPending && <Loading />}
          {products.error && <ErrorState error={products.error} />}
          {products.data?.items.length === 0 && (
            <p className="panel p-8 text-center text-lg">No products match. Try a different spelling or clear some filters.</p>
          )}
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4 ${products.isFetching ? 'opacity-70' : ''}`} aria-busy={products.isFetching}>
            {products.data?.items.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>

          {products.data && <Pagination page={page} pages={products.data.pages} onChange={(p) => (update({ page: String(p) }), window.scrollTo(0, 0))} />}
        </section>
      </div>

      <section aria-label="More from the store" className="panel mt-12 space-y-4 p-6 leading-relaxed md:p-8">
        <h2 className="font-semibold">You might also like:</h2>
        <ul className="flex flex-wrap gap-2">
          {TAGS.map((t) => (
            <li key={t.to}>
              <Link to={t.to} className="block rounded-full bg-nav px-3 py-1 text-sm text-muted hover:text-white">{typeof t.label === 'function' ? t.label(money) : t.label}</Link>
            </li>
          ))}
        </ul>
        <h2 className="pt-4 text-2xl font-bold">Buy games, gift cards and software in one place</h2>
        <p>Games, gift cards and software keys from verified sellers, compared side by side so you always see the lowest price first. Keys are delivered instantly after payment.</p>
        <h3 className="pt-2 text-lg font-bold">Games</h3>
        <p>
          From big releases to indie gems: browse <Link to="/store?type=game&maxPrice=1000" className="text-accent hover:underline">games under {money(1000)}</Link>, explore{' '}
          <Link to="/store?platform=xbox&type=game" className="text-accent hover:underline">Xbox games</Link> and{' '}
          <Link to="/store?platform=playstation&type=game" className="text-accent hover:underline">PlayStation games</Link>, or find something for the whole family among{' '}
          <Link to="/store?platform=nintendo" className="text-accent hover:underline">Nintendo titles</Link>.
        </p>
        <h3 className="pt-2 text-lg font-bold">Gift cards and software</h3>
        <p>
          Top up your wallet with <Link to="/store?type=gift_card" className="text-accent hover:underline">gift cards</Link> for Steam, PlayStation, Xbox and Nintendo, or get{' '}
          <Link to="/store?type=software" className="text-accent hover:underline">antivirus, office and VPN software</Link> at a lower price than the official store.
        </p>
        <h3 className="pt-2 text-lg font-bold">Why buy here</h3>
        <p>Prices below the recommended retail price, rated sellers, region information on every product, and the final price shown before you pay, with no hidden fees.</p>
      </section>
    </div>
  )
}
