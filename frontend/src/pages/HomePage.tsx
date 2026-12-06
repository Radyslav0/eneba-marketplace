import { useQuery } from '@tanstack/react-query'
import BannerBlock from '../components/home/BannerBlock'
import ProductCarouselBlock from '../components/home/ProductCarouselBlock'
import { ErrorState, Loading } from '../components/Status'
import { api } from '../lib/api'
import type { HomeBlock } from '../types'

/** Rendered purely from GET /api/home/layout: block order, titles and data sources come from the backend. */
export default function HomePage() {
  const { data, isPending, error } = useQuery({
    queryKey: ['home', 'layout'],
    queryFn: () => api<{ blocks: HomeBlock[] }>('/api/home/layout'),
    retry: 3, // Render free tier may be cold-starting
  })

  if (isPending) return <Loading label="Loading… (the free-tier backend can take up to a minute to wake up)" />
  if (error) return <ErrorState error={error} />

  return (
    <div className="space-y-10">
      <h1 className="sr-only">Eneba demo marketplace: games, gift cards and software keys</h1>
      {data.blocks.map((block) => {
        switch (block.type) {
          case 'banner':
            return <BannerBlock key={block.id} endpoint={block.endpoint} />
          case 'product_carousel':
            return <ProductCarouselBlock key={block.id} title={block.title} endpoint={block.endpoint} />
          default:
            return null // unknown block types are ignored, so the backend can add types safely
        }
      })}
    </div>
  )
}
