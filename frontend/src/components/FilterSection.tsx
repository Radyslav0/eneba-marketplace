import { useId, useState, type ReactNode } from 'react'
import { ChevronIcon, SearchIcon } from './Icons'

/** Collapsible sidebar section (disclosure pattern: button with aria-expanded controls the region). */
export default function FilterSection({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section className="panel px-6 py-5">
      <h2>
        <button
          type="button"
          className="flex w-full items-center justify-between text-left text-lg font-bold"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {title}
          <ChevronIcon className={`h-5 w-5 transition ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      <div id={id} hidden={!open} className="mt-4">
        {children}
      </div>
    </section>
  )
}

export function Checkbox({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[17px]">
      <span className="relative flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className="peer h-6 w-6 cursor-pointer appearance-none rounded-sm border-2 border-white checked:border-accent checked:bg-accent"
        />
        <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute inset-0 m-auto hidden h-4 w-4 text-card peer-checked:block" fill="none" stroke="currentColor" strokeWidth="3.5">
          <path d="m5 12 5 5 9-10" />
        </svg>
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-muted">{count}</span>}
    </label>
  )
}

/**
 * Checkbox list with counts, optional search box and "N more" expander.
 * Shared by the sidebar sections and the dropdown popovers above the grid.
 */
export function FacetList({ label, options, counts, selected, onToggle, searchable = false, limit }: {
  label: string
  options: { slug: string; name: string }[]
  counts?: Record<string, number>
  selected: string[]
  onToggle: (slug: string) => void
  searchable?: boolean
  limit?: number
}) {
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(false)
  const filtered = options.filter((o) => o.name.toLowerCase().includes(search.trim().toLowerCase()))
  const visible = limit && !expanded && !search ? filtered.slice(0, limit) : filtered
  const hidden = filtered.length - visible.length

  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      {searchable && (
        <div className="relative mb-3">
          <input
            type="search"
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input bg-nav pr-10"
          />
          <SearchIcon className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2" />
        </div>
      )}
      {visible.map((o) => (
        <Checkbox key={o.slug} label={o.name} count={counts?.[o.slug] ?? 0} checked={selected.includes(o.slug)} onChange={() => onToggle(o.slug)} />
      ))}
      {visible.length === 0 && <p className="py-1 text-sm text-muted">No matches</p>}
      {hidden > 0 && (
        <button type="button" className="mt-2 flex items-center gap-1 font-bold text-accent hover:underline" onClick={() => setExpanded(true)}>
          {hidden} more <ChevronIcon className="h-4 w-4" />
        </button>
      )}
    </fieldset>
  )
}

/** "Regions (2) ˅" button above the grid that opens a searchable checkbox popover. Esc / outside click closes it. */
export function FilterDropdown({ label, selectedCount, onClear, children }: { label: string; selectedCount: number; onClear: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div
      className="relative"
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold ${open ? 'bg-panel' : 'bg-card hover:bg-nav'}`}
      >
        {label}{selectedCount > 0 && ` (${selectedCount})`}
        <ChevronIcon className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={id} className="absolute left-0 top-full z-30 mt-2 w-72 bg-panel p-4 shadow-2xl">
          <div className="max-h-72 overflow-y-auto pr-1">{children}</div>
          <div className="mt-3 border-t border-line pt-3 text-center">
            <button type="button" className="font-semibold text-accent hover:underline" onClick={onClear}>Clear all</button>
          </div>
        </div>
      )}
    </div>
  )
}
