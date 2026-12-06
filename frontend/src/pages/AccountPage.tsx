import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import FormField from '../components/FormField'
import { ErrorState, Loading } from '../components/Status'
import { ApiError, api } from '../lib/api'
import { useAuth } from '../store/auth'

type Me = { id: number; email: string; emailVerified: boolean; createdAt: string }

export default function AccountPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const signOut = useAuth((s) => s.signOut)
  const me = useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/api/me') })

  const del = useMutation({
    mutationFn: (password: string) => api<void>('/api/me', { method: 'DELETE', body: JSON.stringify({ password }) }),
    onSuccess: () => {
      signOut()
      queryClient.clear()
      navigate('/', { replace: true })
    },
  })

  const onDelete = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    if (window.confirm('Delete your account permanently? Your order history and keys will be deleted too.')) {
      del.mutate(password)
    }
  }

  if (me.isPending) return <Loading />
  if (me.error) return <ErrorState error={me.error} />

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold">My account</h1>
      <div className="card space-y-2 p-5">
        <p><span className="text-muted">Email:</span> {me.data.email}</p>
        <p>
          <span className="text-muted">Email status:</span>{' '}
          {me.data.emailVerified ? <span className="text-green">Verified</span> : <span className="text-accent">Not verified</span>}
        </p>
        <p><span className="text-muted">Member since:</span> {new Date(me.data.createdAt).toLocaleDateString('en-GB')}</p>
        <div className="flex gap-3 pt-2">
          <Link to="/orders" className="btn-secondary">My orders</Link>
          <Link to="/inbox" className="btn-secondary">Demo inbox</Link>
          <button className="btn-secondary" onClick={() => (signOut(), queryClient.clear(), navigate('/'))}>Sign out</button>
        </div>
      </div>

      <section aria-labelledby="delete-heading" className="card space-y-3 border border-danger/40 p-5">
        <h2 id="delete-heading" className="text-lg font-bold">Delete account</h2>
        <p className="text-sm text-muted">
          This permanently deletes your account, order history and purchased keys. Copy any keys you still need first.
        </p>
        <form onSubmit={onDelete} className="space-y-3">
          <FormField
            label="Confirm with your password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            error={del.error instanceof ApiError && del.error.status === 403 ? 'Incorrect password.' : undefined}
          />
          <button className="rounded-md bg-danger px-4 py-2.5 font-semibold text-card hover:opacity-90" disabled={del.isPending}>
            {del.isPending ? 'Deleting…' : 'Delete my account'}
          </button>
        </form>
      </section>
    </div>
  )
}
