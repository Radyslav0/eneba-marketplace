import type { Order } from '../types'

const STYLES: Record<Order['status'], [string, string]> = {
  paid: ['Paid', 'bg-success/20 text-success'],
  pending: ['Awaiting payment', 'bg-accent/20 text-accent'],
  failed: ['Failed', 'bg-danger/20 text-danger'],
}

export default function OrderStatusBadge({ status }: { status: Order['status'] }) {
  const [label, cls] = STYLES[status]
  return <span className={`rounded px-2 py-0.5 text-xs font-bold ${cls}`}>{label}</span>
}
