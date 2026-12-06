import { Link } from 'react-router'

/** Text wordmark with the "demo" label (no real Eneba logo). */
export default function Logo({ className = 'text-3xl' }: { className?: string }) {
  return (
    <Link to="/" className={`flex items-baseline gap-1 font-extrabold tracking-tight ${className}`} aria-label="Eneba demo, homepage">
      <span>eneba</span>
      <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-card">demo</span>
    </Link>
  )
}
