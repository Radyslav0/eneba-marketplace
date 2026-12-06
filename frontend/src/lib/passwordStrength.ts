/**
 * Client-side strength estimate for instant feedback while typing. It is guidance only:
 * the server is authoritative (12-128 chars, top-10k common list, breached-password check).
 * Like NIST SP 800-63B, it rewards length and penalises predictable patterns instead of
 * demanding "one uppercase, one digit, one symbol".
 */
export const MIN_PASSWORD = 12
export const MAX_PASSWORD = 128

const COMMON = ['password', 'qwerty', 'letmein', 'welcome', 'admin', 'iloveyou', 'monkey', 'dragon', 'football',
  'baseball', 'sunshine', 'princess', 'abc123', 'master', 'shadow', 'login', 'starwars', 'trustno1', 'eneba']

export type Strength = { score: 0 | 1 | 2 | 3 | 4; label: string; tips: string[] }

export function passwordStrength(password: string, email: string): Strength {
  const lower = password.toLowerCase()
  const length = [...password].length
  const tips: string[] = []

  if (length < MIN_PASSWORD) tips.push(`Use at least ${MIN_PASSWORD} characters (${length}/${MIN_PASSWORD}).`)
  if (length > MAX_PASSWORD) tips.push(`Use at most ${MAX_PASSWORD} characters.`)

  const emailParts = (email.split('@')[0] ?? '').toLowerCase().split(/[._+-]+/).filter((p) => p.length >= 3)
  const hasEmail = emailParts.some((p) => lower.includes(p))
  if (hasEmail) tips.push('Don’t include your email name.')
  const hasCommon = COMMON.some((w) => lower.includes(w))
  if (hasCommon) tips.push('Avoid common words like “password” or “qwerty”.')
  const repeats = /(.)\1{3,}/.test(password)
  if (repeats) tips.push('Avoid repeating the same character.')
  const sequence = /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/.test(lower)
  if (sequence) tips.push('Avoid sequences like “1234” or “abcd”.')

  // Rough entropy: length x character-pool size, minus penalties
  const pool = (/[a-z]/.test(password) ? 26 : 0) + (/[A-Z]/.test(password) ? 26 : 0) + (/\d/.test(password) ? 10 : 0) +
    (/[^a-zA-Z\d]/.test(password) ? 33 : 0)
  let bits = length * Math.log2(Math.max(pool, 1))
  if (hasCommon) bits -= 20
  if (repeats || sequence) bits -= 10

  if (length < MIN_PASSWORD || length > MAX_PASSWORD || hasEmail) return { score: 0, label: 'Too weak', tips }
  const score = bits < 50 ? 1 : bits < 65 ? 2 : bits < 80 ? 3 : 4
  if (score < 3 && !tips.length) tips.push('Longer is stronger: try a few unrelated words.')
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score], tips }
}
