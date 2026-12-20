"""Thread-safe in-memory store with tenant scoping.

This is the demo equivalent of a per-tenant data plane: every list/get is
scoped by tenant_id, mirroring the production design where a row-level
security policy + partition key enforce isolation at the database layer.
"""

from __future__ import annotations

import copy
import threading
from typing import Any

from .seed import build_state


class Store:
    def __init__(self) -> None:
        self._state: dict[str, list[dict[str, Any]]] = build_state()
        self._lock = threading.RLock()

    @property
    def lock(self) -> threading.RLock:
        return self._lock

    @staticmethod
    def _visible(row: dict[str, Any], tenant_id: str) -> bool:
        return tenant_id == "*" or row.get("tenant_id") in (tenant_id, "*")

    # ---------- tenants ----------
    def list_tenants(self) -> list[dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._state["tenants"])

    def get_tenant(self, tenant_id: str) -> dict[str, Any] | None:
        with self._lock:
            return next(
                (copy.deepcopy(t) for t in self._state["tenants"] if t["id"] == tenant_id),
                None,
            )

    # ---------- findings ----------
    def list_findings(
        self,
        tenant_id: str,
        severity: str | None = None,
        source: str | None = None,
        status: str | None = None,
    ) -> list[dict[str, Any]]:
        with self._lock:
            rows = [f for f in self._state["findings"] if self._visible(f, tenant_id)]
            if severity:
                rows = [f for f in rows if f["severity"] == severity]
            if source:
                rows = [f for f in rows if f["source"].lower() == source.lower()]
            if status:
                rows = [f for f in rows if f["status"] == status]
            return copy.deepcopy(rows)

    def get_finding(self, finding_id: str, tenant_id: str) -> dict[str, Any] | None:
        with self._lock:
            return next(
                (
                    copy.deepcopy(f)
                    for f in self._state["findings"]
                    if f["id"] == finding_id and self._visible(f, tenant_id)
                ),
                None,
            )

    # ---------- investigations ----------
    def list_investigations(self, tenant_id: str) -> list[dict[str, Any]]:
        with self._lock:
            rows = [i for i in self._state["investigations"] if self._visible(i, tenant_id)]
            rows.sort(key=lambda i: i["started_at"], reverse=True)
            return copy.deepcopy(rows)

    def get_investigation(self, inv_id: str, tenant_id: str) -> dict[str, Any] | None:
        with self._lock:
            return next(
                (
                    copy.deepcopy(i)
                    for i in self._state["investigations"]
                    if i["id"] == inv_id and self._visible(i, tenant_id)
                ),
                None,
            )

    def add_investigation(self, investigation: dict[str, Any]) -> None:
        with self._lock:
            self._state["investigations"].insert(0, investigation)

    def patch_investigation(self, inv_id: str, **changes: Any) -> None:
        with self._lock:
            for inv in self._state["investigations"]:
                if inv["id"] == inv_id:
                    inv.update(changes)
                    return

    def append_chat(self, inv_id: str, role: str, text: str) -> None:
        with self._lock:
            for inv in self._state["investigations"]:
                if inv["id"] == inv_id:
                    inv.setdefault("chat", []).append({"role": role, "text": text})
                    return

    # ---------- playbooks / remediations ----------
    def list_playbooks(self) -> list[dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._state["playbooks"])

    def list_remediations(self, tenant_id: str) -> list[dict[str, Any]]:
        with self._lock:
            rows = [r for r in self._state["remediations"] if self._visible(r, tenant_id)]
            rows.sort(key=lambda r: r["requested_at"], reverse=True)
            return copy.deepcopy(rows)

    def get_remediation(self, rem_id: str, tenant_id: str) -> dict[str, Any] | None:
        with self._lock:
            return next(
                (
                    copy.deepcopy(r)
                    for r in self._state["remediations"]
                    if r["id"] == rem_id and self._visible(r, tenant_id)
                ),
                None,
            )

    def add_remediation(self, remediation: dict[str, Any]) -> None:
        with self._lock:
            self._state["remediations"].insert(0, remediation)

    def patch_remediation(self, rem_id: str, **changes: Any) -> None:
        with self._lock:
            for rem in self._state["remediations"]:
                if rem["id"] == rem_id:
                    rem.update(changes)
                    return

    def audit(self, rem_id: str, actor: str, event: str) -> None:
        from datetime import datetime, timezone

        ts = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with self._lock:
            for rem in self._state["remediations"]:
                if rem["id"] == rem_id:
                    rem.setdefault("audit", []).append({"ts": ts, "actor": actor, "event": event})
                    return

    # ---------- activity ----------
    def list_activity(self, tenant_id: str, limit: int = 12) -> list[dict[str, Any]]:
        with self._lock:
            rows = [a for a in self._state["activity"] if self._visible(a, tenant_id)]
            return copy.deepcopy(rows[:limit])

    def add_activity(self, entry: dict[str, Any]) -> None:
        with self._lock:
            self._state["activity"].insert(0, entry)

    # ---------- users ----------
    def list_users(self) -> list[dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._state["users"])

    # ---------- aggregate ----------
    def stats(self, tenant_id: str) -> dict[str, Any]:
        findings = self.list_findings(tenant_id)
        investigations = self.list_investigations(tenant_id)
        remediations = self.list_remediations(tenant_id)
        tenants = self.list_tenants() if tenant_id == "*" else [
            t for t in self.list_tenants() if t["id"] == tenant_id
        ]

        by_severity = {s: 0 for s in ("critical", "high", "medium", "low")}
        for f in findings:
            by_severity[f["severity"]] = by_severity.get(f["severity"], 0) + 1

        by_source: dict[str, int] = {}
        for f in findings:
            by_source[f["source"]] = by_source.get(f["source"], 0) + 1

        automation_rate = 0
        if remediations:
            automated = sum(1 for r in remediations if r["requested_by"].startswith("Aegis"))
            automation_rate = round(100 * automated / len(remediations))

        return {
            "tenants": len(tenants),
            "protected_accounts": sum(1 for _ in tenants),
            "total_findings": len(findings),
            "critical_findings": by_severity["critical"],
            "open_investigations": sum(1 for i in investigations if i["status"] != "completed"),
            "completed_investigations": sum(1 for i in investigations if i["status"] == "completed"),
            "pending_approvals": sum(1 for r in remediations if r["status"] == "awaiting_approval"),
            "active_remediations": sum(1 for r in remediations if r["status"] in ("running", "approved")),
            "completed_remediations": sum(1 for r in remediations if r["status"] == "completed"),
            "mttr_minutes": 18,
            "automation_rate": automation_rate,
            "mean_confidence": 0.93,
            "by_severity": by_severity,
            "by_source": by_source,
            "coverage": round(sum(t["coverage"] for t in tenants) / len(tenants)) if tenants else 0,
        }
