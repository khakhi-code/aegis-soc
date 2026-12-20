import { Building2, Check, Cloud, LockKeyhole, Network, Shield } from 'lucide-react'
import type { Tenant } from '../types'
import { fmtDate } from '../utils'
import { Card, SeverityBadge, StatusBadge } from './ui'

export default function Tenants({ tenants }: { tenants: Tenant[] }) {
  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">Tenant Control Plane</h1>
          <p className="page-subtitle">
            Customer environments onboarded through AWS Organizations with isolated data and scoped cross-account roles.
          </p>
        </div>
        <div className="page-actions">
          <span className="badge badge-info"><LockKeyhole size={12} /> Row-level isolation enforced</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
          {[
            ['Amazon GuardDuty', true],
            ['AWS Security Hub', true],
            ['Amazon Inspector', true],
            ['AWS CloudTrail', true],
            ['AWS Organizations', true],
            ['STS role boundary', true],
          ].map(([name, enabled]) => (
            <div className="row" key={name as string}>
              <Check size={14} color="#34d399" />
              <span className="tiny muted">{name as string}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-2">
        {tenants.map((t) => (
          <Card key={t.id} className="tenant-card">
            <div className="tenant-head">
              <div className="tenant-logo">{t.name.slice(0, 2).toUpperCase()}</div>
              <div style={{ flex: 1 }}>
                <div className="tenant-name">{t.name}</div>
                <div className="tenant-alias">{t.alias} · {t.industry}</div>
              </div>
              <StatusBadge status={t.status} />
            </div>

            <div className="grid grid-2" style={{ gap: 10 }}>
              <div className="stat-row"><span className="label">Account</span><span className="value">{t.account_id}</span></div>
              <div className="stat-row"><span className="label">Region</span><span className="value">{t.region}</span></div>
              <div className="stat-row"><span className="label">Risk</span><span className="value"><SeverityBadge severity={t.risk} /></span></div>
              <div className="stat-row"><span className="label">Findings</span><span className="value">{t.open_findings}</span></div>
            </div>

            <div>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 7 }}>
                <span className="tiny muted">Detection coverage</span>
                <span className="mono tiny">{t.coverage}%</span>
              </div>
              <div className="progress"><div className="progress-bar" style={{ width: `${t.coverage}%` }} /></div>
            </div>

            <div>
              <div className="section-label" style={{ marginBottom: 7 }}>Compliance</div>
              {t.compliance.map((c) => <span className="chip" key={c}>{c}</span>)}
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
              <span className="tiny faint row" style={{ gap: 5 }}><Network size={12} /> {t.org_id}</span>
              <span className="tiny faint row" style={{ gap: 5 }}><Shield size={12} /> {t.isolation} isolation</span>
              <span className="tiny faint row" style={{ gap: 5 }}><Cloud size={12} /> {t.data_residency}</span>
            </div>

            <div className="row tiny faint" style={{ gap: 5, borderTop: '1px solid var(--border-soft)', paddingTop: 10 }}>
              <Building2 size={12} /> {t.ou} · onboarded {fmtDate(t.onboarded_at)}
            </div>
          </Card>
        ))}
      </div>
    </>
  )
}
