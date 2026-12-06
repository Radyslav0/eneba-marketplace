import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api } from '../lib/api'

/** Shown instead of checkout until the email is verified. */
export default function VerifyEmailNotice() {
  const resend = useMutation({ mutationFn: () => api('/api/me/verification-email', { method: 'POST' }) })
  return (
    <div role="status" className="space-y-2 rounded-sm border border-accent/60 bg-accent/10 p-4 text-sm">
      <p className="font-bold">Verify your email to check out</p>
      <p className="text-muted">
        We sent a verification link to your <strong className="text-white">Demo inbox</strong> (this demo sends no real email).
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/inbox" className="btn-primary">Open Demo inbox</Link>
        <button type="button" className="link text-sm" onClick={() => resend.mutate()} disabled={resend.isPending}>
          Send a new link
        </button>
      </div>
      {resend.isSuccess && <p className="text-green">New link sent. Older links no longer work.</p>}
      {resend.error && <p className="text-danger">{resend.error.message}</p>}
    </div>
  )
}
