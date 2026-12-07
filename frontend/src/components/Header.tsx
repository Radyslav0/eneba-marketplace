import { useCallback, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../store/auth'
import { cartCount, useCart } from '../store/cart'
import CategoriesMenu from './CategoriesMenu'
import CurrencySelect from './CurrencySelect'
import { useWishlist } from '../lib/useWishlist'
import { CartIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from './Icons'
import Logo from './Logo'
import MobileMenu from './MobileMenu'
import SearchBox from './SearchBox'

/** Secondary nav: category shortcuts are plain store URLs, so they're shareable and use the same filters */
const CATEGORY_LINKS: { to: string; label: string; wide?: boolean }[] = [
  { to: '/store?sort=price_asc&type=game', label: 'Cheap games' },
  { to: '/store?type=software', label: 'Software' },
  { to: '/store?type=gift_card', label: 'Gift cards' },
  // wide: only in the desktop bar from xl (1280px) up (they are also in the Categories menu)
  { to: '/store?platform=steam', label: 'Steam', wide: true },
  { to: '/store?platform=playstation', label: 'PlayStation', wide: true },
  { to: '/store?platform=xbox', label: 'Xbox', wide: true },
  { to: '/store?platform=nintendo', label: 'Nintendo', wide: true },
]

/**
 * Desktop (md+): logo, big search, cart, account; below it the category bar with the Categories menu.
 * Mobile: hamburger, logo, then search / cart / account icons. The search icon opens a search overlay,
 * the hamburger a full-screen drawer. Both close when the route changes: they remember the location
 * key they were opened on, so no effect is needed.
 */
export default function Header() {
  const count = useCart((s) => cartCount(s.items))
  const signedIn = useAuth((s) => !!s.token)
  const wishCount = useWishlist().count
  const location = useLocation()
  const [menuAt, setMenuAt] = useState<string | null>(null)
  const [searchAt, setSearchAt] = useState<string | null>(null)
  const menuOpen = menuAt === location.key
  const searchOpen = searchAt === location.key
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  // Stable callback (the drawer's effect depends on it); focus goes back to the hamburger
  const closeMenu = useCallback(() => {
    setMenuAt(null)
    menuButtonRef.current?.focus()
  }, [])

  const cartLink = (
    <Link to="/cart" className="relative p-1 hover:text-accent" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
      <CartIcon className="h-7 w-7" />
      {count > 0 && (
        <span aria-hidden className="absolute -right-1.5 -top-1 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold text-card">
          {count}
        </span>
      )}
    </Link>
  )

  const wishlistLink = (
    <Link to="/wishlist" className="relative p-1 hover:text-accent" aria-label={`Wishlist, ${wishCount} ${wishCount === 1 ? "item" : "items"}`}>
      <HeartIcon className="h-7 w-7" />
      {wishCount > 0 && (
        <span aria-hidden className="absolute -right-1.5 -top-1 min-w-5 rounded-full bg-pink px-1 text-center text-xs font-bold text-card">
          {wishCount}
        </span>
      )}
    </Link>
  )

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-bg">
        {/* Mobile bar */}
        <div className="flex items-center gap-3 px-4 py-3 md:hidden">
          <button ref={menuButtonRef} type="button" onClick={() => setMenuAt(location.key)} aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen} className="-ml-1 p-1 hover:text-accent">
            <MenuIcon className="h-7 w-7" />
          </button>
          <Logo className="text-2xl" />
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => setSearchAt(searchOpen ? null : location.key)} aria-label={searchOpen ? 'Close search' : 'Search'} aria-expanded={searchOpen} className="p-1 hover:text-accent">
              {searchOpen ? <CloseIcon className="h-7 w-7" /> : <SearchIcon className="h-7 w-7" />}
            </button>
            {wishlistLink}
            {cartLink}
            <Link to={signedIn ? '/account' : '/login'} aria-label={signedIn ? 'My account' : 'Sign in'} className="p-1 hover:text-accent">
              <UserIcon className="h-7 w-7" />
            </Link>
          </div>
        </div>
        {searchOpen && (
          <div className="border-t border-line px-4 pb-4 pt-3 md:hidden">
            <SearchBox placeholder="Search games, cards…" autoFocus />
          </div>
        )}

        {/* Desktop bar */}
        <div className="mx-auto hidden max-w-7xl items-center gap-6 px-4 py-4 md:flex">
          <Logo />
          <div className="flex-1">
            <SearchBox />
          </div>
          <nav aria-label="Account" className="flex items-center gap-5 font-semibold">
            {wishlistLink}
            {cartLink}
            <span className="flex items-center gap-2">
              <UserIcon className="h-6 w-6" />
              {signedIn ? (
                <>
                  <NavLink to="/orders" className="hover:text-accent">Orders</NavLink>
                  <span aria-hidden className="text-muted">|</span>
                  <NavLink to="/account" className="hover:text-accent">Account</NavLink>
                </>
              ) : (
                <>
                  <Link to="/login" className="hover:text-accent">Sign in</Link>
                  <span aria-hidden className="text-muted">|</span>
                  <Link to="/register" className="hover:text-accent">Register</Link>
                </>
              )}
            </span>
          </nav>
        </div>
      </div>
      <nav aria-label="Categories" className="hidden bg-nav md:block">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-2.5 text-[15px] font-medium whitespace-nowrap">
          <CategoriesMenu />
          {CATEGORY_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className={`hover:text-accent ${l.wide ? 'hidden xl:inline' : ''}`}>{l.label}</Link>
          ))}
          <CurrencySelect compact className="ml-auto text-sm" />
          <Link to="/store?sort=discount" className="rounded-sm border border-white/30 bg-hot px-4 py-1.5 font-bold hover:brightness-110">
            Hot deals
          </Link>
        </div>
      </nav>
      <MobileMenu open={menuOpen} links={CATEGORY_LINKS} onClose={closeMenu} />
    </header>
  )
}
