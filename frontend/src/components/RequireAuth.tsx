import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../store/auth'

/** Route guard: checkout and order history need a signed-in user. The API enforces this too. */
export default function RequireAuth() {
  const token = useAuth((s) => s.token)
  const location = useLocation()
  if (!token) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  return <Outlet />
}
