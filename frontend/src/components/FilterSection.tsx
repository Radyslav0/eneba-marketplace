import { useId, useState, type ReactNode } from 'react'
import { ChevronIcon } from './Icons'

/** Collapsible sidebar section (disclosure pattern: button with aria-expanded controls the region). */
export default function FilterSection({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <section className="panel px-6 py-5">
      <h2>
        <button
          type="button"
          className="flex w-full items-center justify-between text-left text-lg font-bold"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          {title}
          <ChevronIcon className={`h-5 w-5 transition ${open ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      <div id={id} hidden={!open} className="mt-4">
        {children}
      </div>
    </section>
  )
}

export function Checkbox({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-1.5 text-[17px]">
      <span className="relative flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className="peer h-6 w-6 cursor-pointer appearance-none rounded-sm border-2 border-white checked:border-accent checked:bg-accent"
        />
        <svg viewBox="0 0 24 24" aria-hidden className="pointer-events-none absolute inset-0 m-auto hidden h-4 w-4 text-card peer-checked:block" fill="none" stroke="currentColor" strokeWidth="3.5">
          <path d="m5 12 5 5 9-10" />
        </svg>
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-muted">{count}</span>}
    </label>
  )
}
