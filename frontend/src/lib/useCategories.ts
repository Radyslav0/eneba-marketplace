import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type Category = { slug: string; label: string; kind: 'type' | 'platform'; link: string }

/** Product types + platforms from the backend (same endpoint and cache as the homepage icon row). */
export function useCategories() {
  const endpoint = '/api/home/categories'
  return useQuery({ queryKey: ['home', endpoint], queryFn: () => api<{ items: Category[] }>(endpoint), staleTime: 5 * 60_000 })
}
