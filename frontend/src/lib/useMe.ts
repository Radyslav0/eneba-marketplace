import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../store/auth'
import { api } from './api'

export type Me = { id: number; email: string; emailVerified: boolean; createdAt: string }

/** Current user from GET /api/me (only when signed in). Invalidate ['me'] after verifying the email. */
export function useMe() {
  const token = useAuth((s) => s.token)
  return useQuery({ queryKey: ['me', token], queryFn: () => api<Me>('/api/me'), enabled: !!token })
}
