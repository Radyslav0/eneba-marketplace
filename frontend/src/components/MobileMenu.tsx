import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCategories } from '../lib/useCategories'
import { ChevronIcon, CloseIcon, GlobeIcon } from './Icons'
import Logo from './Logo'

/**
 * Mobile drawer (like eneba.com): categories (expandable), shortcut links, the accent button and
 * the language/currency row.
 *
 * Animation: the drawer stays mounted and `open` is the only state; CSS (.drawer-panel/.drawer-backdrop
 * in index.css) animates transform + opacity toward it: 400ms open, 300ms close. Because the browser
 * starts each new transition from the current computed position, tapping again mid-slide reverses
 * smoothly, and what's on screen always heads toward `open`, so the two can't drift apart.
 * `will-change` is set in the same render that flips `open` and cleared once the slide is over.
 *
 * Modal behaviour while open: Esc / X / backdrop close it, Tab is trapped, body scroll is locked,
 * and the Header returns focus to the hamburger.
 */
export default function MobileMenu({ open, links, onClose }: { open: boolean; links: { to: string; label: string }[]; onClose: () => void }) {
  const { data } = useCategories()
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // will-change only while moving. Set during render when `open` flips, so the layer exists before the
  // first frame. Cleared by a timer just past the longest slide (400ms) rather than by transitionend,
  // which may never arrive (e.g. tab hidden mid-slide). A second tap flips `open` again and restarts the
  // timer, so a reversal keeps the layer for its whole run. Skipped for reduced motion (no slide).
  const [prevOpen, setPrevOpen] = useState(open)
  const [animating, setAnimating] = useState(false)
  if (open !== prevOpen) {
    setPrevOpen(open)
    setAnimating(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }

  useEffect(() => {
    if (!animating) return
    const timer = setTimeout(() => setAnimating(false), 450)
    return () => clearTimeout(timer)
  }, [animating, open])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !panelRef.current) return
      const focusable = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const wrapTo = e.shiftKey && document.activeElement === first ? last : !e.shiftKey && document.activeElement === last ? first : null
      if (wrapTo) {
        e.preventDefault()
        wrapTo.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const item = 'flex w-full items-center justify-between py-3.5 text-lg font-medium hover:text-accent'

  return (
    <div className="md:hidden" inert={!open}>
      {/* Backdrop: tap to close (keyboard users have Esc and the X button) */}
      <div
        aria-hidden
        onClick={onClose}
        data-open={open || undefined}
        className="drawer-backdrop fixed inset-0 z-50 bg-black/60"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        data-open={open || undefined}
        data-animating={animating || undefined}
        className="drawer-panel fixed inset-y-0 left-0 z-50 flex w-[88%] max-w-sm flex-col overflow-y-auto bg-bg shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-4">
          <Logo />
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="p-1 hover:text-accent">
            <CloseIcon className="h-7 w-7" />
          </button>
        </div>
        <nav aria-label="Mobile" className="px-5 py-3">
          <button type="button" className={item} aria-expanded={categoriesOpen} onClick={() => setCategoriesOpen(!categoriesOpen)}>
            Categories <ChevronIcon className={`h-5 w-5 transition ${categoriesOpen ? 'rotate-180' : '-rotate-90'}`} />
          </button>
          {categoriesOpen && (
            <ul className="mb-2 border-l-2 border-line pl-4">
              {data?.items.map((c) => (
                <li key={`${c.kind}-${c.slug}`}>
                  <Link to={c.link} className="block py-2 text-muted hover:text-accent">{c.label}</Link>
                </li>
              ))}
              <li><Link to="/store" className="block py-2 font-semibold text-accent">All products</Link></li>
            </ul>
          )}
          {links.map((l) => (
            <Link key={l.to} to={l.to} className={item}>{l.label}</Link>
          ))}
          <Link to="/wishlist" className={item}>Wishlist</Link>
          <Link to="/store?sort=discount" className="mt-3 inline-block rounded-sm border border-white/30 bg-hot px-5 py-2.5 font-bold hover:brightness-110">
            Hot deals
          </Link>
          <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-lg">
            <GlobeIcon className="h-5 w-5" /> English <span aria-hidden className="text-muted">|</span> EUR
          </p>
        </nav>
      </div>
    </div>
  )
}
