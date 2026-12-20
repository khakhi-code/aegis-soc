AWS-SOC-BUILDER

# Technical proposal — Aegis: an AI-native, multi-tenant cloud security operations platform

## 1. Understanding the assignment

The requirement is a commercial, AWS-native managed security operations product that serves several independent customers from one platform while keeping their data and access boundaries strictly separated. It must ingest native AWS security signals, correlate them into incidents, explain root cause with AI, and execute approved remediation — with the operational rigour that a real SOC demands (evidence, approvals, audit, rollback, testing).

I approach this as a product engineering problem, not a collection of Lambda functions. The three hard problems are:

1. **Isolation at every layer** — a single deployment must never leak one tenant's findings, identities or actions into another's view.
2. **Explainable autonomy** — an agent that proposes action must show its evidence, its reasoning and its uncertainty, and must be constrained by policy.
3. **Safe actuation** — automation that changes production infrastructure needs risk tiering, human gates, scoped credentials, verification and a rollback path.

The working demo in this repository is a production-shaped slice of the platform: the same API contracts, data model, state machines and UI that the AWS implementation uses, with the AWS calls replaced by deterministic simulators so it runs locally with no credentials or cost.

## 2. Product shape

**Aegis** is a control plane plus per-customer data planes:

- **Control plane** — tenant registry, identity federation, policy engine, playbook catalogue, investigation orchestrator, response state machines, audit and billing metering.
- **Data plane** — one isolated set of detectors, event buses, queues, findings store and response workers per customer account (or per OU for smaller customers).
- **Operator console** — React/TypeScript single-page app for analysts: command center, investigations, response queue, findings, tenants and playbooks.

A customer sees only their own data. An operator with a platform role can switch scope explicitly; every API call carries the tenant context and every query is scoped server-side.

## 3. Target AWS architecture

```
 Customers (AWS Organizations / Control Tower accounts)
   ├── Security Hub ─┐
   ├── GuardDuty ────┤
   ├── Inspector ────┼──► EventBridge (per-account) ──► SQS (encrypted, DLQ)
   ├── CloudTrail ───┤                                      │
   └── Config ───────┘                                      ▼
                                                 Lambda: normalize + dedupe
                                                      │
                        ┌───────────────────────────────┤
                        ▼                               ▼
              Aurora PostgreSQL (RLS)          Redis (entity graph/cache)
                        │                               │
                        └──────────────► Bedrock AgentCore / Agents
                                              (MCP tool gateway)
                                                      │
                                       investigation + root cause + recommendations
                                                      │
                                                      ▼
                                       Step Functions (response state machine)
                                       ├── approval task (human gate)
                                       ├── Lambda workers (scoped STS role)
                                       ├── verification task
                                       └── rollback branch
                                                      │
                                                      ▼
                                       audit log (immutable S3 + CloudTrail)
```

**Detection ingested:** AWS Security Hub findings (including CIS and FSBP controls), GuardDuty findings, Inspector2 package and network findings, CloudTrail management and data events, Config compliance, VPC Flow Logs and DNS logs. All signals are normalized to one schema — source, type, severity, score, resource ARN, account, region, timestamp, MITRE tags — before correlation.

**Correlation:** an entity graph (principal, access key, source IP, instance, bucket, role, session) is built per tenant in Redis. Rules provide deterministic, fast correlation; the agent provides causal reasoning over the graph. This split means simple cases are cheap and explainable, and ambiguous cases get the full reasoning pipeline.

## 4. Multi-tenancy and isolation

This is the part I would review most aggressively in code review.

- **Account boundary:** customers are onboarded into an AWS Organization OU using Control Tower account factory. A staging stack deploys the detector roles and event routing into each member account.
- **Access boundary:** the platform assumes a per-tenant, least-privilege role via STS (`AssumeRole` with `ExternalId`, session tags and a short session duration). Read roles and remediation roles are separate; the remediation role is assumable only by the Step Functions execution role.
- **Service-control boundary:** SCPs deny disabling GuardDuty/CloudTrail, deny leaving the organization, and restrict regions. This prevents a compromised customer credential from defeating detection.
- **Data boundary:** Aurora PostgreSQL with row-level security; every table carries `tenant_id`, and every statement is executed with a `SET app.tenant_id` that RLS policies enforce. Long-lived data is encrypted with per-tenant KMS keys, stored in tenant-prefixed S3 prefixes, and retained on a per-tenant schedule.
- **Compute boundary:** ECS Fargate tasks run with `taskRole` scoped to a single tenant. Workers are single-tenant per invocation — no cross-tenant credential reuse, no shared cache keys without tenant prefixing.
- **Blast-radius caps:** the policy engine rejects any remediation whose estimated affected resources exceed a configured ceiling, regardless of approver.

The demo enforces the same rule at the API layer: every list/get is scoped by `tenant_id`, and an unknown or foreign ID returns 404 rather than leaking existence.

## 5. AI investigation engine

The engine is a Bedrock agent (AgentCore for runtime, memory and identity) with an MCP-style tool gateway. Tools are narrowly typed and return structured JSON:

`securityhub.get_findings`, `guardduty.get_findings`, `cloudtrail.lookup_events`, `vpcflow.query`, `iam.simulate_principal_policy`, `s3.get_bucket_policy`, `inspector2.list_findings`, `config.get_resource_config`.

Design decisions:

- **Reasoning trace as a first-class artifact.** Every step records tool, input, output summary, duration and evidence IDs. The console renders this as an audit timeline. An investigation without a trace is not accepted.
- **Evidence ledger.** Each claim in the summary is linked to evidence records with source and timestamp. The console Q&A answers from the ledger, not from free-form model memory.
- **Confidence calibration.** Confidence is a function of independent sources agreeing, not a model's self-report. Low confidence routes to a human analyst; high confidence can propose action.
- **Guardrails.** Tool calls are allow-listed, outputs are schema-validated, prompt-injection content from findings is treated as untrusted data, and no tool can assume a role outside the current tenant scope.
- **Cost control.** Short-context tool results, token budgets per investigation, caching of repeated enrichment, and a deterministic fast path for known signatures.

The demo shows the complete output shape: summary, root cause, MITRE mapping, blast radius, evidence ledger, six-step reasoning trace, confidence ring and grounded Q&A.

## 6. Automated remediation (SOAR)

Response is a Step Functions express/standard state machine with these states:

1. **Draft** — recommendation converted into a typed run with concrete API calls and a pre-change snapshot.
2. **Classify risk** — `low`, `medium`, `high-impact`. Low can auto-run inside an approved change window; high-impact always requires a named approver.
3. **Approval task** — human decision recorded with identity and timestamp; reject terminates with no changes.
4. **Execute** — Lambda workers using scoped STS credentials; each step is idempotent (token in DynamoDB), has a timeout, and writes its before/after state.
5. **Verify** — re-query the source of truth (e.g. confirm key inactive, SG detached, Config rule green). Failure triggers compensation.
6. **Complete or roll back** — restore snapshots, revoke changes, and mark the run with an immutable audit entry.

Every run has a rollback snapshot and a 30-day retention. The console exposes approve/reject/rollback and a step-by-step execution timeline.

## 7. API, identity and frontend

- **Backend:** Python/FastAPI, async where I/O-bound, Pydantic models for every request/response, OpenAPI generated automatically. REST endpoints are tenant-scoped and versioned (`/api/v1/...`).
- **Identity:** OIDC via Cognito or customer IdP (SSO/SAML), RBAC with roles `platform-admin`, `tenant-admin`, `analyst`, `approver`, `auditor`, `service`. Tenant context is derived from the token claim and cross-checked against the request. MFA enforced for approvers.
- **Frontend:** React 18 + TypeScript + Vite, component library built in-house, charts for posture, timelines for reasoning and execution, live polling for state changes. No tenant data is cached in browser storage.

## 8. Infrastructure, testing and delivery

- **IaC:** Terraform modules for accounts, networking, IAM/SCPs and data stores; AWS CDK for service stacks; separate state per environment. Everything is reviewable as code and applied via CI.
- **GitHub Actions:** lint, type check, unit tests, contract tests (OpenAPI schema diff), Terraform plan with policy checks, container build + scan, deploy to dev on merge, manual approval to prod.
- **Testing:** pytest unit tests for normalization/correlation/policy; contract tests for tool schemas; integration tests against LocalStack/Moto for AWS API shapes; E2E tests that exercise investigate → approve → execute → verify against a seeded environment; chaos tests for queue retries and DLQ behaviour; security scans (Bandit, Semgrep, Trivy, dependency audit).
- **Observability:** structured logs with correlation IDs, OpenTelemetry traces across event bus → agent → step function, CloudWatch dashboards and alarms on SLOs (ingest lag, investigation latency, approval wait time, remediation success rate), and a weekly cost report per tenant.

## 9. Security of the platform itself

The platform is a high-value target, so: secrets in Secrets Manager with rotation; no long-lived access keys in code; image scanning and minimal base images; ECS tasks running read-only root filesystems; network egress restricted to VPC endpoints; S3 buckets private with Block Public Access; CloudTrail and GuardDuty enabled on the platform account too; dependency pinning and SBOM; quarterly access reviews. The same controls we sell are the ones we run.

## 10. Delivery plan

| Phase | Outcome | Exit criteria |
|---|---|---|
| 0 — Foundations (weeks 1–2) | Org/Control Tower landing zone, Terraform state, CI, tenant onboarding skeleton | New test tenant onboarded by IaC only |
| 1 — Detection (weeks 3–5) | Event pipeline, normalization, findings store, console read views | All four signal sources flowing with <2 min lag |
| 2 — Investigation (weeks 6–9) | Bedrock agent, MCP tools, reasoning trace, evidence ledger, Q&A | 10 seeded scenarios produce correct root cause with trace |
| 3 — Response (weeks 10–13) | Step Functions, approvals, scoped execution, verification, rollback | E2E test passes including a rollback case |
| 4 — Hardening (weeks 14–16) | RLS verification, SCPs, SSO/RBAC, observability, load test | Isolation test suite green; SLO dashboards live |
| 5 — Pilot (ongoing) | First production tenants, feedback loop, runbook library | Pilot accepts handover |

I would demonstrate working software at the end of every phase, not only at the end of the engagement.

## 11. How the demo maps to the production build

| Demo (local, mock data) | Production (AWS) |
|---|---|
| FastAPI in-memory store | Aurora PostgreSQL + RLS, Redis, S3 |
| Seeded findings | EventBridge → SQS → Lambda normalization |
| `create_investigation` simulator | Bedrock AgentCore + MCP tool gateway |
| Reasoning trace / evidence ledger | Same contract, produced by agent tool calls |
| `approve_and_execute` thread | Step Functions + Lambda + STS |
| Rollback function | Snapshot restore state machine branch |
| Tenant query parameter | OIDC claim + RLS + per-tenant STS role |
| Playbook catalogue | Versioned IaC-defined state machines |

## 12. How I work

I am an individual engineer — no agency, no subcontracting. I take ownership of design, implementation, testing and operations. I actively use AI-assisted development to move quickly, but I read, challenge and validate every line produced; the reasoning traces and audit records in this product exist because I believe automation must be explainable before it is trusted. I make architectural decisions in writing, keep them reversible where possible, and show a running system early and often.

The demo in this repository is the first increments of that working system: it is intentionally complete in its contracts and behaviour so it can be used directly as the specification for the AWS implementation.
