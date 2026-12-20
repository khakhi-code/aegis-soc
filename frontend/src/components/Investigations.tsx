import { useState } from 'react'
import {
  ArrowLeft,
  Bot,
  BrainCircuit,
  Check,
  ChevronRight,
  Clock3,
  Database,
  FileSearch,
  Link2,
  Send,
  Sparkles,
  Target,
  Workflow,
} from 'lucide-react'
import type { Investigation } from '../types'
import { fmtDuration, fmtNum, fmtTime } from '../utils'
import { Card, SeverityBadge, StatusBadge } from './ui'

type Props = {
  investigations: Investigation[]
  selectedId: string | null
  tenantName: (id: string) => string
  onSelect: (id: string) => void
  onBack: () => void
  onAsk: (id: string, question: string) => Promise<void>
  onRemediate: (investigationId: string, recommendationId: string) => Promise<void>
}

const SUGGESTIONS = [
  'Was any data exfiltrated?',
  'What is the root cause?',
  'What is the blast radius?',
  'How confident are you?',
]

export default function Investigations({
  investigations,
  selectedId,
  tenantName,
  onSelect,
  onBack,
  onAsk,
  onRemediate,
}: Props) {
  const selected = investigations.find((i) => i.id === selectedId) ?? null

  if (selected) {
    return (
      <InvestigationDetail
        investigation={selected}
        tenantName={tenantName}
        onBack={onBack}
        onAsk={onAsk}
        onRemediate={onRemediate}
      />
    )
  }

  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">AI Investigations</h1>
          <p className="page-subtitle">
            Root-cause analysis produced by the reasoning engine with a full, auditable decision trace.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge badge-info"><Sparkles size={12} /> aegis-reasoner-3.2</span>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Investigation</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Confidence</th>
                <th>Trigger</th>
                <th>Completed</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {investigations.map((i) => (
                <tr key={i.id} className="clickable" onClick={() => onSelect(i.id)}>
                  <td>
                    <div style={{ fontWeight: 550, maxWidth: 340 }} className="truncate">{i.title}</div>
                    <div className="mono faint" style={{ fontSize: 10, marginTop: 3 }}>{i.id} · {tenantName(i.tenant_id)}</div>
                  </td>
                  <td><SeverityBadge severity={i.severity} /></td>
                  <td><StatusBadge status={i.status} /></td>
                  <td className="mono">{i.confidence ? `${Math.round(i.confidence * 100)}%` : '—'}</td>
                  <td className="muted" style={{ maxWidth: 220 }}><div className="truncate" style={{ fontSize: 11 }}>{i.trigger}</div></td>
                  <td className="mono tiny muted">{fmtTime(i.started_at)}</td>
                  <td><ChevronRight size={15} className="faint" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {investigations.length === 0 && <div className="empty">No investigations in this tenant scope.</div>}
      </div>
    </>
  )
}

function InvestigationDetail({
  investigation: inv,
  tenantName,
  onBack,
  onAsk,
  onRemediate,
}: {
  investigation: Investigation
  tenantName: (id: string) => string
  onBack: () => void
  onAsk: (id: string, question: string) => Promise<void>
  onRemediate: (investigationId: string, recommendationId: string) => Promise<void>
}) {
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)

  const submitQuestion = async (q: string) => {
    const text = q.trim()
    if (!text || busy) return
    setBusy(true)
    setQuestion('')
    try {
      await onAsk(inv.id, text)
    } finally {
      setBusy(false)
    }
  }

  const createRemediation = async (recId: string) => {
    setCreating(recId)
    try {
      await onRemediate(inv.id, recId)
    } finally {
      setCreating(null)
    }
  }

  return (
    <>
      <button className="back-link" onClick={onBack}><ArrowLeft size={14} /> All investigations</button>

      <div className="page-head">
        <div className="grow">
          <div className="row" style={{ marginBottom: 8 }}>
            <span className="mono tiny" style={{ color: '#22d3ee' }}>{inv.id}</span>
            <SeverityBadge severity={inv.severity} />
            <StatusBadge status={inv.status} />
          </div>
          <h1 className="page-title">{inv.title}</h1>
          <p className="page-subtitle">{tenantName(inv.tenant_id)} · {inv.trigger}</p>
        </div>
      </div>

      <div className="meta-grid">
        <div className="card" style={{ padding: 14 }}>
          <div className="kpi-label">Engine</div>
          <div className="mono" style={{ color: '#22d3ee', marginTop: 6, fontSize: 13 }}>{inv.model}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div className="kpi-label">Analysis time</div>
          <div className="mono" style={{ marginTop: 6, fontSize: 13 }}>{fmtDuration(inv.duration_ms)}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div className="kpi-label">Tokens consumed</div>
          <div className="mono" style={{ marginTop: 6, fontSize: 13 }}>{fmtNum(inv.tokens)}</div>
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div className="kpi-label">Evidence sources</div>
          <div className="mono" style={{ marginTop: 6, fontSize: 13 }}>{inv.evidence.length} correlated</div>
        </div>
      </div>

      <div className="grid grid-32">
        <div className="stack">
          <Card title="Executive summary" icon={<FileSearch size={15} color="#22d3ee" />}>
            <p style={{ margin: 0, color: '#cbd5e1', lineHeight: 1.75 }}>{inv.summary}</p>
          </Card>

          <Card title="Root cause analysis" icon={<Target size={15} color="#f43f5e" />}>
            <p style={{ margin: 0, color: '#cbd5e1', lineHeight: 1.75 }}>{inv.root_cause}</p>
          </Card>

          <Card
            title="Reasoning trace"
            icon={<BrainCircuit size={15} color="#a5b4fc" />}
            actions={<span className="badge badge-purple">{inv.steps.filter((s) => s.status === 'done').length}/{inv.steps.length} steps</span>}
          >
            <div className="timeline">
              {inv.steps.map((s) => (
                <div className="timeline-item" key={s.n}>
                  <div className={`timeline-dot ${s.status}`}>
                    {s.status === 'done' ? <Check size={10} /> : <span style={{ fontSize: 9 }}>{s.n}</span>}
                  </div>
                  <div className="timeline-title">{s.title}</div>
                  <div className="timeline-meta">
                    <span className="mono badge badge-neutral" style={{ fontSize: 9 }}>{s.tool}</span>
                    <span className="mono tiny faint">{fmtDuration(s.duration_ms)}</span>
                    {s.status === 'running' && <span className="badge badge-info">running</span>}
                  </div>
                  <div className="timeline-detail">{s.detail}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Evidence ledger" icon={<Database size={15} color="#22d3ee" />}>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>ID</th><th>Source</th><th>Key</th><th>Value</th><th>Observed</th></tr></thead>
                <tbody>
                  {inv.evidence.map((e) => (
                    <tr key={e.id}>
                      <td className="mono tiny faint">{e.id}</td>
                      <td><span className="badge badge-info">{e.source}</span></td>
                      <td className="mono tiny muted">{e.key}</td>
                      <td style={{ maxWidth: 260 }}><div className="truncate mono tiny">{e.value}</div></td>
                      <td className="mono tiny faint nowrap">{fmtTime(e.ts)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Assessment" icon={<Sparkles size={15} color="#22d3ee" />}>
            <div className="confidence-ring" style={{ marginBottom: 14 }}>
              <div style={{
                width: 72, height: 72, borderRadius: '50%', flex: '0 0 72px',
                display: 'grid', placeContent: 'center', textAlign: 'center',
                background: `conic-gradient(#22d3ee ${inv.confidence * 360}deg, #1d2b42 0deg)`,
                position: 'relative',
              }}>
                <div style={{
                  position: 'absolute', inset: 7, borderRadius: '50%', background: '#0e1626',
                  display: 'grid', placeContent: 'center',
                }}>
                  <span className="mono" style={{ fontSize: 15, fontWeight: 700 }}>{Math.round(inv.confidence * 100)}%</span>
                </div>
              </div>
              <div>
                <div style={{ fontWeight: 600 }}>Model confidence</div>
                <div className="tiny muted">Weighted across {inv.evidence.length} independent sources</div>
              </div>
            </div>
            <div className="section-label">MITRE ATT&amp;CK</div>
            <div>{inv.mitre.map((m) => <span className="chip" key={m}>{m}</span>)}</div>
          </Card>

          <Card title="Blast radius" icon={<Link2 size={15} color="#f59e0b" />}>
            <div className="stat-row"><span className="label">Accounts</span><span className="value">{inv.blast_radius.accounts}</span></div>
            <div className="stat-row"><span className="label">Resources</span><span className="value">{inv.blast_radius.resources}</span></div>
            <div className="stat-row"><span className="label">Records exposed</span><span className="value">{fmtNum(inv.blast_radius.estimated_records)}</span></div>
            <div className="stat-row"><span className="label">Data class</span><span className="value">{inv.blast_radius.data_classification}</span></div>
            <div className="stat-row"><span className="label">Lateral movement</span><span className="value">{inv.blast_radius.lateral_movement}</span></div>
          </Card>

          <Card title="Recommended response" icon={<Workflow size={15} color="#34d399" />}>
            <div className="stack" style={{ gap: 10 }}>
              {inv.recommendations.length === 0 && <div className="tiny muted">No playbook drafted yet.</div>}
              {inv.recommendations.map((r) => (
                <div key={r.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="badge badge-critical">{r.priority}</span>
                    <span className="mono tiny faint">{r.playbook}</span>
                  </div>
                  <div style={{ fontSize: 12.5, margin: '9px 0 11px' }}>{r.action}</div>
                  <button
                    className="btn btn-sm btn-primary"
                    disabled={creating === r.id || inv.status !== 'completed'}
                    onClick={() => createRemediation(r.id)}
                  >
                    {creating === r.id ? 'Drafting…' : 'Draft remediation'} <ChevronRight size={12} />
                  </button>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title="Ask Aegis"
            icon={<Bot size={15} color="#a5b4fc" />}
            actions={<span className="badge badge-purple">grounded in evidence</span>}
          >
            <div className="chat">
              {inv.chat.length === 0 && (
                <div className="chat-msg">
                  <div className="chat-avatar"><Bot size={13} /></div>
                  <div className="chat-bubble">
                    <div className="chat-role">Aegis</div>
                    Ask me anything about this investigation — I answer from the evidence ledger and reasoning trace.
                  </div>
                </div>
              )}
              {inv.chat.map((m, i) => (
                <div className={`chat-msg ${m.role}`} key={i}>
                  <div className="chat-avatar">{m.role === 'user' ? 'YO' : <Bot size={13} />}</div>
                  <div className="chat-bubble">
                    <div className="chat-role">{m.role === 'user' ? 'Analyst' : 'Aegis'}</div>
                    {m.text}
                  </div>
                </div>
              ))}
              {busy && <div className="tiny faint">Aegis is reasoning over the evidence…</div>}
            </div>
            <div style={{ marginTop: 12 }}>
              {SUGGESTIONS.map((s) => (
                <button key={s} className="filter-btn" style={{ margin: '0 5px 6px 0' }} onClick={() => submitQuestion(s)} disabled={busy}>{s}</button>
              ))}
            </div>
            <div className="chat-input-row">
              <input
                className="chat-input"
                placeholder="Ask a question about this investigation…"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') submitQuestion(question) }}
              />
              <button className="btn btn-primary" disabled={busy || !question.trim()} onClick={() => submitQuestion(question)}><Send size={14} /></button>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
