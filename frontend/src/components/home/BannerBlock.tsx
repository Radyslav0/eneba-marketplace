import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, assetUrl } from '../../lib/api'
import type { Banner } from '../../types'

/**
 * Like eneba.com: on desktop one large hero + narrow promo tiles on the right; on mobile a swipeable
 * carousel of tall tiles (native scroll-snap: works with touch and keyboard, no JS carousel needed).
 */
export default function BannerBlock({ endpoint }: { endpoint: string }) {
  const { data } = useQuery({ queryKey: ['home', endpoint], queryFn: () => api<{ items: Banner[] }>(endpoint) })
  if (!data?.items.length) return <div className="full-bleed -mt-8 h-72 animate-pulse bg-card" aria-hidden />

  const [hero, ...tiles] = data.items
  return (
    <>
    <section aria-label="Featured" className="full-bleed -mt-8 md:hidden">
      <ul className="flex snap-x snap-mandatory overflow-x-auto">
        {data.items.map((b) => (
          <li key={b.id} className="w-[78vw] max-w-sm shrink-0 snap-start">
            <Link to={b.link} className="relative flex h-80 flex-col justify-end gap-2 overflow-hidden p-5">
              <img src={assetUrl(b.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover object-right" />
              <div className="absolute inset-0 bg-gradient-to-t from-card/95 via-card/50 to-card/10" />
              <h2 className="relative text-2xl font-extrabold leading-tight">{b.title}</h2>
              <p className="relative line-clamp-2 text-sm text-white/90">{b.subtitle}</p>
              <span className="btn-primary relative w-fit py-2 text-sm">{b.ctaLabel}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
    <section aria-label="Featured" className="full-bleed -mt-8 hidden h-80 md:flex">
      <Link to={hero.link} className="group relative flex-1 overflow-hidden">
        {/* Decorative background; the text carries the meaning, so alt is empty */}
        <img src={assetUrl(hero.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-[1.02]" />
        <div className="absolute inset-0 bg-gradient-to-r from-card/85 via-card/40 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center gap-3 px-4">
          <h2 className="max-w-xl text-3xl font-extrabold leading-tight md:text-5xl">{hero.title}</h2>
          <p className="max-w-md text-white/90">{hero.subtitle}</p>
          <span className="btn-primary w-fit">{hero.ctaLabel}</span>
        </div>
      </Link>
      {tiles.map((b) => (
        <Link key={b.id} to={b.link} className="group relative w-52 shrink-0 overflow-hidden">
          <img src={assetUrl(b.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover object-right transition group-hover:scale-[1.04]" />
          <div className="absolute inset-0 bg-gradient-to-t from-card/90 to-card/20" />
          <div className="relative flex h-full flex-col justify-end gap-2 p-4">
            <h2 className="text-xl font-extrabold leading-tight">{b.title}</h2>
            <span className="text-sm font-bold text-accent group-hover:underline">{b.ctaLabel} ›</span>
          </div>
        </Link>
      ))}
    </section>
    </>
  )
}
