/** Region in uppercase: teal for worldwide keys, pink for region-locked ones (like eneba.com) */
export default function RegionLabel({ region, className = '' }: { region: { slug: string; name: string }; className?: string }) {
  const global = region.slug === 'global'
  return (
    <p className={`text-sm font-bold uppercase tracking-wide ${global ? 'text-teal' : 'text-pink'} ${className}`}>
      {region.name}
    </p>
  )
}
