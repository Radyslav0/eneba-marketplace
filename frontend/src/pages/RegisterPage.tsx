import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import FormField from '../components/FormField'
import PasswordField from '../components/PasswordField'
import PasswordStrengthMeter from '../components/PasswordStrengthMeter'
import { confirmPasswordError } from '../lib/confirmPassword'
import { MAX_PASSWORD, MIN_PASSWORD } from '../lib/passwordStrength'
import { ApiError, api } from '../lib/api'
import { safeNext } from '../lib/safeNext'

type RegisterBody = { email: string; password: string; acceptTerms: boolean }

export default function RegisterPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  // The mismatch error appears after leaving the confirm field or submitting, then updates live
  const [confirmChecked, setConfirmChecked] = useState(false)
  const confirmError = confirmChecked ? confirmPasswordError(password, confirm) : undefined
  // Set after a successful sign-up: shows the "Check your inbox" step for this address
  const [sentTo, setSentTo] = useState<string | null>(null)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const meterId = useId()

  useEffect(() => {
    if (sentTo) stepHeading.current?.focus() // move focus to the new step for keyboard and screen reader users
  }, [sentTo])

  const register = useMutation({
    mutationFn: (body: RegisterBody) =>
      api<{ status: string; message: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
    // Neutral 202 for new and existing emails alike, and no auto sign-in (see README, "Neutral sign-up")
    onSuccess: (_response, { email }) => {
      setSentTo(email)
      setPassword('')
      setConfirm('')
      setConfirmChecked(false)
    },
  })
  const fieldErrors = (register.error instanceof ApiError ? register.error.details : undefined) as Record<string, string> | undefined

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    if (confirmPasswordError(password, confirm)) {
      setConfirmChecked(true)
      ;(form.elements.namedItem('confirmPassword') as HTMLInputElement | null)?.focus()
      return // not sent: the server only ever receives one password
    }
    const f = new FormData(form)
    register.mutate({
      email: String(f.get('email')).trim(),
      password: String(f.get('password')),
      acceptTerms: f.get('acceptTerms') === 'on',
    })
  }

  if (sentTo) {
    // Identical for new and existing emails: the text only repeats the address that was typed
    return (
      <div className="card mx-auto max-w-md space-y-5 p-6">
        <h1 ref={stepHeading} tabIndex={-1} className="text-2xl font-bold">Check your inbox</h1>
        <p>
          We've sent an email to <strong className="break-all">{sentTo}</strong>. If this address is new, your account is
          ready: sign in to continue. If it already has an account, the email says so, and you can sign in with your
          existing password.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/login?next=/inbox" state={{ email: sentTo }} className="btn-primary px-6">Sign in</Link>
          <button type="button" className="btn-outline" onClick={() => setSentTo(null)}>Use a different email</button>
        </div>
        <p className="text-sm text-muted">Demo: no real email is sent. After you sign in, you'll find it in the Demo inbox.</p>
      </div>
    )
  }

  return (
    <div className="card mx-auto max-w-md space-y-5 p-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors?.email} value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField
          label="Password"
          name="password"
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
        <PasswordField
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          maxLength={MAX_PASSWORD}
          required
          error={confirmError}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          onBlur={() => confirm !== '' && setConfirmChecked(true)}
        />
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
