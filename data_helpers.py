"""Deterministic role-scoped data narrowing and pass-through hydration for Catalyst Summit 2027.

Keeps every narrowed context packet compact (~1.5-3.5 KB) so Antigravity responds in
one fast turn with zero wasted tokens, regardless of role scope.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"

REGISTERED_COMPONENTS = {
    "StatusAttention",
    "PerformanceMonitor",
    "AllocationExplorer",
    "ScenarioBuilder",
    "OutcomeForecaster",
    "PackageConfigurator",
    "SchedulePlanner",
    "GovernancePathway",
    "WorkflowTracker",
    "ResourceExplorer",
    "DocumentWorkspace",
    "PeopleFinder",
    "ActionComposer",
}

ROLE_ASSET_IDS: dict[str, list[str]] = {
    "vp_sponsor": ["*"],
    "andre": ["file_sched_v3", "file_sched_old", "file_qa_report"],
    "samira": ["file_brand_kit", "file_campaign_report"],
    "tessa": ["file_speaker_kit", "file_travel_policy"],
    "chloe": ["file_sponsor_sheet"],
}


def _read_json(filename: str) -> Any:
    return json.loads((DATA_DIR / filename).read_text(encoding="utf-8"))


def _read_text(relative_path: str, max_chars: int = 900) -> str:
    path = DATA_DIR / relative_path
    if not path.exists():
        return ""
    text = path.read_text(encoding="utf-8").strip()
    return text[:max_chars] + ("…" if len(text) > max_chars else "")


def _is_exec(person_id: str) -> bool:
    return person_id == "vp_sponsor"


def _allowed_categories(person_id: str, team: list[dict[str, Any]]) -> set[str]:
    if _is_exec(person_id):
        return set()
    for p in team:
        if p.get("id") == person_id:
            return set(p.get("category_ids", []))
    return set()


def _authorized_assets(person_id: str, assets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if _is_exec(person_id):
        return assets
    allowed = set(ROLE_ASSET_IDS.get(person_id, []))
    return [a for a in assets if a.get("id") in allowed]


def _has_any(text: str, keywords: tuple[str, ...]) -> bool:
    return any(k in text for k in keywords)


def get_role_context(person_id: str, question: str) -> dict[str, Any]:
    """Deterministically narrow authorized /data records for (person_id, question) in <5ms."""
    started = time.perf_counter()
    q = question.lower()

    context_json = _read_json("workshop_context.json")
    team = _read_json("team_and_approvers.json")

    profile = next((p for p in context_json["profiles"] if p["person_id"] == person_id), None)
    if not profile:
        raise ValueError(f"Unknown person_id: {person_id}")

    is_exec = _is_exec(person_id)
    allowed_cats = _allowed_categories(person_id, team)
    files_scanned: list[str] = ["data/workshop_context.json"]

    # Ultra-compact 1-line-per-person directory (keeps PeopleFinder IDs exact at ~450 bytes)
    compact_people = [f"{p['id']}: {p['name']} ({p['role']}) | {p['authority']}" for p in team]

    packet: dict[str, Any] = {
        "as_of": context_json["event"]["as_of"],
        "event": f"{context_json['event']['name']} ({context_json['event']['start']} to {context_json['event']['end']})",
        "user": {
            "id": profile["person_id"],
            "name": profile["display_name"],
            "role": profile["title"],
            "scope": profile["scope"],
            "today": profile["today"],
            "goal": profile["goal"],
        },
        "people": compact_people,
    }

    want_overview = _has_any(q, ("overall", "status", "attention", "doing", "summary", "wrong", "risk", "waiting on me", "delay"))
    want_budget = _has_any(q, ("budget", "spend", "spent", "committed", "afford", "fund", "invest", "money", "cost", "headroom", "reserve", "livestream", "overflow", "ad", "campaign", "contractor", "travel", "flight", "decision", "approve", "pending", "signage", "waiting", "delay"))
    want_governance = _has_any(q, ("approv", "policy", "rule", "tier", "waiver", "exception", "travel", "flight", "decision", "memo", "counteroffer", "sponsor", "vip", "pass", "stage", "afford", "who", "contact", "reach", "escalat", "waiting", "delay", "draft", "prepare", "follow"))
    want_perf = _has_any(q, ("track", "goal", "regist", "sponsorship", "sponsor", "readiness", "pace", "forecast", "advertis", "cpa", "campaign", "metric", "doing", "overall", "status", "1,200", "1200"))
    want_work = _has_any(q, ("bug", "block", "launch", "deadline", "schedule", "contractor", "qa", "speaker", "bio", "headshot", "deliverable", "task", "work", "milestone", "missing", "delay", "waiting", "overall", "status", "attention", "app"))
    want_packages = _has_any(q, ("sponsor", "gold", "package", "concession", "counteroffer", "vip", "pass", "push", "benefit", "entitlement", "stage"))
    want_files = _has_any(q, ("file", "doc", "report", "policy", "agreement", "reimburse", "brand", "kit", "asset", "schedule", "feed", "qa", "campaign", "guide", "learn", "benefit", "template", "memo", "travel", "require"))

    # If none of the specific buckets matched, include role-relevant defaults
    if not any((want_overview, want_budget, want_governance, want_perf, want_work, want_packages, want_files)):
        want_overview = True
        want_budget = True

    if want_budget or want_overview:
        budget = _read_json("budget_and_ledger.json")
        files_scanned.append("data/budget_and_ledger.json")
        cats = budget["categories"] if is_exec else [c for c in budget["categories"] if c["id"] in allowed_cats]
        reqs = budget["pending_requests"] if is_exec else [
            r for r in budget["pending_requests"]
            if r["category_id"] in allowed_cats or r.get("requested_by") == person_id
        ]
        packet["budget"] = {
            "summary": budget["summary"] if is_exec else None,
            "categories": [
                {
                    "id": c["id"],
                    "name": c["name"],
                    "budgeted": c["budgeted"],
                    "spent": c["spent"],
                    "committed": c["committed"],
                    "remaining": c["remaining"],
                }
                for c in cats
            ],
            "pending_requests": [
                {
                    "id": r["id"],
                    "label": r["label"],
                    "category_id": r["category_id"],
                    "cost": r["cost"],
                    "tier": r["tier"],
                    "decision_deadline": r["decision_deadline"],
                    "required_approvers": r["required_approvers"],
                    "policy_note": r["policy_note"],
                }
                for r in reqs
            ],
        }

    if want_governance:
        files_scanned.append("data/governance_rules.json")
        files_scanned.append("data/team_and_approvers.json")
        packet["governance"] = _read_json("governance_rules.json")

    if want_perf or want_overview:
        perf = _read_json("performance_and_forecasts.json")
        files_scanned.append("data/performance_and_forecasts.json")
        packet["performance"] = {
            "metrics": perf["metrics"],
            "assumptions": perf["assumptions"],
        }

    if want_work or want_overview:
        work = _read_json("work_items_and_milestones.json")
        files_scanned.append("data/work_items_and_milestones.json")
        items = [
            {
                "id": item["id"],
                "title": item["title"],
                "owner_id": item["owner_id"],
                "status": item["status"],
                "priority": item["priority"],
                "due_date": item["due_date"],
                "blocks": item.get("blocks", []),
            }
            for item in work["work_items"]
            if is_exec
            or item.get("owner_id") == person_id
            or item.get("category_id") in allowed_cats
            or person_id in item.get("visible_to", [])
        ]
        packet["work_items"] = items
        packet["milestones"] = work["milestones"]

    if want_packages:
        files_scanned.append("data/packages_and_inventory.json")
        packet["packages"] = _read_json("packages_and_inventory.json")

    if want_files:
        assets = _authorized_assets(person_id, _read_json("assets_and_docs.json"))
        files_scanned.append("data/assets_and_docs.json")
        packet["files"] = [
            {"id": a["id"], "title": a["title"], "status": a["status"], "note": a.get("note", "")}
            for a in assets
        ]
        excerpts: dict[str, str] = {}
        words = [w for w in q.replace("?", "").replace(",", "").split() if len(w) > 3]
        for a in assets:
            cp = a.get("content_path")
            if not cp:
                continue
            hay = f"{a['title']} {a.get('note', '')} {' '.join(a.get('tags', []))}".lower()
            if any(w in hay for w in words) or len(assets) <= 2:
                files_scanned.append(f"data/{cp}")
                excerpts[a["id"]] = _read_text(cp, max_chars=700)
                if len(excerpts) >= 2:
                    break
        if excerpts:
            packet["doc_excerpts"] = excerpts

    retrieve_ms = round((time.perf_counter() - started) * 1000)
    return {
        "role": profile,
        "scope": profile["scope"],
        "filesScanned": list(dict.fromkeys(files_scanned)),
        "context": packet,
        "retrieveMs": retrieve_ms,
    }


def validate_and_hydrate_manifest(raw_manifest: dict[str, Any], person_id: str) -> tuple[dict[str, Any], int]:
    """Validate component types & record IDs against /data fresh, passing custom props through untouched."""
    started = time.perf_counter()
    team = _read_json("team_and_approvers.json")
    budget = _read_json("budget_and_ledger.json")
    work = _read_json("work_items_and_milestones.json")
    assets = _authorized_assets(person_id, _read_json("assets_and_docs.json"))

    valid_ids = {
        *(p["id"] for p in team),
        *(c["id"] for c in budget["categories"]),
        *(r["id"] for r in budget["pending_requests"]),
        *(w["id"] for w in work["work_items"]),
        *(a["id"] for a in assets),
    }
    team_ids = {p["id"] for p in team}
    asset_ids = {a["id"] for a in assets}

    raw_components = raw_manifest.get("components")
    if not isinstance(raw_components, list):
        raw_components = []

    seen_types: set[str] = set()
    clean_components: list[dict[str, Any]] = []

    for comp in raw_components:
        if not isinstance(comp, dict):
            continue
        comp_type = comp.get("type")
        if comp_type not in REGISTERED_COMPONENTS or comp_type in seen_types:
            continue
        seen_types.add(comp_type)

        raw_ids = comp.get("recordIds") if isinstance(comp.get("recordIds"), list) else []
        filtered_ids = [str(rid) for rid in raw_ids if str(rid) in valid_ids]

        props = dict(comp.get("props") or {})
        if comp_type == "PeopleFinder" and filtered_ids:
            matched_people = [rid for rid in filtered_ids if rid in team_ids]
            if matched_people:
                props.setdefault("recordIds", matched_people)
        elif comp_type == "DocumentWorkspace" and filtered_ids:
            matched_files = [rid for rid in filtered_ids if rid in asset_ids]
            if matched_files:
                props.setdefault("initialFileIds", matched_files)

        clean_components.append(
            {
                "type": comp_type,
                "title": str(comp.get("title") or comp_type),
                "scope": "all" if _is_exec(person_id) else "assigned",
                "recordIds": filtered_ids,
                "props": props,
            }
        )
        if len(clean_components) >= 4:
            break

    if not clean_components:
        clean_components = [
            {
                "type": "StatusAttention",
                "title": "Status & Attention",
                "scope": "all" if _is_exec(person_id) else "assigned",
                "recordIds": [],
                "props": {},
            }
        ]

    hydrate_ms = round((time.perf_counter() - started) * 1000)
    return (
        {
            "summary": str(raw_manifest.get("summary") or "").strip(),
            "filesScanned": [str(f) for f in (raw_manifest.get("filesScanned") or []) if isinstance(f, str)],
            "components": clean_components,
        },
        hydrate_ms,
    )
