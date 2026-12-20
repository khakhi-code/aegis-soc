import type { ReactNode } from 'react'
import type { Severity } from '../types'

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`badge badge-${severity}`}>{severity}</span>
}

const STATUS_STYLES: Record<string, string> = {
  completed: 'badge-success',
  active: 'badge-success',
  done: 'badge-success',
  awaiting_approval: 'badge-medium',
  approved: 'badge-info',
  running: 'badge-info',
  investigating: 'badge-info',
  new: 'badge-neutral',
  investigating_pending: 'badge-info',
  rejected: 'badge-critical',
  rolled_back: 'badge-purple',
  onboarding: 'badge-medium',
  open: 'badge-neutral',
  pending: 'badge-neutral',
}

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? 'badge-neutral'
  return <span className={`badge ${cls}`}>{status.replace(/_/g, ' ')}</span>
}

export function Dot({ tone }: { tone: string }) {
  return <span className={`dot dot-${tone}`} />
}

export function Card({
  title,
  icon,
  actions,
  children,
  className = '',
}: {
  title?: string
  icon?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          {icon}
          {title && <span className="card-title">{title}</span>}
          <span className="spacer" />
          {actions}
        </div>
      )}
      <div className="card-body">{children}</div>
    </section>
  )
}

export function StatRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stat-row">
      <span className="label">{label}</span>
      <span className="value">{value}</span>
    </div>
  )
}
