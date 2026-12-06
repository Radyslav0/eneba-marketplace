import { ChevronIcon } from './Icons'

/** 1 2 3 4 5 … 50 — first, last, and a window around the current page */
function pageList(page: number, pages: number): (number | '…')[] {
  const set = new Set([1, pages, page - 1, page, page + 1])
  if (page <= 4) [2, 3, 4, 5].forEach((p) => set.add(p))
  if (page >= pages - 3) [pages - 4, pages - 3, pages - 2, pages - 1].forEach((p) => set.add(p))
  const sorted = [...set].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b)
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? ['…' as const, p] : [p]))
}

export default function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null
  const arrow = 'flex h-9 w-9 items-center justify-center border-2 border-white disabled:border-white/30 disabled:text-white/30 hover:enabled:bg-white hover:enabled:text-card'
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-4 font-bold">
      <button className={arrow} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronIcon className="h-5 w-5 rotate-90" />
      </button>
      {pageList(page, pages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} aria-hidden>…</span>
        ) : (
          <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} aria-label={`Page ${p}`} className={p === page ? 'text-accent' : 'hover:text-accent'}>
            {p}
          </button>
        ),
      )}
      <button className={arrow} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronIcon className="h-5 w-5 -rotate-90" />
      </button>
    </nav>
  )
}
