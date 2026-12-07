import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { COMPANY } from '../components/Footer'

/**
 * Short policy pages for a FICTIONAL demo company. They describe how this demo actually
 * behaves (what is stored, how deletion works) rather than generic legal boilerplate.
 */
function Legal({ title, updated = '6 December 2026', children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl space-y-5 bg-card p-8 leading-relaxed [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_p]:text-muted [&_li]:text-muted [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="text-sm">
        Last updated {updated}. {COMPANY} is a fictional company. This is a demo project for an Eneba internship, not affiliated with Eneba. No real
        products are sold and no real money is charged.
      </p>
      {children}
    </article>
  )
}

export function TermsPage() {
  return (
    <Legal title="Terms of Service">
      <h2>1. The service</h2>
      <p>{COMPANY} runs a marketplace where independent sellers offer digital keys for games, gift cards and software. In this demo all products, sellers and keys are generated, and payments are simulated.</p>
      <h2>2. Your account</h2>
      <ul>
        <li>You must give a valid email address and keep your password secret.</li>
        <li>You can delete your account at any time from <Link to="/account" className="link">My account</Link>.</li>
      </ul>
      <h2>3. Prices and payment</h2>
      <p>Prices include VAT and are charged in EUR. If you choose another display currency, those amounts are approximate (ECB daily reference rate) and the EUR amount is shown before you pay. The total shown on the payment page is the final amount: there are no hidden fees. The price is fixed when your order is created.</p>
      <h2>4. Delivery</h2>
      <p>Keys are delivered instantly to your order page after successful payment. Check the region and platform before buying: region-locked keys only work in the stated region.</p>
      <h2>5. Refunds</h2>
      <p>See the <Link to="/refunds" className="link">Refund Policy</Link>.</p>
      <h2>6. Liability</h2>
      <p>The demo is provided "as is" for evaluation purposes only.</p>
    </Legal>
  )
}

export function PrivacyPage() {
  return (
    <Legal title="Privacy Policy">
      <h2>What we store</h2>
      <ul>
        <li><strong className="text-white">Account:</strong> your email, a securely hashed password (never the password itself), and when you accepted the Terms.</li>
        <li><strong className="text-white">Orders:</strong> items, prices, dates and the generated keys.</li>
        <li><strong className="text-white">Card details:</strong> not stored. Card fields are only checked for format during the simulated payment and then discarded.</li>
      </ul>
      <h2 id="cookies">Cookies and your browser</h2>
      <p>We keep your cart and your sign-in token in your browser's local storage so you stay signed in. We set no cookies at all (so there are no cookie settings to change), and fonts are self-hosted, so no third-party requests are made.</p>
      <h2>Why</h2>
      <p>Only to provide the service: sign you in, process your orders and show your order history (contract performance, GDPR Art. 6(1)(b)).</p>
      <h2>Where</h2>
      <p>Data is stored in a PostgreSQL database in the EU (Frankfurt) and processed by our hosting providers.</p>
      <h2>Your rights</h2>
      <p>You can see your data on your account and order pages and delete everything at any time via <Link to="/account" className="link">Delete account</Link>. Deletion removes your account, orders and keys immediately.</p>
    </Legal>
  )
}

export function RefundPage() {
  return (
    <Legal title="Refund Policy">
      <h2>Instant refunds for unused keys</h2>
      <p>You can request a refund within 14 days if you have not revealed the key. Once a key has been revealed or redeemed it cannot be refunded, because digital content can't be returned (EU Consumer Rights Directive, Art. 16(m)).</p>
      <h2>Faulty keys</h2>
      <p>If a key doesn't work, contact us with your order number. We'll replace the key or refund you in full.</p>
      <h2>Failed or declined payments</h2>
      <p>If a payment is declined or an item sells out during checkout, you are not charged and the order is not fulfilled.</p>
      <p className="text-sm">Demo note: refunds are described for completeness; the refund flow itself is not implemented in this demo.</p>
    </Legal>
  )
}

export function AboutPage() {
  return (
    <Legal title="About this demo">
      <p>This marketplace was built as an internship assignment to demonstrate a full-stack digital-key store in the style of eneba.com: Symfony + PostgreSQL API, React + TypeScript frontend.</p>
      <h2 id="how-to-buy">How to buy</h2>
      <ul>
        <li>Find a product with the search bar (it tolerates typos) or the store filters.</li>
        <li>Compare sellers' offers on the product page and add one to your cart.</li>
        <li>Sign in, check the final price, and pay with the test card <code className="text-accent">4242 4242 4242 4242</code>.</li>
        <li>Your keys appear on the order page right away.</li>
      </ul>
      <h2 id="contact">Contact</h2>
      <p>{COMPANY} (fictional): support@pixelkey-demo.example</p>
    </Legal>
  )
}
