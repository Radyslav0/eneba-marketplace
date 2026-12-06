import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, assetUrl } from '../../lib/api'
import type { Banner } from '../../types'

export default function BannerBlock({ endpoint }: { endpoint: string }) {
  const { data } = useQuery({ queryKey: ['home', endpoint], queryFn: () => api<{ items: Banner[] }>(endpoint) })
  if (!data?.items.length) return <div className="h-64 animate-pulse rounded-xl bg-surface" aria-hidden />

  const [hero, ...rest] = data.items
  return (
    <section aria-label="Featured" className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <BannerCard banner={hero} large />
      {rest.map((b) => (
        <BannerCard key={b.id} banner={b} />
      ))}
    </section>
  )
}

function BannerCard({ banner, large = false }: { banner: Banner; large?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-xl ${large ? 'min-h-64' : 'min-h-48'}`}>
      {/* Decorative background; the text carries the meaning, so alt is empty */}
      <img src={assetUrl(banner.imageUrl)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-header/90 via-header/60 to-transparent" />
      <div className="relative flex h-full max-w-lg flex-col justify-center gap-3 p-6 md:p-10">
        <h2 className={`font-black leading-tight ${large ? 'text-3xl md:text-4xl' : 'text-2xl'}`}>{banner.title}</h2>
        <p className="text-white/90">{banner.subtitle}</p>
        <Link to={banner.link} className="btn-primary w-fit">
          {banner.ctaLabel}
        </Link>
      </div>
    </div>
  )
}
