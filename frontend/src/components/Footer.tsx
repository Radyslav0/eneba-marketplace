import { Link } from 'react-router'

export const COMPANY = 'PixelKey Demo Ltd.'
const YEAR = new Date().getFullYear()

const COLUMNS: { title: string; links: { to: string; label: string }[] }[] = [
  { title: 'About', links: [{ to: '/about', label: 'About this demo' }, { to: '/about#contact', label: 'Contact us' }] },
  { title: 'Buying', links: [{ to: '/about#how-to-buy', label: 'How to buy' }, { to: '/store', label: 'All products' }, { to: '/store?sort=discount', label: 'Discounts' }] },
  { title: 'Help', links: [{ to: '/refunds', label: 'Refund policy' }, { to: '/orders', label: 'My orders' }, { to: '/account', label: 'Delete my account' }] },
  { title: 'Legal', links: [{ to: '/terms', label: 'Terms of Service' }, { to: '/privacy', label: 'Privacy Policy' }, { to: '/refunds', label: 'Refund Policy' }] },
]

export default function Footer() {
  return (
    <footer className="mt-16">
      {/* Light strip, like the payment-methods row on eneba.com */}
      <div className="bg-white text-card">
        <p className="mx-auto max-w-7xl px-4 py-3 text-sm font-semibold">
          Simulated checkout · No real money is ever charged · Instant digital delivery · Prices in EUR, no hidden fees
        </p>
      </div>
      <div className="bg-footer text-sm">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="mb-3 font-bold">{col.title}</h2>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-muted hover:text-white hover:underline">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mx-auto max-w-7xl space-y-2 border-t border-white/10 px-4 py-6 text-muted">
          <p className="font-semibold text-white">Demo project for Eneba internship, not affiliated with Eneba.</p>
          <p>
            © {YEAR} {COMPANY}, a fictional company for demonstration only. All game titles and covers are
            fictional placeholders. <Link to="/terms" className="underline hover:text-white">Terms</Link>,{' '}
            <Link to="/privacy" className="underline hover:text-white">Privacy</Link>,{' '}
            <Link to="/refunds" className="underline hover:text-white">Refund Policy</Link>.
          </p>
        </div>
      </div>
    </footer>
  )
}
