import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { api } from '../lib/api'

/**
 * Confirms the email with the token from the link. It waits for a click instead of verifying on
 * page load, so link scanners/prefetchers can't consume the single-use token by accident.
 */
export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const queryClient = useQueryClient()
  const verify = useMutation({
    mutationFn: () => api<{ verified: boolean }>('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })

  return (
    <div className="card mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Verify your email</h1>
      {verify.isSuccess ? (
        <>
          <p role="status" className="text-green">Your email address is verified. You can now check out.</p>
          <Link to="/cart" className="btn-primary">Go to cart</Link>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Confirm that this email address belongs to you.</p>
          <button className="btn-primary w-full" onClick={() => verify.mutate()} disabled={!token || verify.isPending}>
            {verify.isPending ? 'Verifying…' : 'Confirm email address'}
          </button>
          {!token && <p className="text-sm text-danger">This link has no token. Open it from your Demo inbox.</p>}
          {verify.error && (
            <p role="alert" className="text-sm text-danger">
              {verify.error.message} <Link to="/inbox" className="link">Demo inbox</Link>
            </p>
          )}
        </>
      )}
    </div>
  )
}
