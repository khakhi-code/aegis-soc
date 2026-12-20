"""Aegis SOC — REST API.

Run locally:  python run.py
Docs:         http://127.0.0.1:8000/docs
"""

from __future__ import annotations

from typing import Any

from fastapi import Body, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import engine
from .store import Store

app = FastAPI(
    title="Aegis SOC API",
    version="1.0.0",
    description=(
        "AI-native, multi-tenant cloud security operations API. "
        "All tenant-scoped endpoints require a `tenant` query parameter."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = Store()


class AskBody(BaseModel):
    question: str
    tenant_id: str = "*"


class ApproveBody(BaseModel):
    tenant_id: str = "*"
    approver: str = "demo.analyst@aegis.security"


class RejectBody(BaseModel):
    tenant_id: str = "*"
    approver: str = "demo.analyst@aegis.security"


class RollbackBody(BaseModel):
    tenant_id: str = "*"
    actor: str = "demo.analyst@aegis.security"


class InvestigateBody(BaseModel):
    tenant_id: str = "*"


class RemediationBody(BaseModel):
    tenant_id: str
    investigation_id: str
    recommendation_id: str


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "healthy", "service": "aegis-soc-api", "version": "1.0.0"}


@app.get("/api/tenants")
def tenants() -> list[dict[str, Any]]:
    return store.list_tenants()


@app.get("/api/users")
def users() -> list[dict[str, Any]]:
    return store.list_users()


@app.get("/api/stats")
def stats(tenant: str = Query("*")) -> dict[str, Any]:
    return store.stats(tenant)


@app.get("/api/findings")
def findings(
    tenant: str = Query("*"),
    severity: str | None = None,
    source: str | None = None,
    status: str | None = None,
) -> list[dict[str, Any]]:
    return store.list_findings(tenant, severity, source, status)


@app.get("/api/findings/{finding_id}")
def finding(finding_id: str, tenant: str = Query("*")) -> dict[str, Any]:
    row = store.get_finding(finding_id, tenant)
    if not row:
        raise HTTPException(404, "Finding not found in this tenant scope")
    return row


@app.post("/api/investigations/from-finding/{finding_id}", status_code=201)
def investigate_finding(finding_id: str, body: InvestigateBody) -> dict[str, Any]:
    finding = store.get_finding(finding_id, body.tenant_id)
    if not finding:
        raise HTTPException(404, "Finding not found in this tenant scope")
    return engine.create_investigation(store, finding)


@app.get("/api/investigations")
def investigations(tenant: str = Query("*")) -> list[dict[str, Any]]:
    return store.list_investigations(tenant)


@app.get("/api/investigations/{inv_id}")
def investigation(inv_id: str, tenant: str = Query("*")) -> dict[str, Any]:
    row = store.get_investigation(inv_id, tenant)
    if not row:
        raise HTTPException(404, "Investigation not found in this tenant scope")
    return row


@app.post("/api/investigations/{inv_id}/ask")
def ask(inv_id: str, body: AskBody) -> dict[str, str]:
    inv = store.get_investigation(inv_id, body.tenant_id)
    if not inv:
        raise HTTPException(404, "Investigation not found in this tenant scope")
    store.append_chat(inv_id, "user", body.question)
    answer = engine.answer_question(inv, body.question)
    store.append_chat(inv_id, "assistant", answer)
    return {"answer": answer}


@app.get("/api/playbooks")
def playbooks() -> list[dict[str, Any]]:
    return store.list_playbooks()


@app.get("/api/remediations")
def remediations(tenant: str = Query("*")) -> list[dict[str, Any]]:
    return store.list_remediations(tenant)


@app.get("/api/remediations/{rem_id}")
def remediation(rem_id: str, tenant: str = Query("*")) -> dict[str, Any]:
    row = store.get_remediation(rem_id, tenant)
    if not row:
        raise HTTPException(404, "Remediation not found in this tenant scope")
    return row


@app.post("/api/remediations/from-recommendation", status_code=201)
def remediation_from_recommendation(body: RemediationBody) -> dict[str, Any]:
    inv = store.get_investigation(body.investigation_id, body.tenant_id)
    if not inv:
        raise HTTPException(404, "Investigation not found in this tenant scope")
    rec = next((r for r in inv.get("recommendations", []) if r["id"] == body.recommendation_id), None)
    if not rec:
        raise HTTPException(404, "Recommendation not found")
    return engine.create_remediation(
        store=store,
        tenant_id=body.tenant_id,
        title=rec["action"],
        playbook_id=rec["playbook"],
        trigger=f"{inv['id']} / {rec['id']}",
        severity=inv["severity"],
        risk=rec["risk"],
    )


@app.post("/api/remediations/{rem_id}/approve")
def approve(rem_id: str, body: ApproveBody) -> dict[str, str]:
    run = store.get_remediation(rem_id, body.tenant_id)
    if not run:
        raise HTTPException(404, "Remediation not found in this tenant scope")
    if run["status"] != "awaiting_approval":
        raise HTTPException(409, f"Remediation is {run['status']}, not awaiting approval")
    engine.approve_and_execute(store, rem_id, body.tenant_id, body.approver)
    return {"status": "approved", "message": "Execution started"}


@app.post("/api/remediations/{rem_id}/reject")
def reject(rem_id: str, body: RejectBody) -> dict[str, str]:
    run = store.get_remediation(rem_id, body.tenant_id)
    if not run:
        raise HTTPException(404, "Remediation not found in this tenant scope")
    if run["status"] != "awaiting_approval":
        raise HTTPException(409, f"Remediation is {run['status']}, not awaiting approval")
    engine.reject(store, rem_id, body.tenant_id, body.approver)
    return {"status": "rejected", "message": "Execution rejected"}


@app.post("/api/remediations/{rem_id}/rollback")
def rollback(rem_id: str, body: RollbackBody) -> dict[str, str]:
    run = store.get_remediation(rem_id, body.tenant_id)
    if not run:
        raise HTTPException(404, "Remediation not found in this tenant scope")
    if run["status"] not in ("completed", "running", "approved"):
        raise HTTPException(409, f"Cannot roll back a {run['status']} run")
    engine.rollback(store, rem_id, body.tenant_id, body.actor)
    return {"status": "rolled_back", "message": "Rollback executed"}


@app.get("/api/activity")
def activity(tenant: str = Query("*"), limit: int = 12) -> list[dict[str, Any]]:
    return store.list_activity(tenant, limit)
