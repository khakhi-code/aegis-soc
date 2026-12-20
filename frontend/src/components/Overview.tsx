import {
  Activity as ActivityIcon,
  ArrowUpRight,
  Bot,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Timer,
} from 'lucide-react'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Activity, Remediation, Stats, Tenant } from '../types'
import { fmtNum, fmtTime } from '../utils'
import { Card, Dot, SeverityBadge, StatusBadge } from './ui'

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#f43f5e',
  high: '#fb923c',
  medium: '#f59e0b',
  low: '#60a5fa',
}

type Props = {
  stats: Stats
  remediations: Remediation[]
  activity: Activity[]
  tenants: Tenant[]
  onNavigate: (view: string) => void
  onOpenRemediation: (id: string) => void
}

export default function Overview({
  stats,
  remediations,
  activity,
  tenants,
  onNavigate,
  onOpenRemediation,
}: Props) {
  const severityData = Object.entries(stats.by_severity).map(([name, value]) => ({ name, value }))
  const sourceData = Object.entries(stats.by_source).map(([name, value]) => ({ name, value }))
  const activeRuns = remediations.filter((r) =>
    ['awaiting_approval', 'approved', 'running'].includes(r.status),
  )
  const tenantName = (id: string) => tenants.find((t) => t.id === id)?.name ?? 'All tenants'

  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">Security Command Center</h1>
          <p className="page-subtitle">
            Unified posture, investigations and autonomous response across all connected accounts.
          </p>
        </div>
        <div className="page-actions">
          <span className="live-pill"><span className="pulse" /> Live monitoring</span>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi">
          <div className="kpi-icon"><Radar size={18} /></div>
          <div className="kpi-label">Normalized findings</div>
          <div className="kpi-value">{fmtNum(stats.total_findings)}</div>
          <div className="kpi-foot">across {stats.by_source ? Object.keys(stats.by_source).length : 4} signal sources</div>
        </div>
        <div className="kpi danger">
          <div className="kpi-icon"><ShieldAlert size={18} /></div>
          <div className="kpi-label">Critical exposure</div>
          <div className="kpi-value">{stats.critical_findings}</div>
          <div className="kpi-foot">requiring immediate triage</div>
        </div>
        <div className="kpi accent">
          <div className="kpi-icon"><Bot size={18} /></div>
          <div className="kpi-label">AI investigations</div>
          <div className="kpi-value">{stats.completed_investigations}</div>
          <div className="kpi-foot">{stats.open_investigations} in progress · {Math.round(stats.mean_confidence * 100)}% confidence</div>
        </div>
        <div className="kpi warning">
          <div className="kpi-icon"><ShieldCheck size={18} /></div>
          <div className="kpi-label">Pending approvals</div>
          <div className="kpi-value">{stats.pending_approvals}</div>
          <div className="kpi-foot">human-in-the-loop gates</div>
        </div>
        <div className="kpi success">
          <div className="kpi-icon"><Timer size={18} /></div>
          <div className="kpi-label">Mean time to respond</div>
          <div className="kpi-value">{stats.mttr_minutes}<span style={{ fontSize: 14 }}>m</span></div>
          <div className="kpi-foot">{stats.automation_rate}% actions automated</div>
        </div>
      </div>

      <div className="grid grid-32">
        <div className="stack">
          <div className="grid grid-2">
            <Card title="Finding severity distribution" icon={<Radar size={15} color="#22d3ee" />}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 160, height: 160, position: 'relative' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={severityData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {severityData.map((entry) => (
                          <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] ?? '#64748b'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#111c30', border: '1px solid #1d2b42', borderRadius: 8, fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', pointerEvents: 'none' }}>
                    <div style={{ fontSize: 24, fontWeight: 650 }}>{stats.total_findings}</div>
                    <div className="tiny faint upper">total</div>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  {severityData.map((s) => (
                    <div className="stat-row" key={s.name}>
                      <span className="label" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Dot tone={s.name} /> <span style={{ textTransform: 'capitalize' }}>{s.name}</span>
                      </span>
                      <span className="value">{s.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card title="Signals by source" icon={<ActivityIcon size={15} color="#22d3ee" />}>
              <div style={{ height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sourceData} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      width={72}
                      tick={{ fill: '#8b9cb6', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(34,211,238,0.05)' }}
                      contentStyle={{ background: '#111c30', border: '1px solid #1d2b42', borderRadius: 8, fontSize: 11 }}
                    />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={13} fill="#22d3ee">
                      {sourceData.map((_, i) => (
                        <Cell key={i} fill={i % 2 === 0 ? '#22d3ee' : '#6366f1'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="muted tiny" style={{ marginTop: 4 }}>
                Normalized into a single graph model before reasoning.
              </div>
            </Card>
          </div>

          <Card
            title="Activity stream"
            icon={<ActivityIcon size={15} color="#22d3ee" />}
            actions={<button className="btn btn-ghost btn-sm" onClick={() => onNavigate('remediation')}>View response <ArrowUpRight size={12} /></button>}
          >
            <div className="activity-list">
              {activity.slice(0, 7).map((a, i) => (
                <div className="activity-item" key={i}>
                  <div className="activity-rail">
                    <Dot tone={a.level === 'danger' ? 'critical' : a.level === 'warning' ? 'medium' : 'success'} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="activity-text">{a.text}</div>
                    <div className="activity-ts mono">
                      {fmtTime(a.ts)} · {tenantName(a.tenant_id)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card
            title="Active response"
            icon={<ShieldCheck size={15} color="#f59e0b" />}
            actions={<button className="btn btn-ghost btn-sm" onClick={() => onNavigate('remediation')}>Open queue <ArrowUpRight size={12} /></button>}
          >
            {activeRuns.length === 0 ? (
              <div className="empty">No active remediations.</div>
            ) : (
              <div className="stack" style={{ gap: 12 }}>
                {activeRuns.map((r) => (
                  <div
                    key={r.id}
                    className="card clickable"
                    style={{ padding: 13, cursor: 'pointer', background: 'rgba(255,255,255,0.015)' }}
                    onClick={() => onOpenRemediation(r.id)}
                  >
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <span className="mono tiny" style={{ color: '#22d3ee' }}>{r.id}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 550, margin: '7px 0 9px' }}>{r.title}</div>
                    <div className="progress">
                      <div
                        className={`progress-bar ${r.status === 'awaiting_approval' ? 'warning' : ''}`}
                        style={{ width: `${(r.steps.filter((s) => s.status === 'done').length / r.steps.length) * 100}%` }}
                      />
                    </div>
                    <div className="row tiny faint" style={{ marginTop: 7, justifyContent: 'space-between' }}>
                      <span>{r.steps.filter((s) => s.status === 'done').length}/{r.steps.length} steps</span>
                      <span>{tenantName(r.tenant_id)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Tenant posture" icon={<ShieldCheck size={15} color="#22d3ee" />}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Customer</th><th>Risk</th><th>Coverage</th><th>Findings</th></tr>
                </thead>
                <tbody>
                  {tenants.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div style={{ fontWeight: 550 }}>{t.name}</div>
                        <div className="mono faint" style={{ fontSize: 10 }}>{t.account_id}</div>
                      </td>
                      <td><SeverityBadge severity={t.risk} /></td>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <div className="progress" style={{ width: 54 }}><div className="progress-bar" style={{ width: `${t.coverage}%` }} /></div>
                          <span className="mono tiny">{t.coverage}%</span>
                        </div>
                      </td>
                      <td className="mono">{t.open_findings}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
