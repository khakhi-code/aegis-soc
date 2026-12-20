import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  Clock3,
  GitBranch,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react'
import type { Remediation } from '../types'
import { fmtDuration, fmtTime } from '../utils'
import { Card, SeverityBadge, StatusBadge } from './ui'

type Props = {
  remediations: Remediation[]
  selectedId: string | null
  tenantName: (id: string) => string
  onSelect: (id: string) => void
  onBack: () => void
  onApprove: (id: string) => Promise<void>
  onReject: (id: string) => Promise<void>
  onRollback: (id: string) => Promise<void>
}

export default function Remediation({
  remediations,
  selectedId,
  tenantName,
  onSelect,
  onBack,
  onApprove,
  onReject,
  onRollback,
}: Props) {
  const selected = remediations.find((r) => r.id === selectedId) ?? null

  if (selected) {
    return (
      <RemediationDetail
        run={selected}
        tenantName={tenantName}
        onBack={onBack}
        onApprove={onApprove}
        onReject={onReject}
        onRollback={onRollback}
      />
    )
  }

  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">Automated Response</h1>
          <p className="page-subtitle">
            Playbook executions with risk-tiered approval gates, step-level audit and rollback.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge badge-info"><GitBranch size={12} /> Step Functions orchestration</span>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Run</th>
                <th>Playbook</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Requested</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {remediations.map((r) => {
                const done = r.steps.filter((s) => s.status === 'done').length
                return (
                  <tr key={r.id} className="clickable" onClick={() => onSelect(r.id)}>
                    <td>
                      <div style={{ fontWeight: 550, maxWidth: 320 }} className="truncate">{r.title}</div>
                      <div className="mono faint" style={{ fontSize: 10, marginTop: 3 }}>{r.id} · {tenantName(r.tenant_id)}</div>
                    </td>
                    <td><span className="mono tiny muted">{r.playbook_id}</span></td>
                    <td><SeverityBadge severity={r.severity} /></td>
                    <td><StatusBadge status={r.status} /></td>
                    <td style={{ width: 140 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <div className="progress" style={{ width: 76 }}><div className="progress-bar" style={{ width: `${(done / r.steps.length) * 100}%` }} /></div>
                        <span className="mono tiny faint">{done}/{r.steps.length}</span>
                      </div>
                    </td>
                    <td className="mono tiny muted nowrap">{fmtTime(r.requested_at)}</td>
                    <td><ChevronRight size={15} className="faint" /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {remediations.length === 0 && <div className="empty">No remediation runs in this tenant scope.</div>}
      </div>
    </>
  )
}

function RemediationDetail({
  run,
  tenantName,
  onBack,
  onApprove,
  onReject,
  onRollback,
}: {
  run: Remediation
  tenantName: (id: string) => string
  onBack: () => void
  onApprove: (id: string) => Promise<void>
  onReject: (id: string) => Promise<void>
  onRollback: (id: string) => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const done = run.steps.filter((s) => s.status === 'done').length
  const pct = Math.round((done / run.steps.length) * 100)

  const act = async (fn: (id: string) => Promise<void>) => {
    setBusy(true)
    try { await fn(run.id) } finally { setBusy(false) }
  }

  return (
    <>
      <button className="back-link" onClick={onBack}><ArrowLeft size={14} /> All response runs</button>

      <div className="page-head">
        <div className="grow">
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="mono tiny" style={{ color: '#22d3ee' }}>{run.id}</span>
            <SeverityBadge severity={run.severity} />
            <StatusBadge status={run.status} />
            <span className="badge badge-purple">{run.risk}</span>
          </div>
          <h1 className="page-title">{run.title}</h1>
          <p className="page-subtitle">
            {run.playbook_name} · triggered by {run.trigger} · {tenantName(run.tenant_id)}
          </p>
        </div>
      </div>

      {run.status === 'awaiting_approval' && (
        <div className="info-banner">
          <LockKeyhole size={18} color="#f59e0b" style={{ marginTop: 2, flex: '0 0 auto' }} />
          <div style={{ flex: 1 }}>
            <div className="info-banner-title">Manual approval required</div>
            <div className="info-banner-text">{run.note} High-impact actions are gated by a human-in-the-loop approval step before any change is applied.</div>
          </div>
          <div className="row" style={{ flex: '0 0 auto' }}>
            <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => act(onReject)}><X size={13} /> Reject</button>
            <button className="btn btn-success btn-sm" disabled={busy} onClick={() => act(onApprove)}><Check size={13} /> {busy ? 'Starting…' : 'Approve & Execute'}</button>
          </div>
        </div>
      )}

      {run.status === 'approved' && (
        <div className="info-banner info">
          <Zap size={18} color="#22d3ee" style={{ marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div className="info-banner-title">Execution starting</div>
            <div className="info-banner-text">Step Functions state machine started. Workers are acquiring scoped credentials via STS.</div>
          </div>
        </div>
      )}

      {run.status === 'running' && (
        <div className="info-banner info">
          <Clock3 size={18} color="#22d3ee" style={{ marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div className="info-banner-title">Execution in progress — {pct}% complete</div>
            <div className="progress" style={{ marginTop: 9, marginBottom: 7 }}><div className="progress-bar" style={{ width: `${pct}%` }} /></div>
            <div className="info-banner-text">{run.note}</div>
          </div>
        </div>
      )}

      {run.status === 'completed' && (
        <div className="info-banner success">
          <CircleCheck size={18} color="#34d399" style={{ marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div className="info-banner-title">Remediation completed — verification passed</div>
            <div className="info-banner-text">{run.note}</div>
          </div>
          <button className="btn btn-sm" disabled={busy} onClick={() => act(onRollback)}><RotateCcw size={13} /> Roll back</button>
        </div>
      )}

      {run.status === 'rolled_back' && (
        <div className="info-banner">
          <RotateCcw size={18} color="#f59e0b" style={{ marginTop: 2 }} />
          <div><div className="info-banner-title">Rolled back</div><div className="info-banner-text">{run.note}</div></div>
        </div>
      )}

      {run.status === 'rejected' && (
        <div className="info-banner">
          <X size={18} color="#f43f5e" style={{ marginTop: 2 }} />
          <div><div className="info-banner-title">Execution rejected</div><div className="info-banner-text">{run.note}</div></div>
        </div>
      )}

      <div className="grid grid-32">
        <div className="stack">
          <Card
            title="Execution timeline"
            icon={<GitBranch size={15} color="#22d3ee" />}
            actions={<span className="mono tiny faint">{done}/{run.steps.length} · {pct}%</span>}
          >
            <div className="timeline">
              {run.steps.map((s) => (
                <div className="timeline-item" key={s.n}>
                  <div className={`timeline-dot ${s.status}`}>
                    {s.status === 'done' ? <Check size={10} /> : <span style={{ fontSize: 9 }}>{s.n}</span>}
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <div className="timeline-title">{s.name}</div>
                    {s.status === 'done' && <span className="mono tiny faint">{fmtDuration(s.duration_ms)}</span>}
                    {s.status === 'running' && <span className="badge badge-info">running</span>}
                    {s.status === 'pending' && <span className="badge badge-neutral">queued</span>}
                    {s.status === 'rolled_back' && <span className="badge badge-purple">rolled back</span>}
                  </div>
                  <div className="timeline-meta">
                    <span className="badge badge-neutral" style={{ fontSize: 9 }}>{s.service}</span>
                    <span className="mono tiny faint">{s.action}()</span>
                  </div>
                  <div className="timeline-detail">{s.detail}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Audit trail" icon={<ShieldCheck size={15} color="#34d399" />}>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Timestamp</th><th>Actor</th><th>Event</th></tr></thead>
                <tbody>
                  {run.audit.map((a, i) => (
                    <tr key={i}>
                      <td className="mono tiny faint nowrap">{fmtTime(a.ts)}</td>
                      <td><span className="mono tiny" style={{ color: '#22d3ee' }}>{a.actor}</span></td>
                      <td className="muted" style={{ fontSize: 12 }}>{a.event}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Run details" icon={<Zap size={15} color="#22d3ee" />}>
            <div className="stat-row"><span className="label">Run ID</span><span className="value">{run.id}</span></div>
            <div className="stat-row"><span className="label">Playbook</span><span className="value">{run.playbook_id}</span></div>
            <div className="stat-row"><span className="label">Trigger</span><span className="value">{run.trigger}</span></div>
            <div className="stat-row"><span className="label">Requested by</span><span className="value">{run.requested_by}</span></div>
            <div className="stat-row"><span className="label">Requested</span><span className="value">{fmtTime(run.requested_at)}</span></div>
            <div className="stat-row"><span className="label">Approver</span><span className="value">{run.approver ?? '—'}</span></div>
            <div className="stat-row"><span className="label">Approved at</span><span className="value">{run.approved_at ? fmtTime(run.approved_at) : '—'}</span></div>
          </Card>

          <Card title="Safety controls" icon={<LockKeyhole size={15} color="#a5b4fc" />}>
            <div className="stack" style={{ gap: 12 }}>
              {[
                ['Scoped execution role', 'STS AssumeRole limited to target account and task'],
                ['Change window', 'Execution constrained to approved maintenance window'],
                ['Verification gate', 'Post-condition asserted before run is marked complete'],
                ['Rollback snapshot', 'Pre-change state retained for 30 days'],
              ].map(([title, detail]) => (
                <div key={title} className="row" style={{ alignItems: 'flex-start' }}>
                  <CircleCheck size={15} color="#34d399" style={{ marginTop: 2, flex: '0 0 auto' }} />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{title}</div>
                    <div className="tiny muted">{detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
