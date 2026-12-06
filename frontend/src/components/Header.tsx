import { Link, NavLink } from 'react-router'
import { useAuth } from '../store/auth'
import { cartCount, useCart } from '../store/cart'
import SearchBox from './SearchBox'

const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'text-accent' : 'hover:text-accent')

export default function Header() {
  const count = useCart((s) => cartCount(s.items))
  const signedIn = useAuth((s) => !!s.token)

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-header/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
        <Link to="/" className="text-2xl font-black tracking-tight" aria-label="Eneba demo, home">
          <span className="text-accent">e</span>neba<span className="ml-1 align-top text-[10px] font-semibold text-muted">demo</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-4 text-sm font-semibold">
          <NavLink to="/store" className={navClass}>Store</NavLink>
          {signedIn && <NavLink to="/orders" className={navClass}>Orders</NavLink>}
        </nav>
        <div className="order-last w-full md:order-none md:flex md:w-auto md:flex-1 md:justify-center">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-4 text-sm font-semibold md:ml-0">
          {signedIn ? (
            <NavLink to="/account" className={navClass}>Account</NavLink>
          ) : (
            <NavLink to="/login" className={navClass}>Sign in</NavLink>
          )}
          <Link to="/cart" className="relative rounded-md px-2 py-1 text-lg hover:text-accent" aria-label={`Cart, ${count} items`}>
            <span aria-hidden>🛒</span>
            {count > 0 && (
              <span aria-hidden className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 text-xs font-bold text-header">{count}</span>
            )}
          </Link>
        </div>
      </div>
    </header>
  )
}
