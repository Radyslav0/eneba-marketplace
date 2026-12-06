/** Only allow same-site relative redirects after login (prevents open redirects like ?next=//evil.com). */
export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/')
