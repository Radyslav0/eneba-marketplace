import { useQuery } from '@tanstack/react-query'
import BannerBlock from '../components/home/BannerBlock'
import CategoryNavBlock from '../components/home/CategoryNavBlock'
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

  // Position among carousels, to alternate violet / darker bands
  const carouselIndex = new Map(data.blocks.filter((b) => b.type === 'product_carousel').map((b, i) => [b.id, i]))
  return (
    <div className="-mb-8 space-y-8">
      <h1 className="sr-only">Eneba demo marketplace: games, gift cards and software keys</h1>
      {data.blocks.map((block) => {
        switch (block.type) {
          case 'banner':
            return <BannerBlock key={block.id} endpoint={block.endpoint} />
          case 'category_nav':
            return <CategoryNavBlock key={block.id} endpoint={block.endpoint} />
          case 'product_carousel':
            // Alternate violet / darker bands
            return <ProductCarouselBlock key={block.id} title={block.title} endpoint={block.endpoint} band={(carouselIndex.get(block.id) ?? 0) % 2 === 1} />
          default:
            return null // unknown block types are ignored, so the backend can add types safely
        }
      })}
    </div>
  )
}
