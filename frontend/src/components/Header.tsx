import { Link, NavLink } from 'react-router'
import { useAuth } from '../store/auth'
import { cartCount, useCart } from '../store/cart'
import { CartIcon, MenuIcon, UserIcon } from './Icons'
import SearchBox from './SearchBox'

/** Secondary nav: category shortcuts are plain store URLs, so they're shareable and use the same filters */
const CATEGORY_LINKS = [
  { to: '/store?sort=price_asc&type=game', label: 'Cheap games' },
  { to: '/store?type=software', label: 'Software' },
  { to: '/store?type=gift_card', label: 'Gift cards' },
  { to: '/store?platform=steam', label: 'Steam' },
  { to: '/store?platform=playstation', label: 'PlayStation' },
  { to: '/store?platform=xbox', label: 'Xbox' },
  { to: '/store?platform=nintendo', label: 'Nintendo' },
]

export default function Header() {
  const count = useCart((s) => cartCount(s.items))
  const signedIn = useAuth((s) => !!s.token)

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-bg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <Link to="/" className="flex items-baseline gap-1 text-3xl font-extrabold tracking-tight" aria-label="Eneba demo, homepage">
            <span>eneba</span>
            <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-card">demo</span>
          </Link>
          <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1">
            <SearchBox />
          </div>
          <nav aria-label="Account" className="ml-auto flex items-center gap-5 font-semibold lg:ml-0">
            <Link to="/cart" className="relative p-1 hover:text-accent" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
              <CartIcon className="h-7 w-7" />
              {count > 0 && (
                <span aria-hidden className="absolute -right-1.5 -top-1 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold text-card">
                  {count}
                </span>
              )}
            </Link>
            {signedIn ? (
              <span className="flex items-center gap-2">
                <UserIcon className="h-6 w-6" />
                <NavLink to="/orders" className="hidden hover:text-accent sm:inline">Orders</NavLink>
                <span aria-hidden className="hidden text-muted sm:inline">|</span>
                <NavLink to="/account" className="hover:text-accent">Account</NavLink>
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <UserIcon className="h-6 w-6" />
                <Link to="/login" className="hover:text-accent">Sign in</Link>
                <span aria-hidden className="hidden text-muted sm:inline">|</span>
                <Link to="/register" className="hidden hover:text-accent sm:inline">Register</Link>
              </span>
            )}
          </nav>
        </div>
      </div>
      <nav aria-label="Categories" className="bg-nav">
        <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 py-2.5 text-[15px] font-medium whitespace-nowrap">
          <Link to="/store" className="flex items-center gap-2 hover:text-accent">
            <MenuIcon /> All products
          </Link>
          {CATEGORY_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-accent">{l.label}</Link>
          ))}
          <Link to="/store?sort=discount" className="ml-auto rounded-sm border border-white/30 bg-hot px-4 py-1.5 font-bold hover:brightness-110">
            Hot deals
          </Link>
        </div>
      </nav>
    </header>
  )
}
