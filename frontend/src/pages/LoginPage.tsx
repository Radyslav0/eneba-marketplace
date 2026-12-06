import { useMutation } from '@tanstack/react-query'
import { type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import FormField from '../components/FormField'
import { ApiError, api } from '../lib/api'
import { safeNext } from '../lib/safeNext'
import { useAuth } from '../store/auth'

export default function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const navigate = useNavigate()
  const signIn = useAuth((s) => s.signIn)
  // Set by the sign-up page: neutral "check your email" message + the email to prefill
  const registered = useLocation().state as { notice?: string; email?: string } | null

  const login = useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      api<{ token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: ({ token }, { email }) => {
      signIn(token, email.trim().toLowerCase())
      navigate(next, { replace: true })
    },
  })

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    login.mutate({ email: String(f.get('email')).trim().toLowerCase(), password: String(f.get('password')) })
  }

  return (
    <div className="card mx-auto max-w-md space-y-5 p-6">
      <h1 className="text-2xl font-bold">Sign in</h1>
      {registered?.notice && (
        <p role="status" className="rounded-sm border border-accent/60 bg-accent/10 p-3 text-sm">{registered.notice}</p>
      )}
      {next !== '/' && !registered?.notice && <p className="text-sm text-muted">Sign in to continue to checkout and your orders.</p>}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" required defaultValue={registered?.email} />
        <FormField label="Password" name="password" type="password" autoComplete="current-password" required />
        {login.error && (
          <p role="alert" className="text-sm text-danger">
            {login.error instanceof ApiError && login.error.status === 401 && !login.error.message.startsWith('Too many') ? 'Wrong email or password.' : login.error.message}
          </p>
        )}
        <button className="btn-primary w-full" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="text-sm text-muted">
        New here?{' '}
        <Link to={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-accent underline">
          Create an account
        </Link>
      </p>
    </div>
  )
}
