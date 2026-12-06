import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, Loading } from '../components/Status'
import VerifyEmailNotice from '../components/VerifyEmailNotice'
import { api } from '../lib/api'
import { useMe } from '../lib/useMe'

type DemoEmail = { id: number; to: string; subject: string; body: string; actionPath: string | null; actionLabel: string | null; sentAt: string }

/** Demo stand-in for a mailbox: shows the emails the app "sent" to the signed-in user. */
export default function DemoInboxPage() {
  const me = useMe()
  const inbox = useQuery({ queryKey: ['inbox'], queryFn: () => api<{ items: DemoEmail[] }>('/api/me/inbox') })
  const [openId, setOpenId] = useState<number | null>(null)

  if (inbox.isPending) return <Loading />
  if (inbox.error) return <ErrorState error={inbox.error} />
  const open = inbox.data.items.find((e) => e.id === openId) ?? inbox.data.items[0]

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold">Demo inbox</h1>
        <p className="mt-1 rounded-sm bg-accent px-3 py-2 text-sm font-semibold text-black">
          Demo only: this project has no mail service, so emails are shown here instead of being sent. Only you can see your inbox.
        </p>
      </div>
      {me.data && !me.data.emailVerified && inbox.data.items.length === 0 && <VerifyEmailNotice />}
      {inbox.data.items.length === 0 ? (
        <p className="text-muted">No emails yet.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
          <ul className="space-y-1" aria-label="Emails">
            {inbox.data.items.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(e.id)}
                  aria-current={open?.id === e.id}
                  className={`w-full rounded-sm p-3 text-left text-sm ${open?.id === e.id ? 'bg-panel' : 'bg-card hover:bg-row'}`}
                >
                  <span className="block font-bold">{e.subject}</span>
                  <span className="text-xs text-muted">{new Date(e.sentAt).toLocaleString()}</span>
                </button>
              </li>
            ))}
          </ul>
          {open && (
            <article className="card space-y-4 p-5">
              <header className="border-b border-line pb-3 text-sm">
                <h2 className="text-xl font-bold">{open.subject}</h2>
                <p className="text-muted">From: PixelKey Demo &lt;no-reply@demo.invalid&gt; · To: {open.to}</p>
              </header>
              {/* Plain text rendered by React (escaped), never as HTML */}
              <p className="whitespace-pre-line text-sm">{open.body}</p>
              {open.actionPath?.startsWith('/') && (
                <Link to={open.actionPath} className="btn-primary">{open.actionLabel ?? 'Open'}</Link>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  )
}
