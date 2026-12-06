import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useCategories } from '../lib/useCategories'
import { ChevronIcon, MenuIcon } from './Icons'

/**
 * Desktop "All products" button: opens a categories panel like Eneba's "Categories" menu
 * (disclosure pattern: button + aria-expanded; Esc or a click outside closes it, and so does navigating).
 */
export default function CategoriesMenu() {
  const { data } = useCategories()
  const location = useLocation()
  // Remember which page the menu was opened on: navigating away closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === location.key
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpenAt(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenAt(null)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const types = data?.items.filter((c) => c.kind === 'type') ?? []
  const platforms = data?.items.filter((c) => c.kind === 'platform') ?? []

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpenAt(open ? null : location.key)}
        className="flex items-center gap-2 hover:text-accent aria-expanded:text-accent"
      >
        <MenuIcon /> Categories <ChevronIcon className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={panelId} className="absolute left-0 top-full z-50 mt-2.5 grid w-[460px] grid-cols-2 gap-6 rounded-sm bg-card p-5 shadow-2xl ring-1 ring-line">
          <CategoryColumn title="Product type" items={types} />
          <CategoryColumn title="Platform" items={platforms} />
          <Link to="/store" className="link col-span-2 border-t border-line pt-3 text-sm font-bold">Browse all products ›</Link>
        </div>
      )}
    </div>
  )
}

function CategoryColumn({ title, items }: { title: string; items: { slug: string; label: string; link: string }[] }) {
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{title}</p>
      <ul className="space-y-1">
        {items.map((c) => (
          <li key={c.slug}>
            <Link to={c.link} className="block rounded-sm px-2 py-1.5 font-medium hover:bg-row hover:text-accent">{c.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
