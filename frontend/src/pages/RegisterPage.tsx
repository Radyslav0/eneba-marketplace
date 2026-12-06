import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import FormField from '../components/FormField'
import PasswordStrengthMeter from '../components/PasswordStrengthMeter'
import { MAX_PASSWORD, MIN_PASSWORD } from '../lib/passwordStrength'
import { ApiError, api } from '../lib/api'
import { safeNext } from '../lib/safeNext'

type RegisterBody = { email: string; password: string; acceptTerms: boolean }

export default function RegisterPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const meterId = useId()

  const register = useMutation({
    mutationFn: (body: RegisterBody) =>
      api<{ status: string; message: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    // Neutral response (same for new and existing emails): continue at sign-in, then the Demo inbox
    onSuccess: ({ message }, { email }) => {
      navigate('/login?next=/inbox', { replace: true, state: { notice: message, email } })
    },
  })
  const fieldErrors = (register.error instanceof ApiError ? register.error.details : undefined) as Record<string, string> | undefined

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    register.mutate({
      email: String(f.get('email')).trim(),
      password: String(f.get('password')),
      acceptTerms: f.get('acceptTerms') === 'on',
    })
  }

  return (
    <div className="card mx-auto max-w-md space-y-5 p-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors?.email} value={email} onChange={(e) => setEmail(e.target.value)} />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD}
          maxLength={MAX_PASSWORD}
          required
          hint={`${MIN_PASSWORD}–${MAX_PASSWORD} characters. Spaces are allowed: a few unrelated words make a strong, memorable password.`}
          error={fieldErrors?.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordStrengthMeter password={password} email={email} id={meterId} />
        <div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="acceptTerms"
              required
              className="mt-0.5 h-4 w-4 accent-accent"
              aria-invalid={!!fieldErrors?.acceptTerms}
              aria-describedby={fieldErrors?.acceptTerms ? 'terms-err' : undefined}
            />
            <span>
              I agree to the{' '}
              <Link to="/terms" target="_blank" className="text-accent underline">Terms of Service</Link> and{' '}
              <Link to="/privacy" target="_blank" className="text-accent underline">Privacy Policy</Link>.
            </span>
          </label>
          {fieldErrors?.acceptTerms && (
            <p id="terms-err" className="mt-1 text-sm text-danger">
              {fieldErrors.acceptTerms}
            </p>
          )}
        </div>
        {register.error && !fieldErrors && (
          <p role="alert" className="text-sm text-danger">{register.error.message}</p>
        )}
        <button className="btn-primary w-full" disabled={register.isPending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="text-sm text-muted">
        Already have an account?{' '}
        <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-accent underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
