import type {
  Activity,
  Finding,
  Investigation,
  Playbook,
  Remediation,
  Stats,
  Tenant,
} from './types'

const BASE = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

const t = (tenant: string) => `tenant=${encodeURIComponent(tenant)}`

export const api = {
  tenants: () => request<Tenant[]>('/tenants'),
  stats: (tenant: string) => request<Stats>(`/stats?${t(tenant)}`),
  findings: (tenant: string) => request<Finding[]>(`/findings?${t(tenant)}`),
  investigations: (tenant: string) => request<Investigation[]>(`/investigations?${t(tenant)}`),
  investigation: (id: string, tenant: string) =>
    request<Investigation>(`/investigations/${id}?${t(tenant)}`),
  remediations: (tenant: string) => request<Remediation[]>(`/remediations?${t(tenant)}`),
  remediation: (id: string, tenant: string) =>
    request<Remediation>(`/remediations/${id}?${t(tenant)}`),
  playbooks: () => request<Playbook[]>('/playbooks'),
  activity: (tenant: string) => request<Activity[]>(`/activity?${t(tenant)}&limit=12`),

  investigate: (findingId: string, tenant: string) =>
    request<Investigation>(`/investigations/from-finding/${findingId}`, {
      method: 'POST',
      body: JSON.stringify({ tenant_id: tenant }),
    }),
  ask: (id: string, tenant: string, question: string) =>
    request<{ answer: string }>(`/investigations/${id}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question, tenant_id: tenant }),
    }),
  remediationFromRecommendation: (
    tenant: string,
    investigationId: string,
    recommendationId: string,
  ) =>
    request<Remediation>('/remediations/from-recommendation', {
      method: 'POST',
      body: JSON.stringify({
        tenant_id: tenant,
        investigation_id: investigationId,
        recommendation_id: recommendationId,
      }),
    }),
  approve: (id: string, tenant: string, approver: string) =>
    request<{ status: string }>(`/remediations/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ tenant_id: tenant, approver }),
    }),
  reject: (id: string, tenant: string, approver: string) =>
    request<{ status: string }>(`/remediations/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ tenant_id: tenant, approver }),
    }),
  rollback: (id: string, tenant: string, actor: string) =>
    request<{ status: string }>(`/remediations/${id}/rollback`, {
      method: 'POST',
      body: JSON.stringify({ tenant_id: tenant, actor }),
    }),
}
