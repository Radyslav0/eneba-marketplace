import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCategories } from '../lib/useCategories'
import { ChevronIcon, CloseIcon, GlobeIcon } from './Icons'
import Logo from './Logo'

/**
 * Full-screen mobile drawer (like eneba.com): categories (expandable), shortcut links, the accent
 * button and the language/currency row. Modal dialog: focus moves in, Tab stays inside, Esc closes,
 * the page behind doesn't scroll.
 */
export default function MobileMenu({ links, onClose }: { links: { to: string; label: string }[]; onClose: () => void }) {
  const { data } = useCategories()
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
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
  }, [onClose])

  const item = 'flex w-full items-center justify-between py-3.5 text-lg font-medium hover:text-accent'

  return (
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-bg md:hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-4">
        <Logo />
        <button type="button" onClick={onClose} aria-label="Close menu" className="p-1 hover:text-accent" autoFocus>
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
        <Link to="/store?sort=discount" className="mt-3 inline-block rounded-sm border border-white/30 bg-hot px-5 py-2.5 font-bold hover:brightness-110">
          Hot deals
        </Link>
        <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-lg">
          <GlobeIcon className="h-5 w-5" /> English <span aria-hidden className="text-muted">|</span> EUR
        </p>
      </nav>
    </div>
  )
}
