// Single place that knows the backend URL. Set VITE_API_URL in Vercel.
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

/** The JWT is read lazily so this module doesn't depend on the auth store. */
let getToken: () => string | null = () => null
let onUnauthorized: () => void = () => {}
export function configureAuth(tokenGetter: () => string | null, unauthorizedHandler: () => void) {
  getToken = tokenGetter
  onUnauthorized = unauthorizedHandler
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized() // expired/invalid token
    throw new ApiError(res.status, body?.error ?? body?.message ?? `Request failed (${res.status})`, body?.details)
  }
  return body as T
}

/** Backend returns relative image paths (/api/images/...); make them absolute. */
export const assetUrl = (path: string) => (path.startsWith('/') ? `${API_URL}${path}` : path)
