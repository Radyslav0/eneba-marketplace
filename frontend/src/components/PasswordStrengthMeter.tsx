import { passwordStrength } from '../lib/passwordStrength'

const COLORS = ['bg-danger', 'bg-danger', 'bg-accent', 'bg-teal', 'bg-green']

/** Live strength bar + tips. Announced politely to screen readers; the server still makes the final check. */
export default function PasswordStrengthMeter({ password, email, id }: { password: string; email: string; id: string }) {
  if (!password) return null
  const { score, label, tips } = passwordStrength(password, email)
  return (
    <div id={id} className="mt-2 space-y-1" aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${score >= i ? COLORS[score] : 'bg-white/20'}`} />
        ))}
      </div>
      <p className="text-xs font-semibold">Strength: {label}</p>
      {tips.length > 0 && (
        <ul className="list-disc pl-4 text-xs text-muted">
          {tips.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
    </div>
  )
}
