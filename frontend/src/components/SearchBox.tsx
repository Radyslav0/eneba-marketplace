import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { api, assetUrl } from '../lib/api'
import { formatPrice } from '../lib/format'
import type { ProductSummary } from '../types'

type Suggest = { query: string; items: ProductSummary[]; total: number }

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/**
 * Header search with autocomplete. Implements the ARIA combobox pattern:
 * ↑/↓ moves through suggestions, Enter opens one (or searches), Esc closes.
 * Typo tolerance lives in the backend (pg_trgm), so "witchwod" still finds "Witchwood".
 */
export default function SearchBox() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const urlQ = location.pathname === '/store' ? (params.get('q') ?? '') : ''

  const [text, setText] = useState(urlQ)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  // Keep the box in sync when the URL changes (e.g. back button on the results page)
  useEffect(() => setText(urlQ), [urlQ])

  const debounced = useDebounced(text.trim(), 200)
  const { data, isFetching } = useQuery({
    queryKey: ['suggest', debounced],
    queryFn: () => api<Suggest>(`/api/search/suggest?q=${encodeURIComponent(debounced)}`),
    enabled: debounced.length >= 2,
    staleTime: 5 * 60_000,
  })
  const items = debounced.length >= 2 ? (data?.items ?? []) : []
  // Options = suggestions + a final "see all results" row
  const optionCount = items.length + (text.trim() ? 1 : 0)
  const showList = open && text.trim().length >= 2

  const go = (path: string) => {
    setOpen(false)
    setActive(-1)
    navigate(path)
  }
  const submitSearch = () => text.trim() && go(`/store?q=${encodeURIComponent(text.trim())}`)
  const choose = (index: number) => (index < items.length ? go(`/product/${items[index].slug}`) : submitSearch())

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => (optionCount ? (a + 1) % optionCount : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (optionCount ? (a - 1 + optionCount) % optionCount : -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (showList && active >= 0) choose(active)
      else submitSearch()
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div
      ref={rootRef}
      className="relative w-full max-w-xl"
      onBlur={(e) => !rootRef.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <form role="search" onSubmit={(e) => (e.preventDefault(), submitSearch())}>
        <label htmlFor="site-search" className="sr-only">
          Search games, gift cards and software
        </label>
        <input
          id="site-search"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder="Search games, gift cards, software…"
          className="input rounded-full pl-10"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <span aria-hidden className="pointer-events-none absolute left-3.5 top-2 text-muted">⌕</span>
      </form>

      {showList && (
        <ul id={listId} role="listbox" aria-label="Search suggestions" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-lg border border-line bg-surface shadow-2xl">
          {items.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={active === i}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${active === i ? 'bg-surface-2' : 'hover:bg-surface-2'}`}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the input
              onClick={() => choose(i)}
              onMouseEnter={() => setActive(i)}
            >
              <img src={assetUrl(p.imageUrl)} alt="" className="h-12 w-9 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-xs text-muted">
                  {p.platform.name} · {p.region.name}
                </p>
              </div>
              <span className="text-sm font-bold">{p.minPriceCents !== null ? formatPrice(p.minPriceCents) : 'Out of stock'}</span>
            </li>
          ))}
          {items.length === 0 && !isFetching && debounced === text.trim() && (
            <li className="px-3 py-2 text-sm text-muted">No close matches</li>
          )}
          <li
            id={`${listId}-${items.length}`}
            role="option"
            aria-selected={active === items.length}
            className={`cursor-pointer border-t border-line px-3 py-2 text-sm font-semibold text-accent ${active === items.length ? 'bg-surface-2' : 'hover:bg-surface-2'}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={submitSearch}
            onMouseEnter={() => setActive(items.length)}
          >
            See all results for “{text.trim()}”
          </li>
        </ul>
      )}
    </div>
  )
}
