import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

type Health = { status: string; database: string; pg_trgm?: boolean }

export default function HomePage() {
  const { data, isPending, error } = useQuery({
    queryKey: ['health'],
    queryFn: () => api<Health>('/api/health'),
    retry: 3, // Render free tier may be cold-starting (~50s)
  })

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-3xl font-bold text-accent">Eneba Marketplace (demo)</h1>
      <div className="mt-6 rounded-lg bg-surface p-4">
        {isPending && <p>Connecting to backend… (first request may take ~1 min on Render free tier)</p>}
        {error && <p className="text-red-300">Backend unreachable: {error.message}</p>}
        {data && (
          <p>
            API: <b>{data.status}</b> · DB: <b>{data.database}</b> · pg_trgm: <b>{String(data.pg_trgm)}</b>
          </p>
        )}
      </div>
    </main>
  )
}
