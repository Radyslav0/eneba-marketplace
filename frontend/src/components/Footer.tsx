import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { GlobeIcon } from './Icons'

export const COMPANY = 'PixelKey Demo Ltd.'
const ADDRESS = 'Demo g. 1, LT-01001 Vilnius, Lithuania (fictional)'
const YEAR = new Date().getFullYear()

/** Generic payment badges: plain text, deliberately no real brand logos */
const PAYMENT_BADGES = ['Credit / debit card', 'Digital wallet', 'Mobile pay', 'Bank transfer', 'Pay later', 'Store balance']

const COLUMNS: { title: string; links: { to: string; label: string }[] }[] = [
  { title: 'About', links: [{ to: '/about', label: 'About this demo' }, { to: '/about#contact', label: 'Contact us' }] },
  { title: 'Buying', links: [{ to: '/about#how-to-buy', label: 'How to buy' }, { to: '/store', label: 'All products' }, { to: '/store?sort=discount', label: 'Discounts' }] },
  { title: 'Help', links: [{ to: '/refunds', label: 'Refund policy' }, { to: '/orders', label: 'My orders' }, { to: '/account', label: 'Delete my account' }] },
  { title: 'Community', links: [{ to: '/store?sort=newest', label: 'New releases' }, { to: '/store?sort=popular', label: 'Most popular' }] },
  { title: 'Business', links: [{ to: '/about#contact', label: 'Sell with us' }, { to: '/about#contact', label: 'Advertise' }] },
  { title: 'Follow us', links: [{ to: '/about#contact', label: 'Social media (demo)' }] },
]

export default function Footer() {
  const [subscribed, setSubscribed] = useState(false)
  // Demo only: nothing is sent or stored
  const onSubscribe = (e: FormEvent) => {
    e.preventDefault()
    setSubscribed(true)
  }

  return (
    <footer className="mt-16">
      <div className="bg-white text-card">
        <ul aria-label="Accepted payment methods (simulated)" className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          {PAYMENT_BADGES.map((b) => (
            <li key={b} className="rounded border border-card/30 px-3 py-1 text-xs font-bold uppercase tracking-wide">{b}</li>
          ))}
        </ul>
      </div>
      <div className="bg-footer text-sm">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-10 sm:grid-cols-3 lg:grid-cols-6">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="mb-3 font-bold">{col.title}</h2>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}><Link to={l.to} className="text-muted hover:text-white hover:underline">{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 pb-8">
          <form onSubmit={onSubscribe} className="max-w-md flex-1">
            <label htmlFor="newsletter" className="mb-2 block font-bold">Get personalized game deals</label>
            <div className="flex">
              <input id="newsletter" type="email" required placeholder="Enter your email" className="min-w-0 flex-1 border border-white bg-transparent px-3 py-2 placeholder:text-muted focus:border-accent focus:outline-none" />
              <button className="border border-l-0 border-white px-4 font-bold hover:bg-white hover:text-card">Subscribe</button>
            </div>
            <p className="mt-2 text-muted">
              Unsubscribe anytime. See our <Link to="/privacy" className="underline hover:text-white">Privacy notice</Link>.
            </p>
            <p role="status" className="mt-1 text-accent">{subscribed && 'Thanks! This is a demo, so no emails are sent and your address is not stored.'}</p>
          </form>
          <p className="flex items-center gap-2 border border-white px-3 py-2 font-bold">
            <GlobeIcon className="h-4 w-4" /> English <span aria-hidden>|</span> EUR
          </p>
        </div>

        <div className="mx-auto max-w-7xl space-y-1 px-4 pb-8 text-muted">
          <p className="font-semibold text-white">Demo project for Eneba internship, not affiliated with Eneba.</p>
          <p>
            Copyright © {YEAR} {COMPANY} All rights reserved. {ADDRESS}.{' '}
            <Link to="/terms" className="underline hover:text-white">Terms &amp; Conditions</Link>,{' '}
            <Link to="/privacy" className="underline hover:text-white">Privacy notice</Link>,{' '}
            <Link to="/privacy#cookies" className="underline hover:text-white">Cookie settings</Link>.
          </p>
        </div>
      </div>
    </footer>
  )
}
