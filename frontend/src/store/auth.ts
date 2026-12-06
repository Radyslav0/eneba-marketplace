import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * JWT kept in localStorage and sent as "Authorization: Bearer". Trade-off (see README):
 * cookies would need cross-site SameSite=None setup between Vercel and Render; localStorage
 * is simpler but readable by JS, so XSS hygiene matters (React escapes output, no dangerouslySetInnerHTML).
 */
type AuthState = {
  token: string | null
  email: string | null
  signIn: (token: string, email: string) => void
  signOut: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      email: null,
      signIn: (token, email) => set({ token, email }),
      signOut: () => set({ token: null, email: null }),
    }),
    { name: 'auth' },
  ),
)
