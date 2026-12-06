import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../../lib/api'
import { DiscIcon, GiftIcon, PlatformIcon } from '../Icons'

type Category = { slug: string; label: string; kind: 'type' | 'platform'; link: string }

/** Row of category icon shortcuts under the hero (data from /api/home/categories). */
export default function CategoryNavBlock({ endpoint }: { endpoint: string }) {
  const { data } = useQuery({ queryKey: ['home', endpoint], queryFn: () => api<{ items: Category[] }>(endpoint) })
  if (!data?.items.length) return null

  const icon = (c: Category) =>
    c.kind === 'platform' ? <PlatformIcon platform={c.slug} className="h-8 w-8" />
      : c.slug === 'gift_card' ? <GiftIcon className="h-8 w-8" />
      : c.slug === 'software' ? <DiscIcon className="h-8 w-8" />
      : <PlatformIcon platform="playstation" className="h-8 w-8" />

  return (
    <nav aria-label="Browse categories">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 md:justify-center">
        {data.items.map((c) => (
          <li key={`${c.kind}-${c.slug}`}>
            <Link to={c.link} className="flex w-24 flex-col items-center gap-2 rounded-sm px-2 py-3 text-center text-sm font-semibold hover:bg-panel">
              {icon(c)}
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
