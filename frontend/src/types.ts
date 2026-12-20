export type Severity = 'critical' | 'high' | 'medium' | 'low'
export type StepStatus = 'pending' | 'running' | 'done' | 'rolled_back'
export type RemediationStatus =
  | 'awaiting_approval'
  | 'approved'
  | 'running'
  | 'completed'
  | 'rejected'
  | 'rolled_back'

export interface Tenant {
  id: string
  name: string
  alias: string
  industry: string
  org_id: string
  ou: string
  account_id: string
  region: string
  status: string
  risk: Severity
  compliance: string[]
  coverage: number
  open_findings: number
  services: string[]
  onboarded_at: string
  data_residency: string
  isolation: string
}

export interface Finding {
  id: string
  tenant_id: string
  source: string
  type: string
  title: string
  severity: Severity
  score: number
  resource: string
  region: string
  account_id: string
  status: string
  first_seen: string
  last_seen: string
  control: string
  tags: string[]
}

export interface Evidence {
  id: string
  source: string
  key: string
  value: string
  ts: string
}

export interface TraceStep {
  n: number
  title: string
  tool: string
  status: StepStatus
  duration_ms: number
  detail: string
}

export interface Recommendation {
  id: string
  action: string
  priority: string
  playbook: string
  risk: string
}

export interface Investigation {
  id: string
  tenant_id: string
  title: string
  severity: Severity
  status: string
  trigger: string
  model: string
  started_at: string
  duration_ms: number
  tokens: number
  confidence: number
  analyst: string
  summary: string
  root_cause: string
  mitre: string[]
  blast_radius: {
    accounts: number
    resources: number
    data_classification: string
    estimated_records: number
    lateral_movement: string
  }
  evidence: Evidence[]
  steps: TraceStep[]
  recommendations: Recommendation[]
  chat: { role: string; text: string }[]
}

export interface RemediationStep {
  n: number
  name: string
  service: string
  action: string
  status: StepStatus
  duration_ms: number
  detail: string
}

export interface Remediation {
  id: string
  tenant_id: string
  title: string
  playbook_id: string
  playbook_name: string
  trigger: string
  severity: Severity
  status: RemediationStatus
  risk: string
  requested_by: string
  requested_at: string
  approver: string | null
  approved_at: string | null
  note: string
  steps: RemediationStep[]
  audit: { ts: string; actor: string; event: string }[]
}

export interface Playbook {
  id: string
  name: string
  version: string
  category: string
  steps: number
  avg_duration: string
  risk: string
}

export interface Activity {
  ts: string
  kind: string
  tenant_id: string
  text: string
  level: string
}

export interface Stats {
  tenants: number
  protected_accounts: number
  total_findings: number
  critical_findings: number
  open_investigations: number
  completed_investigations: number
  pending_approvals: number
  active_remediations: number
  completed_remediations: number
  mttr_minutes: number
  automation_rate: number
  mean_confidence: number
  by_severity: Record<string, number>
  by_source: Record<string, number>
  coverage: number
}
