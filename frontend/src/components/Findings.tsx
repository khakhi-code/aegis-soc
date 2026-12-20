import { useState } from 'react'
import { Bot, Filter, RefreshCw } from 'lucide-react'
import type { Finding } from '../types'
import { fmtTime, shortArn } from '../utils'
import { SeverityBadge } from './ui'

type Props = {
  findings: Finding[]
  tenantName: (id: string) => string
  onInvestigate: (findingId: string) => Promise<void>
}

export default function Findings({ findings, tenantName, onInvestigate }: Props) {
  const [severity, setSeverity] = useState('all')
  const [source, setSource] = useState('all')
  const [busy, setBusy] = useState<string | null>(null)

  const sources = Array.from(new Set(findings.map((f) => f.source)))
  const filtered = findings.filter(
    (f) => (severity === 'all' || f.severity === severity) && (source === 'all' || f.source === source),
  )

  const investigate = async (id: string) => {
    setBusy(id)
    try { await onInvestigate(id) } finally { setBusy(null) }
  }

  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">Normalized Findings</h1>
          <p className="page-subtitle">
            Security Hub, GuardDuty, Inspector and CloudTrail signals merged into one tenant-scoped view.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge badge-neutral"><Filter size={12} /> {filtered.length} of {findings.length}</span>
        </div>
      </div>

      <div className="filters">
        <span className="tiny faint upper" style={{ marginRight: 4 }}>Severity</span>
        {['all', 'critical', 'high', 'medium', 'low'].map((s) => (
          <button key={s} className={`filter-btn ${severity === s ? 'active' : ''}`} onClick={() => setSeverity(s)}>
            {s === 'all' ? 'All' : s}
          </button>
        ))}
        <span className="filter-sep" />
        <span className="tiny faint upper" style={{ marginRight: 4 }}>Source</span>
        {['all', ...sources].map((s) => (
          <button key={s} className={`filter-btn ${source === s ? 'active' : ''}`} onClick={() => setSource(s)}>{s === 'all' ? 'All' : s}</button>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Finding</th>
                <th>Source</th>
                <th>Severity</th>
                <th>Score</th>
                <th>Resource</th>
                <th>Account</th>
                <th>First seen</th>
                <th className="right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id}>
                  <td style={{ maxWidth: 300 }}>
                    <div className="truncate" style={{ fontWeight: 550 }}>{f.title}</div>
                    <div className="mono faint" style={{ fontSize: 10, marginTop: 3 }}>{f.id} · {f.type}</div>
                  </td>
                  <td><span className="badge badge-info">{f.source}</span></td>
                  <td><SeverityBadge severity={f.severity} /></td>
                  <td className="mono">{f.score.toFixed(1)}</td>
                  <td style={{ maxWidth: 190 }}><div className="mono tiny muted truncate" title={f.resource}>{shortArn(f.resource)}</div></td>
                  <td className="mono tiny faint">{f.account_id}</td>
                  <td className="mono tiny faint nowrap">{fmtTime(f.first_seen)}</td>
                  <td className="right">
                    <button
                      className="btn btn-sm"
                      disabled={busy === f.id}
                      onClick={() => investigate(f.id)}
                      title={`${tenantName(f.tenant_id)} — ${f.control}`}
                    >
                      {busy === f.id ? <RefreshCw size={12} className="spin" /> : <Bot size={12} />}
                      {busy === f.id ? 'Starting' : 'Investigate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="empty">No findings match the selected filters.</div>}
      </div>
    </>
  )
}
