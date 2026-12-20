import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  BrainCircuit,
  Building2,
  GitBranch,
  LayoutDashboard,
  Radar,
  Shield,
  Workflow,
} from 'lucide-react'
import { api } from './api'
import Automation from './components/Automation'
import Findings from './components/Findings'
import Investigations from './components/Investigations'
import Overview from './components/Overview'
import Remediation from './components/Remediation'
import Tenants from './components/Tenants'
import type {
  Activity as ActivityType,
  Finding,
  Investigation,
  Playbook,
  Remediation as RemediationType,
  Stats,
  Tenant,
} from './types'
import { CheckCircle2 } from 'lucide-react'

type View = 'overview' | 'investigations' | 'remediation' | 'findings' | 'tenants' | 'automation'

const APPROVER = 'demo.analyst@aegis.security'

const NAV: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Command Center', icon: LayoutDashboard },
  { id: 'investigations', label: 'AI Investigations', icon: BrainCircuit },
  { id: 'remediation', label: 'Automated Response', icon: GitBranch },
  { id: 'findings', label: 'Findings', icon: Radar },
  { id: 'tenants', label: 'Tenants', icon: Building2 },
  { id: 'automation', label: 'Playbooks', icon: Workflow },
]

const VIEW_LABEL: Record<View, string> = {
  overview: 'Command Center',
  investigations: 'AI Investigations',
  remediation: 'Automated Response',
  findings: 'Findings',
  tenants: 'Tenants',
  automation: 'Playbooks',
}

type Data = {
  tenants: Tenant[]
  stats: Stats | null
  findings: Finding[]
  investigations: Investigation[]
  remediations: RemediationType[]
  playbooks: Playbook[]
  activity: ActivityType[]
}

const EMPTY: Data = {
  tenants: [],
  stats: null,
  findings: [],
  investigations: [],
  remediations: [],
  playbooks: [],
  activity: [],
}

export default function App() {
  const [view, setView] = useState<View>('overview')
  const [tenant, setTenant] = useState('tn-northwind')
  const [data, setData] = useState<Data>(EMPTY)
  const [selectedInv, setSelectedInv] = useState<string | null>(null)
  const [selectedRem, setSelectedRem] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async () => {
    try {
      const [tenants, stats, findings, investigations, remediations, playbooks, activity] =
        await Promise.all([
          api.tenants(),
          api.stats(tenant),
          api.findings(tenant),
          api.investigations(tenant),
          api.remediations(tenant),
          api.playbooks(),
          api.activity(tenant),
        ])
      setData({ tenants, stats, findings, investigations, remediations, playbooks, activity })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to reach the Aegis API')
    }
  }, [tenant])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const id = setInterval(() => void load(), 2500)
    return () => clearInterval(id)
  }, [load])

  const notify = (message: string) => {
    setToast(message)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3800)
  }

  const go = (next: View, id?: string) => {
    setView(next)
    if (next === 'investigations') setSelectedInv(id ?? null)
    if (next === 'remediation') setSelectedRem(id ?? null)
    document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const tenantName = (id: string) => {
    if (id === '*') return 'All tenants'
    return data.tenants.find((t) => t.id === id)?.name ?? id
  }

  const handleInvestigate = async (findingId: string) => {
    try {
      const inv = await api.investigate(findingId, tenant)
      notify(`${inv.id} started — reasoning agent is correlating signals`)
      go('investigations', inv.id)
      await load()
    } catch (e) {
      notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    }
  }

  const handleAsk = async (id: string, question: string) => {
    try { await api.ask(id, tenant, question); await load() }
    catch (e) { notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`) }
  }

  const handleRemediate = async (investigationId: string, recommendationId: string) => {
    try {
      const run = await api.remediationFromRecommendation(tenant, investigationId, recommendationId)
      notify(`${run.id} drafted — awaiting approval`)
      go('remediation', run.id)
      await load()
    } catch (e) {
      notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    }
  }

  const handleApprove = async (id: string) => {
    try { await api.approve(id, tenant, APPROVER); notify(`${id} approved — execution started`); await load() }
    catch (e) { notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`) }
  }

  const handleReject = async (id: string) => {
    try { await api.reject(id, tenant, APPROVER); notify(`${id} rejected — no changes applied`); await load() }
    catch (e) { notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`) }
  }

  const handleRollback = async (id: string) => {
    try { await api.rollback(id, tenant, APPROVER); notify(`${id} rolled back`); await load() }
    catch (e) { notify(`Failed: ${e instanceof Error ? e.message : 'unknown error'}`) }
  }

  const pending = data.remediations.filter((r) => r.status === 'awaiting_approval').length
  const openInv = data.investigations.filter((i) => i.status === 'investigating').length

  if (!data.stats && !error) {
    return <div className="loading"><div className="spinner" /><span>Connecting to Aegis control plane…</span></div>
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Shield size={20} strokeWidth={2.4} /></div>
          <div>
            <div className="brand-name">AEGIS</div>
            <div className="brand-sub">Security Operations</div>
          </div>
        </div>

        <div className="nav-label">Operations</div>
        <nav className="nav">
          {NAV.map((item) => {
            const Icon = item.icon
            const count = item.id === 'remediation' ? pending : item.id === 'investigations' ? openInv : 0
            return (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? 'active' : ''}`}
                onClick={() => go(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {count > 0 && <span className={`nav-count ${item.id === 'investigations' ? 'calm' : ''}`}>{count}</span>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-card">
          <div className="tiny upper faint">Platform health</div>
          <div className="health-row">
            <span className="tiny muted">All detectors</span>
            <span className="badge badge-success" style={{ fontSize: 9 }}>OPERATIONAL</span>
          </div>
          <div className="health-row">
            <span className="tiny muted">Tenant isolation</span>
            <span className="tiny" style={{ color: '#34d399' }}>ENFORCED</span>
          </div>
          <div className="health-row">
            <span className="tiny muted">Engine</span>
            <span className="mono tiny">v3.2</span>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="crumb">Aegis <span style={{ margin: '0 7px', color: '#334155' }}>/</span> <strong>{VIEW_LABEL[view]}</strong></div>
          <div className="topbar-right">
            <span className="live-pill"><span className="pulse" /> Live</span>
            <label className="tenant-picker">
              <Building2 size={14} color="#22d3ee" />
              <select value={tenant} onChange={(e) => { setTenant(e.target.value); setSelectedInv(null); setSelectedRem(null) }}>
                <option value="*">All tenants</option>
                {data.tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <div className="avatar" title={APPROVER}>DA</div>
          </div>
        </header>

        <main className="content">
          {error && (
            <div className="info-banner">
              <Activity size={18} color="#f59e0b" />
              <div style={{ flex: 1 }}>
                <div className="info-banner-title">Backend unavailable</div>
                <div className="info-banner-text">{error} — start the API with <span className="mono">python run.py</span> in the backend folder.</div>
              </div>
              <button className="btn btn-sm" onClick={() => void load()}>Retry</button>
            </div>
          )}

          {view === 'overview' && data.stats && (
            <Overview
              stats={data.stats}
              remediations={data.remediations}
              activity={data.activity}
              tenants={data.tenants}
              onNavigate={(v) => go(v as View)}
              onOpenRemediation={(id) => go('remediation', id)}
            />
          )}
          {view === 'investigations' && (
            <Investigations
              investigations={data.investigations}
              selectedId={selectedInv}
              tenantName={tenantName}
              onSelect={(id) => setSelectedInv(id)}
              onBack={() => setSelectedInv(null)}
              onAsk={handleAsk}
              onRemediate={handleRemediate}
            />
          )}
          {view === 'remediation' && (
            <Remediation
              remediations={data.remediations}
              selectedId={selectedRem}
              tenantName={tenantName}
              onSelect={(id) => setSelectedRem(id)}
              onBack={() => setSelectedRem(null)}
              onApprove={handleApprove}
              onReject={handleReject}
              onRollback={handleRollback}
            />
          )}
          {view === 'findings' && (
            <Findings findings={data.findings} tenantName={tenantName} onInvestigate={handleInvestigate} />
          )}
          {view === 'tenants' && <Tenants tenants={data.tenants} />}
          {view === 'automation' && <Automation playbooks={data.playbooks} />}
        </main>
      </div>

      {toast && (
        <div className="toast"><CheckCircle2 size={15} color="#34d399" /> {toast}</div>
      )}
    </div>
  )
}
