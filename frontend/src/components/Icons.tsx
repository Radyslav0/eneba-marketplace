// Small inline icons (generic shapes, no third-party logos). aria-hidden: text labels carry meaning.
type P = { className?: string }
const base = (className = 'h-5 w-5') => ({ className, 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 2, viewBox: '0 0 24 24', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const })

export const SearchIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>)
export const CloseIcon = ({ className }: P) => (<svg {...base(className)}><path d="M6 6l12 12M18 6 6 18" /></svg>)
export const CartIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 4h2l2.4 11h10.8L21 7H6.2" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>)
export const UserIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>)
export const MenuIcon = ({ className }: P) => (<svg {...base(className)}><path d="M4 6h16M4 12h16M4 18h16" /></svg>)
export const ChevronIcon = ({ className }: P) => (<svg {...base(className)}><path d="m6 9 6 6 6-6" /></svg>)
export const SortIcon = ({ className }: P) => (<svg {...base(className)}><path d="M7 4v16M4 17l3 3 3-3M13 6h8M13 11h6M13 16h4" /></svg>)
export const CheckBadgeIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? 'h-4 w-4'} aria-hidden fill="currentColor"><path d="M12 2l2.4 1.8 3-.2 1 2.8 2.6 1.6-.8 2.9.8 2.9-2.6 1.6-1 2.8-3-.2L12 22l-2.4-1.8-3 .2-1-2.8L3 15.8l.8-2.9L3 10l2.6-1.6 1-2.8 3 .2z" /><path d="m8.5 12 2.3 2.3 4.7-4.7" stroke="#1f0b52" strokeWidth="2" fill="none" /></svg>)
export const StarIcon = ({ className }: P) => (<svg viewBox="0 0 24 24" className={className ?? 'h-4 w-4'} aria-hidden fill="currentColor"><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.6-6.2 3.6 1.4-7L2 9.3l7-.8z" /></svg>)
export const GlobeIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>)
export const KeyIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l2 2M14 9l2 2" /></svg>)
export const RefundIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></svg>)
export const ShieldIcon = ({ className }: P) => (<svg {...base(className)}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>)

/** Platform glyphs: generic monitor / gamepad / handheld, not trademarked logos */
export function PlatformIcon({ platform, className = 'h-3.5 w-3.5' }: { platform: string; className?: string }) {
  if (['playstation', 'xbox'].includes(platform))
    return (<svg {...base(className)}><path d="M6 8h12a4 4 0 0 1 3.8 5.2l-1 3.3a2 2 0 0 1-3.4.7L15 15H9l-2.4 2.2a2 2 0 0 1-3.4-.7l-1-3.3A4 4 0 0 1 6 8z" /><path d="M8 11v2M7 12h2M16 11.5h.01M18 12.5h.01" /></svg>)
  if (platform === 'nintendo')
    return (<svg {...base(className)}><rect x="3" y="6" width="18" height="12" rx="3" /><path d="M8 6v12M16 6v12" /></svg>)
  return (<svg {...base(className)}><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></svg>)
}
export const GiftIcon = ({ className }: P) => (<svg {...base(className)}><rect x="3" y="8" width="18" height="13" rx="1" /><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z" /></svg>)
export const DiscIcon = ({ className }: P) => (<svg {...base(className)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></svg>)
export const HeartIcon = ({ className, filled = false }: P & { filled?: boolean }) => (<svg {...base(className)} fill={filled ? 'currentColor' : 'none'}><path d="M12 20s-7.5-4.6-9.2-9.1C1.6 7.6 3.8 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.2 0 5.4 3.1 4.2 6.4C19.5 15.4 12 20 12 20z" /></svg>)
export const BellIcon = ({ className }: P) => (<svg {...base(className)}><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4" /></svg>)
export const EyeIcon = ({ className }: P) => (<svg {...base(className)}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>)
export const EyeOffIcon = ({ className }: P) => (<svg {...base(className)}><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>)
