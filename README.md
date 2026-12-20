# Aegis — AI-Native Cloud Security Operations (interactive demo)

A runnable, production-shaped SaaS console that demonstrates the core of the platform:

- **Multi-tenant command center** — severity, sources, posture, approvals and live activity.
- **AI investigations** — reasoning trace, evidence ledger, root cause, MITRE mapping, blast radius, confidence and grounded Q&A.
- **Automated remediation** — draft → approval gate → step-by-step execution → verification → rollback, with an audit trail.
- **Playbooks** — versioned response modules and their AWS production mappings.

Everything runs locally with synthetic, realistic data. No AWS credentials, no cloud cost, no network required after dependency install.

> The written proposal is in [`PROPOSAL.md`](PROPOSAL.md). It begins with the required token `AWS-SOC-BUILDER`.

---

## 1. Quick start (Windows PowerShell)

You need **Python 3.10+** and **Node.js 18+**.

### Terminal 1 — API

```powershell
cd "D:\portfolios\SAAS project\backend"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

API: <http://127.0.0.1:8000> · interactive docs: <http://127.0.0.1:8000/docs>

### Terminal 2 — Console

```powershell
cd "D:\portfolios\SAAS project\frontend"
npm install
npm run dev
```

Console: <http://localhost:5173>

Open <http://localhost:5173> in your browser. Select a tenant in the top-right dropdown to scope every view.

**Tip:** run `.\run-demo.ps1` from the project root to launch both servers in separate windows.

---

## 2. Demo walkthrough (what to show the client)

Use **Northwind Financial** as the tenant — it has the richest scenario.

### Scenario A — AI investigation

1. Go to **AI Investigations** → open `INV-2026-0142` ("Credential compromise and data exfiltration chain").
2. Point out: executive summary, root cause, **six-step reasoning trace** (tool calls, durations, evidence), **evidence ledger**, MITRE techniques, blast radius, 94% confidence ring.
3. In **Ask Aegis**, click *"Was any data exfiltrated?"* — the answer is grounded in the VPC Flow Logs and CloudTrail evidence records.
4. In **Recommended response**, click **Draft remediation** on the P0 recommendation. This creates a new run and opens it.

### Scenario B — Automated remediation

1. The new run is in **awaiting approval**. Note the risk tier and the human-in-the-loop banner.
2. Click **Approve & Execute**. The state machine runs each of the five steps live — the timeline turns green step by step and the audit trail grows.
3. Once complete, click **Roll back** to show the compensation path.

### Scenario C — Full lifecycle from a raw signal

1. Go to **Findings**, pick any finding, click **Investigate**.
2. Watch a new investigation progress from `investigating` to `completed` (the UI polls every 2.5 s).
3. Open it to see the generated trace and recommendations.

### Scenario D — Tenant isolation

1. Switch the tenant dropdown to **Helios Health Systems** and then **All tenants**.
2. Notice that findings, investigations, remediations, activity and statistics change scope. A foreign resource ID returns **404**, not data.

---

## 3. Project structure

```
SAAS project/
├── PROPOSAL.md                 # written technical proposal (AWS-SOC-BUILDER)
├── README.md                   # this file
├── run-demo.ps1                # starts both servers
├── backend/
│   ├── requirements.txt
│   ├── run.py                  # uvicorn entry point
│   └── app/
│       ├── seed.py             # synthetic tenants, findings, investigations, playbooks, runs
│       ├── store.py            # thread-safe, tenant-scoped in-memory store
│       ├── engine.py           # investigation + remediation simulators (state machines)
│       └── main.py             # FastAPI routes (22 endpoints)
└── frontend/
    ├── package.json
    ├── vite.config.ts          # proxies /api to the backend
    ├── index.html
    └── src/
        ├── App.tsx             # shell, tenant scope, polling, actions
        ├── api.ts              # typed REST client
        ├── types.ts
        ├── utils.ts
        ├── styles.css          # design system
        └── components/         # Overview, Investigations, Remediation, Findings,
                                # Tenants, Automation, ui
```

### API surface (abridged)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness |
| GET | `/api/tenants` | Tenant registry |
| GET | `/api/stats?tenant=` | Aggregated posture metrics |
| GET | `/api/findings?tenant=&severity=&source=` | Normalized findings |
| POST | `/api/investigations/from-finding/{id}` | Start an investigation |
| GET | `/api/investigations/{id}` | Full investigation with trace |
| POST | `/api/investigations/{id}/ask` | Grounded Q&A |
| POST | `/api/remediations/from-recommendation` | Draft a playbook run |
| POST | `/api/remediations/{id}/approve` | Approve and start execution |
| POST | `/api/remediations/{id}/rollback` | Roll back a run |
| GET | `/api/activity?tenant=` | Activity stream |

Full schema and try-it interface: <http://127.0.0.1:8000/docs>.

---

## 4. Notes

- **State is in memory and resets when the backend restarts.** Restart `python run.py` to restore the pristine seed data (including the pending approval on `REM-2026-0088`).
- All data is synthetic. ARNs, account IDs and IPs are illustrative.
- The production mapping of each component is documented in `PROPOSAL.md` §11 and in the **Playbooks → Production mappings** panel of the console.
- Build check: `npm run build` in `frontend/` (TypeScript type-check + Vite production bundle).

## 5. Linux / macOS

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python run.py

# in another terminal
cd frontend
npm install
npm run dev
```
