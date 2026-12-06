import { Link } from 'react-router'
import { ApiError } from '../lib/api'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="py-12 text-center text-lg text-muted">
      {label}
    </p>
  )
}

/**
 * 404s get a plain "not found" message; only network/5xx errors mention the
 * Render free-tier cold start (previously a 404 was misleadingly blamed on it).
 */
export function ErrorState({ error, notFoundText = 'We couldn’t find what you were looking for.' }: { error: Error; notFoundText?: string }) {
  if (error instanceof ApiError && error.status === 404) {
    return (
      <div className="panel mx-auto max-w-lg p-8 text-center">
        <h1 className="mb-2 text-2xl font-bold">Not found</h1>
        <p className="mb-4 text-muted">{notFoundText}</p>
        <Link to="/" className="btn-primary">Go to the homepage</Link>
      </div>
    )
  }
  const serverDown = !(error instanceof ApiError) || error.status >= 500
  return (
    <p role="alert" className="panel my-6 p-5 font-semibold">
      Something went wrong: {error.message}.
      {serverDown && ' The free-tier backend may be waking up (up to a minute). Please try again.'}
    </p>
  )
}
