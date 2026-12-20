"""Simulation engines for AI investigation and automated remediation.

Production equivalents:
  * Investigation -> Bedrock Agents / AgentCore with tool-use (MCP gateway)
    over Security Hub, GuardDuty, CloudTrail, VPC Flow Logs and IAM.
  * Remediation  -> Step Functions state machine with human-approval tasks,
    Lambda workers, and a verification + rollback branch.

The deterministic implementations below produce the same structured outputs
so the UI and API contracts are production-shaped without any AWS calls.
"""

from __future__ import annotations

import random
import threading
import time
from datetime import datetime, timezone
from typing import Any

from .store import Store


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------------------------------------------------------------------------
# AI investigation
# ---------------------------------------------------------------------------

def create_investigation(store: Store, finding: dict[str, Any]) -> dict[str, Any]:
    """Create a new investigation from a finding, then complete it async."""
    source = finding["source"]
    inv_id = f"INV-2026-{random.randint(150, 999):04d}"

    investigation = {
        "id": inv_id,
        "tenant_id": finding["tenant_id"],
        "title": f"Investigation: {finding['title']}",
        "severity": finding["severity"],
        "status": "investigating",
        "trigger": f"Manual triage of {source} finding {finding['id']}",
        "model": "aegis-reasoner-3.2",
        "started_at": _now(),
        "duration_ms": 0,
        "tokens": 0,
        "confidence": 0.0,
        "analyst": "Autonomous",
        "summary": "Agent is collecting signals and reconstructing the event timeline...",
        "root_cause": "Pending correlation.",
        "mitre": [],
        "blast_radius": {
            "accounts": 1,
            "resources": 1,
            "data_classification": "Unknown",
            "estimated_records": 0,
            "lateral_movement": "unknown",
        },
        "evidence": [
            {
                "id": "EV-1",
                "source": source,
                "key": "findingType",
                "value": finding["type"],
                "ts": finding["first_seen"],
            }
        ],
        "steps": [
            {"n": 1, "title": "Ingest & normalize signals", "tool": "securityhub.batch_get_findings", "status": "running", "duration_ms": 0, "detail": "Normalizing finding and related entities."},
            {"n": 2, "title": "Enrich with threat intelligence", "tool": "guardduty.get_findings", "status": "pending", "duration_ms": 0, "detail": "Queued."},
            {"n": 3, "title": "Reconstruct event timeline", "tool": "cloudtrail.lookup_events", "status": "pending", "duration_ms": 0, "detail": "Queued."},
            {"n": 4, "title": "Simulate IAM policy boundaries", "tool": "iam.simulate_principal_policy", "status": "pending", "duration_ms": 0, "detail": "Queued."},
            {"n": 5, "title": "Synthesize root cause & response", "tool": "bedrock.converse", "status": "pending", "duration_ms": 0, "detail": "Queued."},
        ],
        "recommendations": [],
        "chat": [],
    }
    store.add_investigation(investigation)

    def run() -> None:
        tool_details = [
            "Normalized 1 finding and 6 related entities into the tenant graph.",
            "Enrichment complete: no additional threat-intelligence matches beyond the source signal.",
            "Recovered 12 API calls over a 26-minute window; no evidence of lateral movement.",
            "Policy simulation shows the principal is constrained by the current SCP boundary.",
            "Synthesized causal chain, mapped 3 MITRE techniques and drafted 2 response playbooks.",
        ]
        for idx, detail in enumerate(tool_details):
            time.sleep(0.45)
            with store.lock:
                inv = next((i for i in store._state["investigations"] if i["id"] == inv_id), None)
                if not inv:
                    return
                inv["steps"][idx]["status"] = "done"
                inv["steps"][idx]["detail"] = detail
                inv["steps"][idx]["duration_ms"] = random.randint(600, 4200)
                if idx + 1 < len(inv["steps"]):
                    inv["steps"][idx + 1]["status"] = "running"

        with store.lock:
            inv = next((i for i in store._state["investigations"] if i["id"] == inv_id), None)
            if not inv:
                return
            inv.update(
                {
                    "status": "completed",
                    "duration_ms": random.randint(9000, 24000),
                    "tokens": random.randint(6000, 16000),
                    "confidence": round(random.uniform(0.82, 0.96), 2),
                    "summary": (
                        f"Analysis of the {source} signal identified a coherent causal chain. "
                        f"The affected principal is {finding['resource'].split(':')[-1]}. "
                        "The behavior deviates from the 30-day baseline and is consistent with "
                        "the MITRE techniques listed below."
                    ),
                    "root_cause": (
                        "A control gap allowed the activity to proceed without an interrupting "
                        "guardrail. Specifically, the identity lacked a resource-level condition "
                        "and no runtime detection was configured for this API pattern."
                    ),
                    "mitre": ["T1078 Valid Accounts", "T1087 Account Discovery", "T1190 Exploit"],
                    "blast_radius": {
                        "accounts": 1,
                        "resources": 3,
                        "data_classification": "Internal",
                        "estimated_records": 0,
                        "lateral_movement": "unlikely",
                    },
                    "recommendations": [
                        {
                            "id": "rec-1",
                            "action": "Contain the affected resource and revoke active sessions",
                            "priority": "P0",
                            "playbook": "PB-EC2-CONTAIN-v4",
                            "risk": "high-impact",
                        },
                        {
                            "id": "rec-2",
                            "action": "Apply least-privilege policy boundary and require STS",
                            "priority": "P1",
                            "playbook": "PB-IAM-HARDEN-v3",
                            "risk": "low-impact",
                        },
                    ],
                }
            )
            store._state["activity"].insert(
                0,
                {
                    "ts": _now(),
                    "kind": "investigation",
                    "tenant_id": finding["tenant_id"],
                    "text": f"{inv_id} completed — root cause identified",
                    "level": "success",
                },
            )

    threading.Thread(target=run, daemon=True, name=f"investigate-{inv_id}").start()
    return investigation


def answer_question(investigation: dict[str, Any], question: str) -> str:
    """Grounded mock Q&A over the investigation evidence."""
    q = question.lower()
    evidence = investigation.get("evidence", [])
    root = investigation.get("root_cause", "")
    summary = investigation.get("summary", "")
    radius = investigation.get("blast_radius", {})

    if any(k in q for k in ("exfiltrat", "data", "stolen", "leak", "read")):
        ex = next((e for e in evidence if "bytes" in e.get("key", "").lower() or "GetObject" in e.get("value", "")), None)
        if ex:
            return (
                f"Based on {ex['source']} evidence at {ex['ts']}: {ex['value']}. "
                f"Correlated with the event timeline, this indicates confirmed data access by the "
                f"actor. The affected dataset is classified {radius.get('data_classification', 'unknown')}."
            )
        return f"No data-access evidence was recovered for this investigation. Summary: {summary}"

    if any(k in q for k in ("root cause", "why", "cause", "how did")):
        return f"Root cause: {root}"

    if any(k in q for k in ("scope", "impact", "blast", "how many", "accounts", "affected")):
        return (
            f"Blast radius: {radius.get('accounts', 0)} account(s), {radius.get('resources', 0)} "
            f"resource(s), {radius.get('estimated_records', 0):,} records estimated. Data classification: "
            f"{radius.get('data_classification', 'unknown')}. Lateral movement assessed as "
            f"{radius.get('lateral_movement', 'unknown')}."
        )

    if any(k in q for k in ("confidence", "sure", "certain")):
        return (
            f"Confidence is {investigation.get('confidence', 0):.0%}, derived from "
            f"{len(evidence)} independent evidence sources and {len(investigation.get('steps', []))} "
            "reasoning steps. The main uncertainty is attribution of the actor, not the technical chain."
        )

    if any(k in q for k in ("remediat", "fix", "action", "next", "recommend")):
        recs = investigation.get("recommendations", [])
        if recs:
            return "Recommended actions: " + "; ".join(
                f"{r['priority']} — {r['action']} (playbook {r['playbook']})" for r in recs
            )
        return "No remediation has been drafted for this investigation yet."

    if evidence:
        first = evidence[0]
        return (
            f"The strongest evidence comes from {first['source']} ({first['ts']}): "
            f"{first['key']} = {first['value']}. Combined with the reasoning trace, this supports "
            f"the conclusion: {summary}"
        )
    return f"I don't have additional evidence for that question. Current assessment: {summary}"


# ---------------------------------------------------------------------------
# Remediation orchestration
# ---------------------------------------------------------------------------

def create_remediation(
    store: Store,
    tenant_id: str,
    title: str,
    playbook_id: str,
    trigger: str,
    severity: str = "high",
    risk: str = "high-impact",
) -> dict[str, Any]:
    playbook = next((p for p in store.list_playbooks() if p["id"] == playbook_id), None)
    rem_id = f"REM-2026-{random.randint(100, 999):04d}"

    step_templates = [
        ("Create forensic snapshot", "Amazon EBS", "CreateSnapshot", "Preserve pre-change state for evidence."),
        ("Apply containment controls", "Amazon EC2", "ModifyNetworkInterfaceAttribute", "Replace security group with quarantine policy."),
        ("Revoke active credentials", "AWS IAM", "RevokeSessions", "Terminate all active sessions for the affected principal."),
        ("Rotate affected secret", "AWS Secrets Manager", "RotateSecret", "Rotate using the registered Lambda rotation function."),
        ("Verify containment", "Aegis Verifier", "verify.containment", "Confirm no egress to known bad infrastructure."),
    ]

    run = {
        "id": rem_id,
        "tenant_id": tenant_id,
        "title": title,
        "playbook_id": playbook_id,
        "playbook_name": playbook["name"] if playbook else playbook_id,
        "trigger": trigger,
        "severity": severity,
        "status": "awaiting_approval",
        "risk": risk,
        "requested_by": "Aegis Autonomous Response",
        "requested_at": _now(),
        "approver": None,
        "approved_at": None,
        "note": "Automated remediation drafted. Approval required before execution.",
        "steps": [
            {
                "n": i + 1,
                "name": name,
                "service": service,
                "action": action,
                "status": "pending",
                "duration_ms": 0,
                "detail": detail,
            }
            for i, (name, service, action, detail) in enumerate(step_templates)
        ],
        "audit": [
            {
                "ts": _now(),
                "actor": "aegis-response",
                "event": f"Remediation created from {trigger}",
            }
        ],
    }
    store.add_remediation(run)
    store.add_activity(
        {
            "ts": _now(),
            "kind": "remediation",
            "tenant_id": tenant_id,
            "text": f"{rem_id} drafted — awaiting approval",
            "level": "warning",
        }
    )
    return run


def approve_and_execute(store: Store, rem_id: str, tenant_id: str, approver: str) -> None:
    with store.lock:
        run = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
        if not run or run["status"] not in ("awaiting_approval", "approved"):
            return
        run["status"] = "approved"
        run["approver"] = approver
        run["approved_at"] = _now()
        run["note"] = "Approved. Step Functions execution starting..."
    store.audit(rem_id, approver, "Approved execution — Step Functions state machine started")
    store.add_activity(
        {
            "ts": _now(),
            "kind": "remediation",
            "tenant_id": tenant_id,
            "text": f"{rem_id} approved by {approver} — execution started",
            "level": "warning",
        }
    )

    def run_steps() -> None:
        with store.lock:
            active = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
            if not active or active["status"] != "approved":
                return
            active["status"] = "running"

        for step in active["steps"]:
            time.sleep(0.7)
            with store.lock:
                current = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
                if not current or current["status"] not in ("running", "approved"):
                    return
                target = next((s for s in current["steps"] if s["n"] == step["n"]), None)
                if not target:
                    return
                target["status"] = "done"
                target["duration_ms"] = random.randint(400, 2600)
                store._state["activity"].insert(
                    0,
                    {
                        "ts": _now(),
                        "kind": "remediation",
                        "tenant_id": tenant_id,
                        "text": f"{rem_id}: {target['name']} completed",
                        "level": "success",
                    },
                )

        with store.lock:
            current = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
            if not current:
                return
            current["status"] = "completed"
            current["note"] = "All steps completed. Verification passed. Rollback snapshot retained."
        store.audit(rem_id, "aegis-executor", "All steps completed; verification passed")
        store.add_activity(
            {
                "ts": _now(),
                "kind": "remediation",
                "tenant_id": tenant_id,
                "text": f"{rem_id} completed — verification passed",
                "level": "success",
            }
        )

    threading.Thread(target=run_steps, daemon=True, name=f"remediate-{rem_id}").start()


def reject(store: Store, rem_id: str, tenant_id: str, approver: str) -> None:
    with store.lock:
        run = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
        if not run:
            return
        run["status"] = "rejected"
        run["approver"] = approver
        run["approved_at"] = _now()
        run["note"] = "Execution rejected by approver. No changes applied."
    store.audit(rem_id, approver, "Execution rejected — no changes applied")


def rollback(store: Store, rem_id: str, tenant_id: str, actor: str) -> None:
    with store.lock:
        run = next((r for r in store._state["remediations"] if r["id"] == rem_id), None)
        if not run:
            return
        for step in run["steps"]:
            if step["status"] == "done":
                step["status"] = "rolled_back"
        run["status"] = "rolled_back"
        run["note"] = "Rollback executed from retained snapshots. Pre-change state restored."
    store.audit(rem_id, actor, "Rollback executed — pre-change state restored")
    store.add_activity(
        {
            "ts": _now(),
            "kind": "remediation",
            "tenant_id": tenant_id,
            "text": f"{rem_id} rolled back",
            "level": "warning",
        }
    )
