import { Link, NavLink } from 'react-router'
import { cartCount, useCart } from '../store/cart'
import SearchBox from './SearchBox'

export default function Header() {
  const count = useCart((s) => cartCount(s.items))
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-header/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link to="/" className="text-2xl font-black tracking-tight">
          <span className="text-accent">e</span>neba<span className="ml-1 align-top text-[10px] font-semibold text-muted">demo</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm font-semibold">
          <NavLink to="/store" className={({ isActive }) => (isActive ? 'text-accent' : 'hover:text-accent')}>
            Store
          </NavLink>
        </nav>
        <div className="flex flex-1 justify-center">
          <SearchBox />
        </div>
        <Link to="/cart" className="relative rounded-md px-2 py-1 hover:text-accent" aria-label={`Cart, ${count} items`}>
          🛒
          {count > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 text-xs font-bold text-header">{count}</span>
          )}
        </Link>
      </div>
    </header>
  )
}
