import { useQuery } from '@tanstack/react-query'
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CartIcon, CheckBadgeIcon, GlobeIcon, KeyIcon, PlatformIcon, RefundIcon, ShieldIcon, StarIcon } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import HeartButton from '../components/HeartButton'
import RegionLabel from '../components/RegionLabel'
import { ErrorState, Loading } from '../components/Status'
import { api, assetUrl } from '../lib/api'
import { formatPrice } from '../lib/format'
import { useMoney } from '../lib/useMoney'
import { useAddToCart } from '../lib/useAddToCart'
import type { Offer, ProductDetail, ProductPage as ProductList } from '../types'

const TYPE_NAMES = { game: 'Game', gift_card: 'Gift card', software: 'Software' } as const
const ratingWord = (r: number) => (r >= 4.8 ? 'Excellent' : r >= 4.5 ? 'Great' : 'Good')

export default function ProductPage() {
  const { format: money, converted } = useMoney()
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const { addOffer, addedId } = useAddToCart()
  const { data: product, isPending, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`),
  })
  const related = useQuery({
    queryKey: ['related', product?.platform.slug],
    queryFn: () => api<ProductList>(`/api/products?platform=${product!.platform.slug}&perPage=6`),
    enabled: !!product,
  })

  if (isPending) return <Loading />
  if (error) return <ErrorState error={error} notFoundText="This product doesn't exist or was removed." />

  const inStock = product.offers.filter((o) => o.stock > 0)
  const best = inStock[0]
  const others = product.offers.filter((o) => o !== best)
  const add = (o: Offer) => addOffer(product, { id: o.id, priceCents: o.priceCents, stock: o.stock, sellerName: o.seller.name })
  const buy = (o: Offer) => (add(o), navigate('/cart'))
  const isGlobal = product.region.slug === 'global'

  return (
    <div className="space-y-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-2">
          <li><Link to="/" className="hover:text-white">Home</Link> ›</li>
          <li><Link to="/store" className="hover:text-white">Store</Link> ›</li>
          <li><Link to={`/store?type=${product.type}`} className="hover:text-white">{TYPE_NAMES[product.type]}s</Link> ›</li>
          <li aria-current="page" className="text-white">{product.name}</li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: cover + title + key facts */}
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[220px_minmax(0,1fr)]">
            <img src={assetUrl(product.imageUrl)} alt={`${product.name} cover art`} className="w-full max-w-[220px]" />
            <div>
              <span className="inline-block rounded-full border border-teal px-3 py-0.5 text-sm font-bold text-teal">Instant delivery</span>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight">{product.name}</h1>
              <RegionLabel region={product.region} className="mt-1" />

              <dl className="mt-6 grid grid-cols-1 gap-6 border-b border-line pb-6 md:grid-cols-2">
                <Fact icon={<GlobeIcon className="h-8 w-8 text-pink" />} title={product.region.name}>
                  {isGlobal ? 'Can be activated in any country.' : `Can only be activated in ${product.region.name}. Check your account region before buying.`}
                </Fact>
                <Fact icon={<PlatformIcon platform={product.platform.slug} className="h-8 w-8 text-teal" />} title={product.platform.name}>
                  Activate on {product.platform.name}. <a href="#product-info" className="link">See the activation guide</a>
                </Fact>
                <Fact icon={<KeyIcon className="h-8 w-8" />} title="Activation key">
                  This is a digital product (CD key). <span className="text-teal">Delivered instantly after payment.</span>
                </Fact>
                <Fact icon={<RefundIcon className="h-8 w-8" />} title="Refunds">
                  Unrevealed keys can be refunded within 14 days. <Link to="/refunds" className="link">Refund Policy</Link>
                </Fact>
              </dl>
              <p className="mt-4 text-sm text-muted">Works on: <span className="font-semibold text-white">{product.platform.name}</span></p>
            </div>
          </div>
        </div>

        {/* Right: price block */}
        <aside aria-label="Price" className="space-y-1 lg:row-span-2">
          <div className="panel p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">Best offer</p>
            {best ? (
              <>
                <p className="mt-1 text-4xl font-extrabold">{money(best.priceCents)}</p>
                {(product.discountPercent ?? 0) > 0 && (
                  <p className="text-sm">
                    <span className="line-through">{money(product.listPriceCents)}</span>{' '}
                    <span className="font-bold text-green">-{product.discountPercent}% off list price</span>
                  </p>
                )}
                <p className="mt-1 text-sm text-muted">Final price · VAT included · no hidden fees</p>
                {converted && <p className="text-sm text-muted">Charged in EUR: <span className="font-semibold text-white">{formatPrice(best.priceCents)}</span></p>}
                <p className="mt-1 text-sm text-muted">Sold by <span className="font-semibold text-white">{best.seller.name}</span></p>
                <div className="mt-5 flex gap-2">
                  <button className="btn-primary flex-1 py-3 text-lg" onClick={() => buy(best)}>Buy now</button>
                  <button className="btn-outline px-3" onClick={() => add(best)} aria-label={`Add ${product.name} to cart`}>
                    {addedId === best.id ? '✓' : <CartIcon className="h-6 w-6" />}
                  </button>
                  <HeartButton product={product} className="btn-outline px-3" />
                </div>
                {addedId === best.id && (
                  <p role="status" className="mt-2 text-sm font-semibold text-accent">
                    Added to cart. <Link to="/cart" className="underline">View cart</Link>
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-xl font-bold">Out of stock</p>
            )}
          </div>
          {inStock.length > 1 && (
            <a href="#offers" className="panel block p-4 text-center font-semibold text-accent hover:underline">
              + {inStock.length - 1} more {inStock.length - 1 === 1 ? 'offer' : 'offers'} from {money(inStock[1].priceCents)}
            </a>
          )}
          <div className="panel space-y-3 p-6 text-sm">
            <p className="flex items-center gap-2 font-bold"><ShieldIcon className="h-6 w-6 text-teal" /> Secure checkout guaranteed</p>
            <p className="text-muted">Simulated payment: no real money is charged. Card details are never stored.</p>
          </div>
        </aside>

        {/* Offers */}
        <section id="offers" aria-labelledby="offers-heading" className="scroll-mt-32 space-y-8">
          {best && (
            <div>
              <h2 id="offers-heading" className="mb-3 text-xl font-bold">Recommended offer</h2>
              <OfferRow offer={best} lowest onBuy={buy} />
            </div>
          )}
          {others.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl font-bold"><span className="text-teal">{others.length}</span> other {others.length === 1 ? 'offer' : 'offers'}</h2>
              <ul className="space-y-2">
                {others.map((o) => <li key={o.id}><OfferRow offer={o} onBuy={buy} /></li>)}
              </ul>
            </div>
          )}
        </section>
      </div>

      {related.data && related.data.items.filter((p) => p.id !== product.id).length > 0 && (
        <section aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-4 text-xl font-bold">Players also viewed</h2>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {related.data.items.filter((p) => p.id !== product.id).slice(0, 5).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <section id="product-info" aria-labelledby="info-heading" className="scroll-mt-32 lg:max-w-[calc(100%-372px)]">
        <h2 id="info-heading" className="mb-4 text-xl font-bold">Product information</h2>
        <Tabs
          tabs={[
            { label: 'Description', content: <><h3 className="mb-3 text-lg font-bold">{product.name}</h3><p className="leading-relaxed text-muted">{product.description}</p></> },
            {
              label: 'Activation guide',
              content: (
                <ol className="list-decimal space-y-2 pl-5 text-muted">
                  <li>Buy the product and open the order from <Link to="/orders" className="link">My orders</Link>.</li>
                  <li>Click <strong className="text-white">Reveal</strong> next to your key and copy it.</li>
                  <li>Open your {product.platform.name} account and choose <strong className="text-white">Redeem a code</strong>.</li>
                  <li>Paste the key and confirm. {isGlobal ? 'Works in any region.' : `Your account must be in the ${product.region.name} region.`}</li>
                </ol>
              ),
            },
          ]}
        />

        <h2 className="mb-4 mt-10 text-xl font-bold">Other information</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 bg-row p-6">
          {[
            ['Platform', product.platform.name],
            ['Region', product.region.name],
            ['Product type', TYPE_NAMES[product.type]],
            ['Release date', new Date(product.releasedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })],
            ['Sellers', String(product.offers.length)],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-right text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}

function Fact({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="shrink-0">{icon}</div>
      <div>
        <dt className="text-lg font-bold">{title}</dt>
        <dd className="text-sm text-muted">{children}</dd>
      </div>
    </div>
  )
}

function OfferRow({ offer, lowest = false, onBuy }: { offer: Offer; lowest?: boolean; onBuy: (o: Offer) => void }) {
  const money = useMoney().format
  const soldOut = offer.stock === 0
  const initials = offer.seller.name.split(' ').map((w) => w[0]).join('').slice(0, 2)
  return (
    <div className={`flex flex-wrap items-center gap-4 bg-row px-5 py-5 ${soldOut ? 'opacity-70' : ''}`}>
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-card">{initials}</span>
      <div className="min-w-40 flex-1">
        <p className="flex items-center gap-1.5 font-semibold">
          {offer.seller.name} <CheckBadgeIcon className="h-4 w-4 text-teal" /><span className="sr-only">(verified seller)</span>
        </p>
        <p className="flex items-center gap-1 text-sm">
          <StarIcon className="h-4 w-4 text-accent" />
          <span className="font-bold">{offer.seller.rating.toFixed(1)}</span> {ratingWord(offer.seller.rating)} rating · {offer.seller.salesCount.toLocaleString('en')} sales
        </p>
      </div>
      <div className="text-right">
        <p className="text-xl font-extrabold">{money(offer.priceCents)}</p>
        {lowest && <p className="mt-0.5 inline-block rounded-full border border-white px-2 text-xs font-bold">Lowest price</p>}
        <p className="text-xs text-muted">{soldOut ? 'Sold out' : `${offer.stock} in stock`}</p>
      </div>
      <button className="btn-outline" disabled={soldOut} onClick={() => onBuy(offer)} aria-label={`Buy from ${offer.seller.name} for ${money(offer.priceCents)}`}>
        {soldOut ? 'Sold out' : 'Buy'}
      </button>
    </div>
  )
}

/** Accessible tabs (WAI-ARIA tabs pattern with arrow-key navigation) */
function Tabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0)
  const id = useId()
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = (active + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    setActive(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }
  return (
    <div>
      <div role="tablist" className="flex bg-row" onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button
            key={t.label}
            id={`${id}-tab-${i}`}
            role="tab"
            aria-selected={active === i}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            className={`px-5 py-3 font-semibold ${active === i ? 'bg-card text-white' : 'text-muted hover:text-white'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.label} id={`${id}-panel-${i}`} role="tabpanel" aria-labelledby={`${id}-tab-${i}`} hidden={active !== i} className="bg-card p-6">
          {t.content}
        </div>
      ))}
    </div>
  )
}
