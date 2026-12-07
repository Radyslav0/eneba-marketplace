import { useId } from 'react'
import { DISPLAY_CURRENCIES, type DisplayCurrency } from '../lib/money'
import { useCurrency } from '../store/currency'
import { GlobeIcon } from './Icons'

/** "English | EUR ▾": language is fixed, the currency is a native select (accessible by default). */
/** `compact` (header bar): globe + currency only, to fit next to the category links. */
export default function CurrencySelect({ className = '', iconClassName = 'h-4 w-4', compact = false }: { className?: string; iconClassName?: string; compact?: boolean }) {
  const { currency, setCurrency } = useCurrency()
  const id = useId()

  return (
    <p className={`flex items-center gap-2 ${className}`}>
      <GlobeIcon className={iconClassName} />
      {!compact && <>English <span aria-hidden className="text-muted">|</span></>}
      <label htmlFor={id} className="sr-only">Display currency</label>
      <select
        id={id}
        value={currency}
        onChange={(e) => setCurrency(e.target.value as DisplayCurrency)}
        className="cursor-pointer rounded-sm bg-transparent pr-1 font-bold hover:text-accent [&>option]:bg-card [&>option]:text-white"
      >
        {DISPLAY_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </p>
  )
}
