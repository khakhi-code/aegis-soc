import { BookOpen, GitBranch, Play, ShieldCheck, Workflow } from 'lucide-react'
import type { Playbook } from '../types'
import { Card } from './ui'

export default function Automation({ playbooks }: { playbooks: Playbook[] }) {
  return (
    <>
      <div className="page-head">
        <div className="grow">
          <h1 className="page-title">Response Playbooks</h1>
          <p className="page-subtitle">
            Versioned, tested automation modules that the reasoning engine can propose and the response engine can execute.
          </p>
        </div>
        <div className="page-actions"><span className="badge badge-purple"><Workflow size={12} /> {playbooks.length} active</span></div>
      </div>

      <div className="grid grid-2">
        {playbooks.map((p) => (
          <Card key={p.id}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="playbook-icon"><GitBranch size={18} /></div>
              <div style={{ flex: 1 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 600 }}>{p.name}</span>
                  <span className="badge badge-neutral">v{p.version}</span>
                </div>
                <div className="mono tiny" style={{ color: '#22d3ee', marginTop: 4 }}>{p.id}</div>
              </div>
            </div>
            <div className="grid grid-3" style={{ margin: '16px 0 10px' }}>
              <div><div className="kpi-label">Steps</div><div className="mono" style={{ marginTop: 4 }}>{p.steps}</div></div>
              <div><div className="kpi-label">Avg duration</div><div className="mono" style={{ marginTop: 4 }}>{p.avg_duration}</div></div>
              <div><div className="kpi-label">Risk tier</div><div className="mono tiny" style={{ marginTop: 6 }}>{p.risk}</div></div>
            </div>
            <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
              <span className="badge badge-info">{p.category}</span>
              <span className="tiny faint">Approval gate: {p.risk === 'high-impact' ? 'required' : 'conditional'}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <Card title="How the engine works" icon={<Play size={15} color="#22d3ee" />}>
          <div className="stack" style={{ gap: 13 }}>
            {[
              ['1. Reason', 'The investigation agent correlates normalized signals into an entity graph, enriches with threat intelligence and reconstructs a timeline.'],
              ['2. Propose', 'It maps MITRE techniques, quantifies blast radius and drafts only the playbooks that fit the evidence.'],
              ['3. Gate', 'High-impact actions require a named approver. Low-impact actions can run under a pre-approved change window.'],
              ['4. Execute & verify', 'A state machine runs each step with scoped STS credentials, asserts post-conditions and retains a rollback snapshot.'],
            ].map(([title, detail]) => (
              <div key={title}>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>{title}</div>
                <div className="tiny muted" style={{ lineHeight: 1.7 }}>{detail}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Production mappings" icon={<ShieldCheck size={15} color="#34d399" />}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Demo component</th><th>AWS production service</th></tr></thead>
              <tbody>
                {[
                  ['Finding ingestion', 'Security Hub · GuardDuty · Inspector · CloudTrail'],
                  ['Event bus', 'EventBridge · SQS · Lambda'],
                  ['Reasoning agent', 'Amazon Bedrock Agents · AgentCore · MCP'],
                  ['Response workflow', 'Step Functions · Lambda · SSM'],
                  ['Identity boundary', 'AWS Organizations · Control Tower · IAM · STS'],
                  ['Storage', 'Aurora PostgreSQL · ElastiCache Redis'],
                  ['Delivery', 'Terraform · ECS · GitHub Actions'],
                ].map(([a, b]) => (
                  <tr key={a}><td className="muted">{a}</td><td className="mono tiny">{b}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row tiny faint" style={{ marginTop: 12, gap: 6 }}><BookOpen size={12} /> See PROPOSAL.md for the full production architecture.</div>
        </Card>
      </div>
    </>
  )
}
