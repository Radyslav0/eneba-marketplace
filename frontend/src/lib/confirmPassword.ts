// Pure, no imports: unit-tested with `node --test` (tests/confirmPassword.test.ts).

/**
 * Sign-up "Confirm password" check, client-side only (the server receives one password).
 * Exact comparison: spaces are allowed in passwords, so nothing is trimmed or normalized.
 * An empty password is left to the password field's own validation.
 */
export function confirmPasswordError(password: string, confirm: string): string | undefined {
  if (password === '') return undefined
  if (confirm === '') return 'Please type your password again.'
  if (confirm !== password) return "Passwords don't match."
  return undefined
}
