export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="py-10 text-center text-muted">
      {label}
    </p>
  )
}

export function ErrorState({ error }: { error: Error }) {
  return (
    <p role="alert" className="card my-6 p-4 text-danger">
      Something went wrong: {error.message}. The free-tier backend may be waking up, so try again in a moment.
    </p>
  )
}
